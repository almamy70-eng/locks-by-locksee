# Architecture

## Principes

1. **Le stockage est remplaçable.** Aucune page ni aucun composant n'accède aux
   données directement : tout passe par `src/server/repositories`. Le passage du
   stockage fichier à PostgreSQL ne touche que cette couche.
2. **Le serveur ne fait jamais confiance au client.** Toute écriture rejoue la
   validation Zod complète et revérifie l'état métier (disponibilité, capacité).
3. **Une donnée absente est affichée comme absente.** Jamais de valeur inventée,
   jamais de zéro à la place d'un inconnu.
4. **Le rendu est statique par défaut.** Seules les pages qui dépendent de
   données mouvantes sont dynamiques.

---

## Rendu et routage

### Deux layouts racine

Le projet utilise deux groupes de routes, chacun avec son propre `<html>` :

- `app/(site)/[locale]/` — site public, bilingue ;
- `app/(admin)/admin/` — administration, français uniquement.

Conséquence directe : la locale vient des paramètres de route, l'attribut `lang`
est correct sans lecture d'en-tête HTTP, et **les pages publiques restent
générables statiquement**. Un layout racine unique qui lirait `headers()` aurait
rendu tout le site dynamique.

### Langues

| Langue | URL | Mécanisme |
| --- | --- | --- |
| Français (défaut) | `/activites/quad` | Réécriture interne vers `/fr/…` |
| Anglais | `/en/activites/quad` | Préfixe explicite |

`src/proxy.ts` (ex-`middleware`) réécrit les URL sans préfixe et redirige `/fr/…`
en 308 vers l'URL canonique. Une seule URL par page est donc exposée à Google.

Des slugs traduits (`/en/activities/quad`) pourront être ajoutés via une table de
correspondance dans le proxy, sans toucher aux pages.

### Statut de rendu

| Route | Rendu | Pourquoi |
| --- | --- | --- |
| `/`, `/activites`, `/activites/[slug]`, `/faq`, `/guide/…`, … | **SSG** | Contenu stable, servi depuis le CDN |
| `/reservation` | SSG + îlot client | Le tunnel est interactif, la coquille est statique |
| `/reservation/confirmation/[reference]` | Dynamique | Dépend d'une réservation |
| `/experience-feedback/[token]` | Dynamique | Dépend d'un jeton |
| `/admin/**` | Dynamique | Données d'exploitation en temps réel |
| `/icon.svg`, `/opengraph-image` | Statique | Générées au build, exemptées du proxy de langue |
| `/api/**` | Dynamique | — |

Les catalogues fermés (`activites/[slug]`, `guide/[slug]`) déclarent
`dynamicParams = false` : un slug inconnu renvoie un **vrai code HTTP 404**, et
non une page d'erreur servie en 200. Un « soft 404 » finirait indexé par Google.

### États d'erreur et de chargement

| Fichier | Portée |
| --- | --- |
| `(site)/[locale]/error.tsx` | Échec de rendu d'une page publique — message, reprise, sorties vers l'accueil et la réservation |
| `(site)/[locale]/loading.tsx` | Squelette calqué sur le gabarit réel, donc sans saut de mise en page |
| `(site)/[locale]/not-found.tsx` | 404 publique |
| `(admin)/…/error.tsx` | Échec d'un écran de gestion — rassure explicitement sur l'intégrité des réservations |
| `(admin)/…/loading.tsx` · `not-found.tsx` | Équivalents côté administration |
| `app/global-error.tsx` | Échec d'un layout racine : rend son propre document, styles en ligne, ne dépend de rien |

Aucun écran blanc n'est possible : chaque niveau a son filet, et le message
technique part toujours dans les journaux plutôt qu'à l'écran du visiteur.

---

## Modèle de données

Schéma de production : [`prisma/schema.prisma`](../prisma/schema.prisma)
(PostgreSQL, validé). Types applicatifs : `src/types/index.ts`.

