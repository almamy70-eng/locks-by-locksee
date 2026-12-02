# Déploiement

## Décision préalable : la persistance

L'application tourne aujourd'hui sur un adaptateur fichier (`.data/db.json`).
Il est fiable en écriture (atomique, sérialisée) et suffit à un serveur unique,
mais **il ne convient pas à un hébergement serverless multi-instances** : chaque
instance aurait son propre fichier.

Deux voies possibles.

### A — Serveur unique avec disque persistant (recommandé pour démarrer)

Hébergeurs : VPS, Railway, Render, Fly.io avec volume.

**C'est la voie retenue, sur Render** : tout l'hébergement est décrit dans
[`render.yaml`](../render.yaml), et la procédure complète est plus bas.

- Aucun changement de code.
- Le fichier de données doit vivre **hors du dossier de l'application**, que
  l'hébergeur remplace à chaque déploiement : `DATA_DIR` fixe son emplacement
  (`/var/data` sur Render). Sans cette variable, l'emplacement reste `.data/` à
  la racine du projet — ce qu'on veut en développement, jamais en production.
- Prévoir une **sauvegarde quotidienne** du `db.json`.
- Un seul serveur : ce mode interdit la réplication sur plusieurs instances,
  chacune aurait son propre fichier.
- Adapté à un opérateur qui reçoit quelques dizaines de réservations par jour.

### B — PostgreSQL (cible à terme)

1. Renseigner `DATABASE_URL`.
2. `npx prisma migrate dev --name init` (schéma déjà validé).
3. Réécrire les repositories de `src/server/repositories/` au-dessus du client
   Prisma, **en conservant les mêmes signatures**.
4. Remplacer la limitation de débit en mémoire par Redis.

Aucune page, aucun composant, aucune route API n'est modifié : c'est tout
l'intérêt de la couche repository.

Passez en B dès qu'il y a plusieurs instances, plusieurs serveurs, ou un besoin
de reporting.

---

## Render, pas à pas

Les services, le disque, les variables et la tâche planifiée sont décrits dans
[`render.yaml`](../render.yaml) : Render lit ce fichier et crée l'ensemble lui
même. Les commentaires du fichier expliquent chaque choix ; ci-dessous,
seulement ce qui se fait à la main.

### 0 — Rendre le dépôt accessible à Render  *(prérequis)*

Le dépôt est aujourd'hui **purement local** : `git remote -v` ne renvoie rien.
Render déploie depuis GitHub, GitLab ou Bitbucket, il faut donc y pousser le
code — dans un dépôt **privé** : l'historique ne contient aucun secret
(`.env.local` est ignoré), mais les textes, les tarifs et la structure du site
n'ont rien à gagner à être publics.

```bash
git remote add origin https://github.com/<compte>/les-roses-du-lac.git
```

```bash
git push -u origin main
```

### 1 — Créer les services

Dans Render : **New > Blueprint**, choisir le dépôt, puis **Apply**. Sont créés :

| Service | Rôle |
| --- | --- |
| `les-roses-du-lac` | le site (plan *starter*, région Francfort) |
| disque `donnees` | 1 Go monté sur `/var/data` — les réservations |
| `les-roses-du-lac-avis` | tâche horaire : demandes d'avis après la sortie |

