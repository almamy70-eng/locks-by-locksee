# État du projet — Locks By Locksee

> **À lire en premier dans une nouvelle session.**
> Dernière mise à jour : 1er décembre 2026.

Plateforme de réservation pour Locks By Locksee, locticienne à Cité Fadia
(Dakar), avec déplacement à domicile. Socle repris de « Les Roses du Lac »
(export sans historique ni secrets), adapté à un salon.

Maquette cliquable de référence (vitrine + espace Locksee) :
`../maquette/index.html`.

---

## Ce qui est fait

| Sujet | Où |
| --- | --- |
| **Agenda à durée variable** : une prestation bloque toute sa durée, toutes prestations confondues ; un horaire n'est proposé que si la prestation entière tient avant la fermeture | `src/features/availability/overlap.ts` (testé), `service.ts`, `bookings.repository.ts` (contrôle atomique) |
| Durée figée sur chaque rendez-vous (`Booking.durationMinutes`) | `src/features/booking/service.ts` |
| Une cliente par rendez-vous : plus d'étape « participants » | `BookingFlow.tsx` |
| Blocages (congés, pauses) valables pour tout le salon | `schedule.repository.ts` |
| 7 prestations de Locksee (durées et tarifs **DEMO**) | `src/config/activities.ts` |
| Textes du site, FAQ, conditions, e-mails réécrits pour le salon | `src/i18n/dictionaries/fr.ts`, `src/config/terms.ts`, `src/features/notifications/` |
| Site en français seulement (anglais retiré) | `src/i18n/config.ts` |
| Charte noir / or / crème, police Playfair Display, emblème et logo e-mail | `src/app/globals.css`, `public/media/logo/`, `/api/email-logo` |
| Rappels Resend : veille du rendez-vous + relance de resserrage (avec accord) | `src/features/reminders/select.ts` (testé), tâche horaire `/api/cron/feedback` |
| **Écran Relances** (admin) : clientes dont le resserrage est dû sans rendez-vous à venir, chiffre d'affaires qui dort, bouton WhatsApp au message prêt, relance horodatée et tracée au journal | `/admin/relances`, `retwistDue` dans `src/features/reminders/select.ts` (testé), `RelanceButton.tsx` |
| Liens WhatsApp : un mobile sénégalais saisi sans indicatif reçoit le 221 | `src/lib/contact-links.ts` (testé) |
| Retiré : packs, guide, vue 360°, pages « expériences » | — |
| Références de rendez-vous : `LBL-XXXXXX` | `bookings.repository.ts` |
| **Vidéos de réalisations** (6, fournies le 02/12/2026) : MP4 H.264 720p + couvertures, section « En vidéo » de la galerie, 3 sur l'accueil — pas encore vues dans un navigateur (machine à court de mémoire) | `public/media/videos/`, `realisationVideos` dans `src/config/media.ts`, `VideoGrid.tsx` |

Vérifié le 30/11/2026 : `npm run typecheck`, `npm run lint`, `npm test`
(5 tests), `npm run build`, et un parcours réel sur le serveur de dev
(pose d'une journée, chevauchement refusé en 409, fermeture, dimanche).

## Ce qui reste (dans l'ordre conseillé)

1. ~~Acompte~~ — fait mais **en pause** depuis le 02/12/2026 : Locksee n'est pas prête à encaisser en ligne, tout se règle au salon. Réactivation : `docs/PAIEMENT-EN-LIGNE.md`.
2. ~~Validation manuelle~~ — fait : toute demande reste « à valider » ; Locksee confirme dans l'admin, la cliente reçoit alors son e-mail de confirmation (ou d'annulation).
3. ~~Déplacement à domicile~~ — fait : choix salon / domicile à l'étape date, 3 zones (frais + trajet, valeurs DEMO dans `src/config/home-visit.ts`), trajet aller et retour bloqué dans l'agenda (`overlap.ts`, testé), adresse sur la fiche admin, la page cliente et les e-mails. Pas encore dans la saisie admin (téléphone).
4. ~~Agenda admin unique et fiche cliente~~ — fait : `/admin/calendrier` (jour, semaine, mois), toutes prestations sur une seule grille horaire, trajets du domicile dessinés, clic pour bloquer ou débloquer une demi-heure ; `/admin/clientes` (recherche nom ou numéro) et fiche (visites, total, resserrage dû, notes, historique), regroupées par téléphone (`src/features/admin/clients.ts`, testé).
5. **Lien de désinscription** des relances de resserrage.
6. Photo des cheveux à la réservation.
7. WhatsApp automatique (API Business) — en attendant, boutons wa.me.

## À obtenir de Locksee

- Durées réelles et tarifs de chaque prestation, montant de l'acompte.
- Horaires d'ouverture (à saisir dans Administration → Informations).
- Zones et frais de déplacement.
- Conditions : annulation, retard, acompte (`docs/CONDITIONS-A-VALIDER.md`).
- Photos HD (réalisations, avec accord des clientes) et logo d'origine :
  les visuels actuels sont des captures de ses stories, en basse résolution.
- Adresse exacte, e-mail, réseaux sociaux, numéro WhatsApp (supposé = téléphone).

## Mise en ligne

- **Compte Resend dédié** : le forfait gratuit du compte existant est plafonné à
  3 domaines, déjà pris (voir `docs/NOTIFICATIONS.md`).
- Paiement en ligne en pause : compte marchand Unitech Pay plus tard (`docs/PAIEMENT-EN-LIGNE.md`).
- Hébergement sur **Vercel** (décidé le 02/12/2026).
  - PostgreSQL : **vérifié en production le 02/12/2026** (lecture, écriture, refus d'un double sur le même créneau). Avec `DATABASE_URL` (+ `DATABASE_URL_UNPOOLED`), le document de l'application est rangé dans une ligne JSONB verrouillée à chaque écriture (`src/server/db/postgres.ts`, table `Store`, migration `prisma/migrations/0001_init`). Sans, le fichier `.data/db.json` reste utilisé en local. `npm run db:import` copie la démo locale vers la base. Ancien schéma relationnel : `docs/schema-relationnel.prisma`.
  - **En ligne : https://locks-by-locksee.vercel.app** (02/12/2026). Dépôt rendu public pour que l'offre Hobby accepte les commits ; le build réessaie la migration si Neon est en veille (`scripts/db-migrate.mjs`).
  - Reste : saisir dans Vercel `AUTH_SECRET`, `ADMIN_PASSWORD`, `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL` (puis redéployer) ; annuler la réservation de test LBL-9WQ9EY ; double authentification admin ; Resend ; offre Pro à prévoir (usage commercial).
  - Limitation de débit en mémoire : par instance sur Vercel (moins stricte), acceptable au début.
- Code sur GitHub (dépôt privé) : https://github.com/almamy70-eng/locks-by-locksee, branche main (transféré depuis leaderbusiness221-art le 02/12/2026 pour que Vercel y ait accès).
- Vercel : projet `locks-by-locksee`, équipe TOUBA TECH (offre Hobby), déploiement automatique à chaque envoi sur main. Base Neon `neon-rose-river` (Francfort, gratuite), variables `DATABASE_*` ; les déploiements de prévisualisation ont leur propre branche de base.