```
User ──< AuditLog
Activity ──< ActivityImage
         ──< SlotBlock            fermeture ponctuelle (jour ou créneau)
         ──< CapacityOverride     capacité dérogatoire sur un créneau
         ──< Booking ──< BookingItem      options
                     ──< Payment
                     ──< Notification
                     ──1 Review
Customer ──< Booking
```

Points de conception :

- **`Review` dépend de `Booking`** : structurellement, un avis ne peut pas
  exister sans réservation. Aucun faux avis n'est possible par construction.
- **`Payment` est séparé de `Booking`** : une réservation peut connaître
  plusieurs tentatives de paiement (échec, reprise, remboursement).
- **Les montants sont des entiers** : le franc CFA n'a pas de sous-unité,
  aucune arithmétique flottante n'intervient sur de l'argent.
- **`priceAmount` est nullable** : « tarif non communiqué » est un état légitime
  du domaine, pas une anomalie.

### Persistance actuelle

`src/server/db/store.ts` écrit un JSON dans `.data/`.

- écriture atomique (fichier temporaire + `rename`) ;
- écritures sérialisées par une file d'attente, ce qui rend la vérification de
  capacité et l'insertion de la réservation **atomiques** ;
- cache mémoire invalidé par la date de modification du fichier — indispensable,
  car Next exécute les routes API et le rendu des pages dans des processus
  distincts.

**Limite assumée** : cet adaptateur ne convient pas à un déploiement serverless
multi-instances. Voir [DEPLOIEMENT.md](DEPLOIEMENT.md).

---

## Disponibilités

Source de vérité unique : `src/features/availability/service.ts`.

Un créneau est disponible si, cumulativement :

- l'activité est publiée ;
- le jour fait partie des jours d'ouverture ;
- le créneau n'est pas passé ;
- il n'est pas bloqué manuellement (journée entière ou créneau précis) ;
- il reste des places (capacité − réservations non annulées).

Le client ne peut jamais sélectionner un créneau absent de ce calcul, **et** le
tunnel revérifie le créneau côté serveur au moment de l'écriture. Deux
réservations simultanées sur la dernière place : la seconde reçoit un `409`,
l'interface la ramène à l'étape des créneaux avec un message explicite et une
disponibilité rafraîchie.

**Fuseau horaire** : le Sénégal est à UTC+0 toute l'année. Les dates sont donc
manipulées en UTC (`YYYY-MM-DD` + `HH:mm`), sans dépendance à une bibliothèque
de fuseaux.

---

## Tunnel de réservation

Cinq étapes, alors que le cahier des charges en énumère huit. Les huit moments
sont tous présents ; ils sont regroupés là où l'utilisateur les vit comme une
seule décision :

| Étape | Regroupe |
| --- | --- |
| 1. Activité | Choix activité |
| 2. Date et créneau | Choisir un jour sans voir les horaires n'a pas de sens |
| 3. Participants | Participants + options |
| 4. Vos informations | Coordonnées client |
| 5. Récapitulatif et paiement | Résumé + moyen de paiement + confirmation |

Un lien `?activite=quad&date=…&heure=…` fait entrer directement à l'étape utile :
c'est ce que produisent les créneaux cliquables des pages d'activité.

Invariants tenus en permanence : récapitulatif visible, progression affichée,
impossibilité d'avancer sur une étape invalide, revalidation serveur intégrale.

### La seconde entrée : le téléphone

Au Lac Rose, la plupart des demandes n'arrivent pas par le site. Elles arrivent
par appel, par WhatsApp, ou de vive voix à la base. Un tunnel en ligne qui
ignore ces réservations produit un calendrier faux et vend deux fois la même
place.

L'administration dispose donc de sa propre voie d'entrée
(`/admin/reservations/nouvelle`, action `createBookingAction`). Elle partage
avec le tunnel public les deux garanties qui comptent :

- le **montant est recalculé côté serveur** à partir de la formule ;
- l'**insertion reste atomique**, donc jamais en concurrence avec le web.

Trois règles diffèrent, chacune pour une raison de terrain :