**Le plan gratuit est exclu** : il n'accepte aucun disque persistant et met le
service en veille. Les réservations seraient perdues à chaque déploiement.
Compter l'instance *starter*, le disque (facturé au Go) et la tâche planifiée
(facturée à la seconde d'exécution, négligeable ici) ; les tarifs à jour sont
sur render.com/pricing.

### 2 — Saisir les variables

Render demande les variables marquées `sync: false` au moment du *Apply* ; les
autres sont déjà dans le fichier, et `AUTH_SECRET` comme `CRON_SECRET` sont
**tirés au hasard par Render** — il n'y a rien à générer ni à retenir.

À saisir sur le service web :

| Variable | Valeur |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | **l'URL Render** pendant la recette, p. ex. `https://les-roses-du-lac.onrender.com`, sans barre finale |
| `ADMIN_PASSWORD` | mot de passe du propriétaire, fort, transmis par un canal sûr |
| `STAFF_PASSWORD` | mot de passe de l'équipe — laisser vide s'il n'y a qu'un administrateur |
| `UNITECH_PAY_API_KEY` | **laisser vide au premier déploiement** — voir l'étape 4, l'ordre compte |
| | *(vide, Wave et Orange Money s'affichent « Bientôt disponible » et sont refusés côté serveur)* |
| `EMAIL_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO` | expédition des confirmations |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | mesure d'audience — vide : aucun script chargé |

Et sur la tâche planifiée : `SITE_URL`, la même URL que ci-dessus.

> **Les variables `NEXT_PUBLIC_…` sont incorporées au build.** Les modifier n'a
> aucun effet avant un **nouveau déploiement**.

> L'URL `…onrender.com` n'est **pas indexable** : `robots.txt` la refuse comme
> il refuse une URL absente (cf. `src/app/robots.ts`). C'est voulu — indexée,
> elle deviendrait un doublon du domaine définitif. L'indexation s'ouvre d'elle
> même le jour où la variable reçoit `https://lesrosesdulac.com`.

### 3 — Première mise en route

Le disque est vierge : la base est **vide**, et c'est l'état voulu. Les tarifs,
durées, créneaux et coordonnées se saisissent dans `/admin` (voir la checklist
plus bas).

**Ne jamais lancer `npm run seed` en production** : il écrit des réservations
fictives. En cas d'erreur, `npm run seed:reset` vide tout — depuis le *Shell* du
service, où `DATA_DIR` est déjà positionné.

### 4 — Paiement en ligne : la clé en dernier, jamais en premier

La clé Unitech Pay est valide et le compte marchand est ouvert : **poser
`UNITECH_PAY_API_KEY` sur Render suffit à proposer Wave et Orange Money à tout
visiteur**. Or seul le webhook signé `/api/payments/unitech/webhook` fait passer
un paiement à « réglé », et seul `payment_expired` libère le créneau.

Entre les deux, il y a une fenêtre à ne pas ouvrir : clé posée, webhook pas
encore abonné, un vrai client paie — l'argent arrive chez Unitech Pay, la
réservation reste indéfiniment « en attente », et le client regarde une page qui
tourne. L'abonnement n'est pas automatique et ne se fait qu'une fois.

D'où cet ordre, qui ferme la fenêtre complètement :

1. **Premier déploiement sans la clé.** Wave et Orange Money s'affichent alors
   « Bientôt disponible » et ne sont pas sélectionnables (`available: false`
   dans le payload de `/reservation`) ; l'API les refuse de son côté avec
   `payment_method_unavailable`. Le paiement sur place fonctionne, et les
   conditions de réservation restent exactes — elles n'annoncent pas un nombre
   de moyens.
2. **Abonner le site au webhook**, depuis le poste de développement (la clé y
   est déjà, dans `.env.local` ; elle n'a pas besoin d'être sur Render pour
   cette étape). Le script refuse toute adresse non HTTPS, donc il faut que
   l'URL Render existe :

   ```bash
   node scripts/unitech-pay.mjs webhook https://les-roses-du-lac.onrender.com/api/payments/unitech/webhook
   ```

3. **Vérifier que la clé répond** :

   ```bash
   npm run pay:balance
   ```

   > `pay:balance` n'affiche que les soldes. Il prouve que la clé est acceptée,
   > **pas** que le webhook est enregistré, ni sur quelle adresse : le script
   > n'implémente aucune lecture de l'abonnement. La seule preuve est l'étape 5,
   > un paiement réel qui passe à « Confirmée » tout seul.
   >
   > **Toujours passer l'URL en argument, jamais `npm run pay:webhook` seul.**
   > Sans argument, le script la déduit de `NEXT_PUBLIC_SITE_URL`, qui vaut
   > aujourd'hui `https://lesrosesdulac.com` — le domaine servant encore le site
   > Hostinger Horizons. Or cette SPA répond **HTTP 200 sur n'importe quel
   > chemin** (vérifié le 8 novembre 2026 sur
   > `/api/payments/unitech/webhook`). Un abonnement posé sur cette adresse
   > paraîtrait donc parfaitement sain : Unitech recevrait un 200 à chaque
   > notification, et aucune réservation ne serait jamais confirmée. C'est la
   > panne la plus coûteuse de cette procédure, parce qu'aucun signal ne la
   > dénonce.
   >
   > Le script le contrôle désormais lui-même : avant d'enregistrer quoi que ce
   > soit, il fait un GET sur la cible et **refuse** une adresse qui répond
   > `200 text/html` — la route n'accepte que POST, un GET y répond 405, donc
   > une page HTML signe un autre site. `--force` passe outre. Cela ne dispense
   > pas de passer l'URL en argument : le refus est un filet, pas une méthode.

4. **Poser `UNITECH_PAY_API_KEY` sur Render**, et redéployer. Wave et Orange
   Money apparaissent alors, avec un webhook qui les suit.
5. **Un paiement réel de petit montant** par Wave *et* par Orange Money, en
   vérifiant que la réservation passe à « Confirmée » sans intervention.

Toute cette séquence est **à refaire après la bascule du domaine** (étape 5) :
l'adresse enregistrée chez Unitech Pay est celle qui a été passée au script, et
elle ne se met pas à jour toute seule.

### 5 — Le domaine, en dernier

`lesrosesdulac.com` **sert aujourd'hui un autre site, en ligne**. Les
enregistrements `@` et `www` ne doivent pas bouger avant que l'URL Render soit
validée de bout en bout : tant que le DNS n'est pas touché, le site actuel reste
le filet de sécurité.

Dans l'ordre, une fois la recette terminée :

1. Render > *Settings* > **Custom Domain** : ajouter `lesrosesdulac.com` et
   `www.lesrosesdulac.com`. Render affiche les enregistrements à créer.
2. Les poser dans le DNS, en remplaçant l'`ALIAS @` et le `CNAME www` existants.
3. Attendre que Render affiche le certificat comme émis.
4. Passer `NEXT_PUBLIC_SITE_URL` (web) et `SITE_URL` (tâche) à
   `https://lesrosesdulac.com`, **puis redéployer** — sans quoi les liens des
   e-mails et le `robots.txt` restent sur l'ancienne URL.
5. Reprendre l'étape 4 avec la nouvelle URL : réabonner le webhook, vérifier,
   et refaire un paiement réel de petit montant.

### 6 — Sauvegardes

Le disque Render est persistant, ce n'est pas une sauvegarde : il ne protège ni
d'une fausse manœuvre, ni d'une corruption. Vérifier dans l'onglet du disque si
les instantanés automatiques sont inclus dans le plan retenu, et garder de toute
façon une copie **hors de Render** — `cat /var/data/db.json` depuis le *Shell*
du service suffit à en récupérer une.

Une sauvegarde jamais restaurée n'est pas une sauvegarde : tester la procédure.

### Ce qu'il ne faut pas faire sur ce service

- **Augmenter le nombre d'instances.** Chacune aurait son propre fichier de
  données, et les réservations se perdraient entre elles. Passer à PostgreSQL
  (voie B) est le seul moyen de monter en charge.
- Changer le `mountPath` du disque sans changer `DATA_DIR` : l'application
  repartirait sur une base vide, l'ancienne restant sur le disque.

---

## Variables d'environnement

Minimum pour une mise en ligne :

```
NEXT_PUBLIC_SITE_URL=https://www.exemple.sn
AUTH_SECRET=<48 octets aléatoires>
ADMIN_PASSWORD=<mot de passe fort>
DATA_DIR=/var/data
```

Générer le secret :

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Liste complète et commentée : [`.env.example`](../.env.example).

> Tant que `NEXT_PUBLIC_SITE_URL` est vide, `robots.txt` interdit l'indexation.
> C'est volontaire : cela protège les environnements de préproduction.

### Paiement en ligne

`UNITECH_PAY_API_KEY` active Wave **et** Orange Money. Elle est facultative :
sans elle, les deux options s'affichent « Bientôt disponible », ne sont pas
sélectionnables, et le paiement sur place fonctionne.

Si elle est renseignée, une étape de plus est **obligatoire après la mise en
ligne** — abonner le site aux notifications du fournisseur, en passant l'URL
en argument :

```bash
node scripts/unitech-pay.mjs webhook https://…/api/payments/unitech/webhook
```

Sans cet abonnement, les paiements aboutissent chez Unitech Pay mais aucune
réservation ne passe jamais à « réglée ». L'ordre à respecter est détaillé
à l'étape 4 de la procédure Render ; le détail du fournisseur est dans
[PAIEMENTS.md](PAIEMENTS.md).

---

## Build

```bash
npm ci
```

```bash
npm run build
```

```bash
npm run start
```

Le build échoue si le typage ou le lint échoue : un déploiement ne peut pas
partir sur du code cassé.

---

## Checklist de mise en production

### Données — bloquant

- [ ] Téléphone, WhatsApp, e-mail renseignés (`src/config/site.ts`)
- [ ] Adresse et coordonnées GPS du point de rendez-vous
- [ ] Tarifs saisis dans l'administration pour les trois activités
- [ ] Durées, capacités, créneaux et jours d'ouverture corrigés (valeurs DEMO remplacées)
- [ ] Conditions de réservation rédigées (`/conditions`)
- [ ] Mentions légales : dénomination, NINEA / RCCM
- [ ] `npm run seed:reset` exécuté — **aucune donnée de démonstration en production**

### Technique — bloquant

- [ ] `AUTH_SECRET` généré aléatoirement, propre à la production
- [ ] `ADMIN_PASSWORD` fort, transmis au client par un canal sûr
- [ ] `NEXT_PUBLIC_SITE_URL` défini
- [ ] HTTPS actif, redirection HTTP → HTTPS
- [ ] Sauvegarde quotidienne des données configurée **et testée par une restauration**
- [ ] `npm run build` passe
- [ ] `.env.local` absent du dépôt (déjà couvert par `.gitignore`)
- [ ] `DATA_DIR` pointe sur le disque persistant, et une réservation survit à un
      redéploiement (le vrai test : en créer une, redéployer, la retrouver)
- [ ] Service sur **une seule instance**
- [ ] Si le paiement en ligne est activé : webhook abonné **après** la mise en
      ligne, avec l'URL passée **en argument** (`node scripts/unitech-pay.mjs
      webhook https://…`) et non `npm run pay:webhook` seul, qui viserait le
      domaine servant encore l'ancien site
- [ ] Si le paiement en ligne est activé : **un paiement réel de petit montant**
      par Wave et par Orange Money passe à « Confirmée » sans intervention.
      C'est la seule preuve que le webhook est au bon endroit — `pay:balance`
      ne dit rien de l'abonnement

### Contenu

- [ ] Médias fournis et `status: "REAL"` ([MEDIAS.md](MEDIAS.md))
- [ ] Textes alternatifs FR et EN pour chaque image
- [ ] Traduction anglaise relue par un locuteur natif
- [ ] Articles du guide relus et validés

### SEO et mesure

- [ ] Fiche Google Business Profile créée, cohérente avec le site
- [ ] `google.reviewUrl` renseigné (indispensable à la boucle d'avis)
- [ ] Site déclaré dans Google Search Console
- [ ] `/sitemap.xml` soumis
- [ ] `NEXT_PUBLIC_GA_MEASUREMENT_ID` défini, `confirm_booking` marqué comme conversion

### Vérifications finales

- [ ] Réservation complète effectuée en conditions réelles, de bout en bout
- [ ] Confirmation reçue sur le canal configuré
- [ ] Si le paiement en ligne est activé : un paiement réel de petit montant
      effectué par Wave **et** par Orange Money, la réservation passant bien à
      « Confirmée » sans intervention manuelle
- [ ] Administration testée depuis un téléphone
- [ ] Modération d'un avis testée depuis /admin/avis (publication puis retrait)
- [ ] Parcours vérifié à 375 px, 768 px et 1440 px
- [ ] Lighthouse : Performance, Accessibilité, SEO et Bonnes pratiques ≥ 90
- [ ] Navigation complète au clavier, focus toujours visible
- [ ] `/admin` inaccessible sans authentification
- [ ] `/robots.txt` autorise bien l'indexation en production
- [ ] Une URL inexistante renvoie bien un code 404 (et non 200)
- [ ] `/opengraph-image` s'affiche correctement dans un aperçu de partage

---

## Exploitation

### Sauvegardes

En mode A, sauvegarder `.data/db.json` chaque jour, hors du serveur.
Une sauvegarde jamais restaurée n'est pas une sauvegarde : testez la procédure.

En mode B, activer les sauvegardes automatiques du service PostgreSQL et
vérifier la rétention.

### Surveillance

- Disponibilité de la page d'accueil et de `/api/availability`.
- Volume de notifications `FAILED` (visible en base, table `notifications`).
- Journal d'audit : toute action d'administration y est tracée.

### En cas d'incident

Le site public est statique : il reste debout même si les réservations
échouent. En cas de panne de la couche de données, les pages d'activité
continuent d'être servies et le tunnel affiche un état d'erreur explicite avec
une possibilité de reprise — jamais une page blanche.
