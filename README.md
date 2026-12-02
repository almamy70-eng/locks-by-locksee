# Locks By Locksee

Réservation en ligne pour un salon de locks — Cité Fadia, Dakar, Sénégal.

Une cliente choisit sa prestation (pose de micro locks, sisterlocks, dreadlocks,
resserrage, réparation, soins, conseil), sa date et son horaire, réserve, et
reçoit une confirmation puis ses rappels par e-mail. Locksee gère son agenda
depuis son téléphone.

Construit à partir de la plateforme « Les Roses du Lac » (même socle : tunnel,
paiement Wave / Orange Money, notifications, administration). Ce qui a changé et
ce qui reste : **docs/ETAT-DU-PROJET.md**.

---

## Démarrage

```bash
npm install
```

```bash
cp .env.example .env.local
```

Renseignez au minimum `AUTH_SECRET` et `ADMIN_PASSWORD` pour accéder à
l'administration (voir [`.env.example`](.env.example) pour la liste complète).

```bash
npm run seed
```

```bash
npm run dev
```

- Site public : http://localhost:3000
- Administration : http://localhost:3000/admin

`npm run seed` remplit une base de démonstration (réservations fictives,
clairement identifiées). `npm run seed:reset` la vide.

### Scripts

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm run start` | Serveur de production |
| `npm run lint` | ESLint |
| `npm run typecheck` | Vérification TypeScript |
| `npm run seed` | Données de démonstration |
| `npm run seed:reset` | Vider les données |
| `npm run 360:demo` | Séquence 360 de démonstration |
| `npm run 360:import` | Importer une vraie séquence 360 |

---

## Architecture

```
src/
├── app/
│   ├── (site)/[locale]/        Site public — layout racine, i18n FR/EN
│   │   ├── activites/[slug]/   Pages activité (SSG, 2 langues)
│   │   ├── reservation/        Tunnel + confirmation
│   │   ├── experience-feedback/[token]/
│   │   ├── guide/[slug]/       Hub éditorial SEO
│   │   └── …                   galerie, faq, à propos, contact, packs…
│   ├── (admin)/admin/          Administration — layout racine distinct
│   │   ├── login/
│   │   └── (dashboard)/        Garde d'accès + coquille admin
│   │       ├── reservations/           Liste et filtres
│   │       │   ├── nouvelle/           Saisie d'un appel téléphonique
│   │       │   ├── export/             Export CSV (route handler)
│   │       │   └── [id]/               Fiche réservation
│   │       ├── avis/               Modération des avis
│   │       ├── packs/              Prix et contenu des packs
│   │       ├── parametres/         Informations de l’établissement
│   │       ├── journal/            Journal d'audit (propriétaire seul)
│   │       └── error · loading · not-found
│   ├── api/                    availability · bookings · feedback
│   ├── sitemap.ts · robots.ts  SEO
│   ├── icon.svg · opengraph-image.tsx
│   ├── global-error.tsx        Filet de sécurité ultime
│   └── globals.css             Design tokens
├── components/
│   ├── ui/                     Design System (Button, Card, Field, Overlay…)
│   ├── layout/                 Navbar, Footer, Breadcrumbs, StickyBookingBar
│   ├── gallery/ · media/ · seo/
│   └── home/
├── features/
│   ├── activities/ · availability/ · booking/
│   ├── notifications/ · payments/ · reviews/ · admin/
├── server/
│   ├── db/                     Adaptateur de persistance
│   ├── repositories/           Accès aux données (interface stable)
│   ├── auth.ts · rate-limit.ts
├── config/                     site · activities · media · routes
├── content/                    Articles du guide
├── i18n/                       Dictionnaires FR/EN + provider
├── hooks/ · lib/ · types/
└── proxy.ts                    Routage des langues
```

**Règle structurante** : aucune page ni aucun composant n'accède directement au
stockage. Tout passe par `src/server/repositories`. Basculer du stockage fichier
vers PostgreSQL ne touche donc que cette couche.

---

## Documentation

| Document | Contenu |
| --- | --- |
| [docs/ETAT-DU-PROJET.md](docs/ETAT-DU-PROJET.md) | **À lire en premier** — où en est le projet, ce qui bloque |
| [docs/DONNEES-CLIENT.md](docs/DONNEES-CLIENT.md) | Ce que le client doit fournir |
| [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md) | Tokens, composants, règles d'usage |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Modèle de données, flux, décisions techniques |
| [docs/MEDIAS.md](docs/MEDIAS.md) | Formats attendus, où déposer les fichiers, vue 360° |
| [docs/NOTIFICATIONS.md](docs/NOTIFICATIONS.md) | Brancher e-mail, SMS, WhatsApp |
| [docs/PAIEMENTS.md](docs/PAIEMENTS.md) | Wave et Orange Money via Unitech Pay |
| [docs/SEO-ANALYTICS.md](docs/SEO-ANALYTICS.md) | Infrastructure SEO et événements de conversion |
| [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md) | Mise en production et checklist |

---

## État des données

Le produit distingue rigoureusement trois natures de données :

| Statut | Signification | Exemple |
| --- | --- | --- |
| `REAL` | Vérifiable ou fournie par le client | Les trois activités proposées |
| `TO_CONFIGURE` | Attendue, absente aujourd'hui | Tarifs, téléphone, adresse |
| `DEMO` | Valeur de fonctionnement, à remplacer | Durées, capacités, créneaux |

**Rien n'a été inventé.** Aucun tarif, aucune note, aucun avis, aucune
statistique de fréquentation, aucune certification, aucune coordonnée.
Là où une donnée manque, l'interface le dit honnêtement
(« Tarif communiqué à la confirmation ») plutôt que d'afficher une valeur fausse.

En développement, les données non définitives portent un marqueur visible
(`DEMO`, `À CONFIGURER`, `MÉDIA À FOURNIR`) — masqué en production.

La liste exacte de ce qui reste à fournir : [docs/DONNEES-CLIENT.md](docs/DONNEES-CLIENT.md).

---

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Zod ·
PostgreSQL via Prisma (schéma prêt, cf. `prisma/schema.prisma`).