| Règle | Site | Téléphone | Pourquoi |
| --- | --- | --- | --- |
| E-mail | obligatoire | facultatif | On ne l'obtient pas toujours au téléphone. `Customer.email` est donc `string \| null`, ce qui force chaque appelant à traiter l'absence au lieu d'envoyer un message dans le vide. |
| Plafond par réservation | appliqué | ignoré | `maxParticipantsPerBooking` empêche un inconnu de bloquer un départ entier depuis le site. Un groupe de dix qui appelle reste un seul client. Le plancher `minParticipants`, lui, est opérationnel et reste appliqué. |
| Capacité du créneau | bloquante | franchissable | Le propriétaire connaît son parc mieux que la base : un quad revenu de réparation n'y figure pas. Le dépassement n'est jamais silencieux — il est refusé une première fois, proposé explicitement, puis tracé dans l'audit avec `overbooked: true`. |

L'horaire, lui, reste contraint aux `slotTimes` de l'activité. Autoriser un
départ arbitraire rendrait la réservation invisible du calcul de disponibilité ;
un départ exceptionnel s'ajoute donc dans la fiche activité, qui reste la source
unique.

Toute création invalide le cache public : sans cela, le site continuerait
d'afficher comme libre la place qui vient d'être attribuée.

### Export CSV

`GET /admin/reservations/export` reprend **exactement** les paramètres de la
liste (`statut`, `du`, `au`). Ce qui est affiché à l'écran est ce qui sort dans
le fichier : un export qui ne correspondrait pas au tableau visible serait une
source d'erreur comptable.

Trois décisions méritent d'être expliquées, parce qu'elles ne se voient pas
dans le code au premier regard :

**Le fichier vise Excel sur un poste francophone.** Il commence donc par une
marque d'ordre des octets (BOM) — sans elle Excel lit l'UTF-8 comme de l'ANSI
et « Lefèvre » devient « LefÃ¨vre » — et sépare les colonnes par des
points-virgules, séparateur attendu en configuration française. Avec des
virgules, tout atterrirait dans une seule colonne.

**Les montants sortent en nombres bruts** (`80000`), sans espace ni « F CFA ».
`formatPrice` produit une espace insécable étroite, lisible à l'écran mais
qu'un tableur ne sait pas additionner — or un total de chiffre d'affaires est
précisément ce qu'on vient chercher dans un export.

**Les formules sont neutralisées.** Une cellule commençant par `=`, `@`, une
tabulation ou un retour chariot est préfixée d'une apostrophe : le champ
« notes » vient en partie du formulaire public, et `=cmd|'/c calc'!A0` dans une
note est une attaque connue, pas une hypothèse d'école. `+` et `-` sont traités
plus finement : un numéro de téléphone commence par « +221 » et ne contient que
des chiffres et de la ponctuation d'appel — aucun alphabet permettant de
construire une formule — il passe donc intact. Dès qu'un autre caractère
apparaît, la neutralisation revient. Sans cette nuance, chaque ligne de
l'export porterait une apostrophe parasite devant le téléphone.

L'export contient des données personnelles : il exige le même rôle que le reste
de l'administration, répond `no-store, private`, et **chaque extraction est
tracée** dans le journal (`booking.export`) avec le nombre de lignes et les
filtres appliqués. Savoir qui a sorti le fichier de clients, et quand, fait
partie des obligations élémentaires.

---

## Journal d'audit

Toute opération administrative sensible laisse une trace horodatée et attribuée
(`src/server/repositories/audit.repository.ts`). `/admin/journal` la rend
consultable.

**Réservé au propriétaire.** L'équipe ne doit pas pouvoir relire — ni constater
l'absence de — la trace de ses propres actions. L'entrée de menu est masquée
pour le rôle STAFF, et la page revérifie le rôle de son côté : masquer un lien
n'a jamais protégé une page.

