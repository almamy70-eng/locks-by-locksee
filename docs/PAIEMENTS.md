# Paiements

## Principe

`src/features/payments/` définit une interface `PaymentProvider` et un registre.
Le tunnel de réservation ne connaît aucun fournisseur : il demande la liste des
moyens disponibles et n'affiche que ceux qui sont réellement configurés.

**Un moyen de paiement non configuré n'est pas proposé.** L'option est masquée
plutôt que de laisser le client saisir ses informations pour échouer à la
dernière étape.

Aucune clé n'existe côté navigateur : les secrets sont lus exclusivement dans du
code serveur, depuis les variables d'environnement.

---

## État actuel

| Moyen | Statut | Fournisseur |
| --- | --- | --- |
| Paiement sur place | ✅ Actif, sans configuration | — |
| Wave | ✅ Implémenté | Unitech Pay |
| Orange Money | ✅ Implémenté | Unitech Pay |

Une **seule** variable active les deux moyens en ligne : `UNITECH_PAY_API_KEY`.
Tant qu'elle est vide, le site reste pleinement opérationnel en paiement sur
place.

[Unitech Pay](https://pay.unitech.sn/documentation/) est un agrégateur sénégalais
qui encaisse Wave et Orange Money sur un seul compte marchand. Le choix évite
deux contrats marchands, deux intégrations et deux jeux de clés à faire tourner.
Commission annoncée : 1,5 % à l'encaissement, 1,5 % au retrait.

---

## Mise en service — 3 étapes

### 1. Créer le compte et récupérer la clé

Tableau de bord Unitech Pay → **Paramètres → API**. Reporter la clé dans
`.env.local` :

```
UNITECH_PAY_API_KEY=...
```

### 2. Abonner le site aux notifications

**C'est l'étape qu'on oublie, et elle est indispensable.** Sans elle, les
paiements aboutissent chez Unitech Pay mais aucune réservation ne passe jamais à
« réglée » : le client paie et voit une page qui attend indéfiniment.

Une fois le site déployé en HTTPS, **avec l'URL en argument** :

```bash
node scripts/unitech-pay.mjs webhook https://…/api/payments/unitech/webhook
```

Le script abonne le site à `payment_completed`, `payment_failed` et
`payment_expired`.

Sans argument, l'URL est déduite de `NEXT_PUBLIC_SITE_URL` — ce qui vise le
domaine de production, encore servi par l'ancien site tant que le DNS n'a pas
basculé. Un abonnement posé là paraîtrait sain et ne confirmerait jamais rien.

Le script s'en protège : il fait un GET sur la cible avant d'enregistrer et
refuse une adresse qui répond `200 text/html`. La route réelle n'accepte que
POST, un GET y répond 405 ; une page HTML signe donc un autre site. `--force`
enregistre malgré le refus, et une adresse injoignable ne fait qu'avertir —
abonner avant le déploiement est inutile, pas dangereux.

### 3. Vérifier

```bash
npm run pay:balance
```

Affiche les soldes réellement encaissés chez le fournisseur. C'est la référence
du rapprochement comptable : la base du site dit ce qu'elle croit, ce solde dit
ce qui est.

> **Rotation de clé.** La clé d'API sert aussi de secret de signature des
> webhooks. La changer sur le tableau de bord sans la reporter dans `.env.local`
> fait rejeter *tous* les paiements confirmés, en silence du côté client. Le
> journal d'administration affiche alors « Notification de paiement refusée ».

---

## Les trois moyens de paiement

### Paiement sur place

- réservation créée avec le statut `CONFIRMED` ;
- paiement au statut `UNPAID` ;
- confirmation envoyée immédiatement au client ;
- le propriétaire marque la sortie « Terminée » depuis l'administration.

Reste le mode le plus adapté au visiteur étranger qui n'a pas de compte mobile
money sénégalais.

### Wave

`create_wave_payment` → page de paiement hébergée par Wave, ouverte dans un
nouvel onglet.

**Wave exige un numéro de mobile sénégalais** : c'est lui qui reçoit la demande
de paiement. Le tunnel le vérifie **avant** d'enregistrer la réservation
(`src/lib/phone.ts`, règle partagée navigateur/serveur) et grise l'option dès
qu'un indicatif étranger est saisi. Sans ce contrôle, un visiteur français
laisserait derrière lui une réservation en attente d'un paiement impossible, qui
bloquerait une place.

### Orange Money

`create_orange_qr` → QR code à scanner, doublé de liens d'ouverture directe de
**Max It** et **Orange Money**.

Mode retenu parmi les trois proposés par l'API, pour deux raisons : il n'exige
aucun numéro de téléphone, et il fonctionne aussi bien sur ordinateur (on scanne)
que sur mobile (on tape le lien).

Contrepartie assumée : **le QR expire en 5 minutes**. La page de paiement affiche
le compte à rebours et permet de relancer la transaction sans refaire la
réservation.

---

## Parcours client

```
Tunnel de réservation
  └─ sur place        → /reservation/confirmation/LRDL-XXXXXX   (confirmé)
  └─ Wave / Orange    → /reservation/paiement/LRDL-XXXXXX       (en attente)
                           │
                           ├─ paiement sur le téléphone du client
                           ├─ la page interroge /api/payments/:reference (5 s)
                           └─ webhook reçu → PAID → redirection automatique
                                                    vers la confirmation
```

La page de paiement est une **page à part**, pas une sixième étape du tunnel.
C'est voulu : le client ferme souvent l'onglet pendant qu'il paie sur son
téléphone, et une adresse stable lui permet de revenir exactement là où il s'est
arrêté.

Elle ne décide jamais d'un statut. Le paramètre `?retour=succes|annule` posé par
le fournisseur ne sert qu'à adapter le message affiché.

---

## Le webhook fait seule foi

`POST /api/payments/unitech/webhook`

Une redirection de retour ne prouve pas un paiement : son URL peut être ouverte à
la main, et le client qui ferme son onglet avant la redirection a pourtant payé.
**Aucun statut de paiement n'est jamais écrit depuis une page de retour client.**

Chaîne de contrôle :

1. **corps brut** lu avant tout — la signature porte sur les octets reçus, un
   `request.json()` les reformaterait et invaliderait la vérification ;
2. forme du contenu validée (Zod) ;
3. **signature vérifiée** en temps constant, avant toute écriture ;
4. **montant recoupé** avec celui attendu : un webhook authentique annonçant une
   autre somme n'est pas un paiement valide. La réservation n'est pas confirmée
   et l'anomalie part au journal ;
5. écriture **idempotente**.

### Les deux formes de signature

La documentation d'Unitech Pay en décrit deux, et les deux sont acceptées :

| Forme | Contenu signé | Quand elle sert |
| --- | --- | --- |
| En-tête `X-UnitechPay-Signature` | HMAC-SHA256 du corps brut | la plus stricte |
| Champ `signature` du corps | HMAC de `event\|reference\|amount\|status\|signed_at` | derrière un CDN, qui peut réécrire le corps |

Le site étant servi derrière un CDN, refuser la seconde rendrait tout paiement
inconfirmable. Chacune prouve la connaissance du secret partagé : en accepter
deux ne diminue pas la garantie. **Une absence de secret ne vaut jamais
acceptation** — sans clé configurée, le webhook est refusé.

### Idempotence

Un webhook peut être livré plusieurs fois, en retard, et dans le désordre. Trois
protections, dans la même mutation atomique que la lecture
(`settlePayment`, `src/server/repositories/bookings.repository.ts`) :

1. un paiement déjà `PAID` n'est jamais rétrogradé ;
2. un événement antérieur au dernier traité est ignoré ;
3. un événement qui ne change rien renvoie `applied: false` — ce qui garantit que
   le client ne reçoit **pas** deux confirmations.

### Correspondance des événements

| Événement | Paiement | Réservation | Pourquoi |
| --- | --- | --- | --- |
| `payment_completed` | `PAID` | `CONFIRMED` | confirmation envoyée au client |
| `payment_failed` | `FAILED` | inchangée (`PENDING`) | le client peut relancer, le propriétaire voit une demande à rappeler |
| `payment_expired` | `FAILED` | `CANCELLED` | personne n'est allé au bout : la place retourne à la vente |

Un code `200` est renvoyé dès que l'événement est compris, **même s'il ne change
rien** : un code d'erreur déclencherait des réessais sans fin pour un événement
qu'on ne saura jamais traiter. Seule une signature invalide renvoie `401`.

---

## Filet de sécurité : la vérification directe

**Vécu en recette le 11 novembre 2026** : un paiement Wave réel (500 FCFA,
`LRDL-CQJCHQ`) a abouti chez Unitech, mais le webhook n'a jamais été appliqué.
Le site est resté sur « en attente » : pas de redirection, pas d'e-mail.

Depuis, `reconcilePayment` (`src/features/booking/service.ts`) interroge
directement l'API Unitech (`action=transactions`) sur un paiement non constaté :

- à l'ouverture de la page de paiement, donc au retour depuis Wave ;
- à chaque interrogation de la page (toutes les 5 s, au retour sur l'onglet) ;
- à chaque passage de la tâche horaire, pour les réservations en attente
  depuis moins de 48 h (le client qui a payé puis fermé l'onglet).

C'est aussi sûr que le webhook : la lecture est faite par notre serveur, avec
notre clé, et le navigateur ne fournit aucune donnée — il ne fait que
déclencher la vérification. Le montant est recoupé, l'écriture passe par
`applyPaymentEvent` (même idempotence), et l'appel au fournisseur est borné à
un toutes les 8 secondes par réservation. Seul l'encaissement est appliqué par
cette voie. Le journal affiche « Paiement confirmé par vérification directe ».

L'API ne filtre pas par référence (paramètre ignoré) : on parcourt jusqu'à
4 pages de 50 transactions, les plus récentes d'abord.

Le webhook, lui, accepte désormais aussi un corps `x-www-form-urlencoded`, et
tout refus (corps vide, format inconnu) est consigné au journal — auparavant un
400 ne laissait aucune trace.

---

## Rapprochement d'une référence

Wave **génère lui-même** sa référence (`wave_…`) et n'accepte pas la nôtre.
C'est pourquoi `booking.payment.reference` est persisté dès la création de la
transaction : sans elle, un paiement confirmé serait impossible à rattacher à une
réservation.

Orange Money, lui, accepte notre référence de réservation. La recherche
(`findBookingByPaymentReference`) essaie d'abord la référence fournisseur, puis
retombe sur la référence de réservation.

---

## Notifications

Pour un paiement en ligne, deux e-mails au client :

1. **à la création** : « Demande reçue — finalisez votre paiement », avec le
   lien vers la page de paiement. Il ne dit jamais « confirmée » ;
2. **à l'encaissement** (webhook ou vérification directe, première application
   seulement) : « Réservation confirmée ».

Le propriétaire reçoit de même « paiement en attente » puis « Paiement reçu ».

## Wave : téléphone et ordinateur

Wave ne fournit pas de QR code, seulement une page `pay.wave.com`. Sur
téléphone, cette page demande de confirmer puis bascule dans l'application :
c'est le comportement normal, pas une anomalie. Sur ordinateur, la page de
paiement du site affiche un QR code de cette adresse
(`src/features/payments/checkout-qr.ts`), à scanner avec le téléphone.

---

## Tarifs non configurés

Si le prix de la formule vaut `null`, l'éligibilité renvoie
`amount_not_configured` et le paiement en ligne est refusé avant toute écriture.

C'est cohérent : on ne peut pas encaisser un montant qui n'a pas été défini.
Renseigner les tarifs dans l'administration débloque le paiement en ligne.

---

## Développement local

Le webhook exige une URL **HTTPS publique** : `localhost` n'est pas joignable
depuis les serveurs d'Unitech Pay. En développement, deux options :

- passer par un tunnel (`cloudflared tunnel`, `ngrok`) et enregistrer son adresse
  avec `npm run pay:webhook https://…` ;
- ou laisser `UNITECH_PAY_API_KEY` vide : le paiement en ligne n'est alors pas
  proposé, et le tunnel de réservation fonctionne en paiement sur place.

Sans webhook, un paiement en ligne reste indéfiniment « en attente ». Le
propriétaire peut toujours forcer le statut depuis
`/admin/reservations/:id`.

---

## Sécurité

- Aucune clé, aucun secret côté client — jamais de variable `NEXT_PUBLIC_` pour
  un identifiant de paiement.
- Le montant est **recalculé côté serveur** à partir de la formule stockée.
  Le montant envoyé par le navigateur n'est jamais utilisé.
- Signature de webhook vérifiée avant toute écriture, en temps constant.
- Montant du webhook recoupé avec le montant attendu avant toute confirmation.
- Les liens renvoyés par l'API (`payment_url`, `deep_links`) sont filtrés sur le
  schéma `http(s)` avant de finir dans un attribut `href` : un `javascript:`
  renvoyé par une API tierce serait une injection.
- Le QR code n'est accepté que s'il est un data-URI `image/png` ou `image/jpeg`.
- Limitation de débit : 8 réservations par IP et par 5 min, 120 interrogations de
  statut par 5 min, 6 relances de paiement par 10 min.
- Chaque événement de paiement est journalisé (`payment.*`) et visible dans
  `/admin/journal`, catégorie « Réservations ».