**Le journal est écrit pour la machine, l'écran le traduit.** Une entrée brute
ressemble à `activity.update` accompagné d'un objet `details`. Affichée telle
quelle, elle serait lisible par un développeur et par personne d'autre — donc,
en pratique, par personne. `src/features/admin/audit-labels.ts` retraduit
chaque entrée en une phrase française, résout les identifiants (`act_4x4` →
« 4x4 », `pack-essentiel` → « Lac Rose Essentiel ») et met les dates en toutes
lettres. Les cibles composites du planning (`act_quad 2026-09-20 15:00`) sont
relues et recomposées.

**Ce qui n'est pas reconnu s'affiche quand même**, sous forme générique. Un
journal qui masque ce qu'il ne sait pas nommer perd exactement la valeur qu'on
lui demande.

**Quatre événements sont mis en évidence** parce qu'ils méritent une relecture :
dépassement de capacité assumé, annulation de réservation, fermeture de créneau,
et export de données personnelles. Le reste est du bruit de fond.

Le filtrage se fait par **préfixe d'action** (`booking.`, `schedule.`) au niveau
du dépôt, avant la pagination — filtrer après aurait paginé sur des entrées déjà
écartées. Une action ajoutée plus tard tombe d'elle-même dans sa rubrique, sans
qu'on ait à penser à l'y inscrire.

Le journal conserve les 2 000 dernières actions. Il **n'enregistre jamais le
contenu** des coordonnées clients : `settings.update` ne trace que la liste des
champs modifiés, jamais leurs valeurs.

---

## Sécurité

| Mesure | Mise en œuvre |
| --- | --- |
| Validation serveur | Zod rejoué intégralement sur chaque écriture |
| Authentification | Cookie httpOnly, SameSite=Lax, signé HMAC-SHA256, TTL 12 h |
| Autorisation (RBAC) | `OWNER` (dont tarifs) / `STAFF` (réservations, calendrier) |
| Limitation de débit | 8 réservations / 5 min / IP · 120 requêtes de disponibilité / min |
| Anti-robot | Champ leurre invisible dans le formulaire |
| Audit | Toute action d'administration est journalisée (acteur, cible, détail) |
| Secrets | Variables d'environnement uniquement, jamais côté client |
| En-têtes | `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` |
| Indexation | `/admin`, confirmations et pages de retour d'expérience désindexées |

Comparaisons de mots de passe à temps constant (`timingSafeEqual`).
L'IP n'est jamais stockée : elle sert uniquement de clé mémoire éphémère.

---

## Performance

- **Aucune image n'est chargée tant que le client n'en a pas fourni** : les
  visuels de repli sont des dégradés CSS. Le LCP de la page d'accueil est un
  bloc de texte.
- Polices auto-hébergées par `next/font`, `display: swap`, aucun appel tiers.
- Révélation au scroll en CSS pur (IntersectionObserver + transition), sans
  bibliothèque d'animation ni rendu React supplémentaire.
- Galerie en colonnes CSS : pas de calcul de positionnement, donc pas de
  décalage de mise en page.
- Vue 360° : rien n'est chargé avant l'entrée dans le viewport, puis
  préchargement image par image.
- Le dictionnaire de la langue non demandée n'est pas embarqué.

---

## Accessibilité

Cible : WCAG 2.2 AA.

- Lien d'évitement en première tabulation.
- Focus visible uniforme (`:focus-visible`, contour orange, décalage 3 px).
- Cibles tactiles ≥ 44 px sur tous les contrôles interactifs.
- Champs de formulaire : `<label>` réel, aide et erreur reliées par
  `aria-describedby`, `aria-invalid` en cas d'erreur.
- Couches modales : focus piégé, restitution du focus, fermeture par Échap,
  défilement d'arrière-plan verrouillé.
- La couleur ne porte jamais seule l'information (statuts, créneaux complets).
- `prefers-reduced-motion` neutralise toutes les animations.
- Le zoom n'est pas bloqué ; les champs font ≥ 16 px (pas de zoom iOS forcé).
- La FAQ repose sur `<details>`/`<summary>` natifs : elle fonctionne sans
  JavaScript et son contenu est indexable.
