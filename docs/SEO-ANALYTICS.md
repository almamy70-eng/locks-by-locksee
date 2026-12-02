# SEO et Analytics

## Architecture d'URL

```
/                               Accueil
/activites                      Liste
/activites/quad                 ┐
/activites/dromadaire           ├ pages de conversion principales
/activites/pirogue              ┘
/experiences
/packs
/galerie
/a-propos
/faq
/guide                          Hub éditorial
/guide/que-faire-au-lac-rose
/guide/preparer-sa-visite-au-lac-rose
/contact
/conditions                     désindexée tant qu'elle n'est pas rédigée
```

Version anglaise sous `/en/…`. Le français, langue par défaut, n'a pas de
préfixe : une seule URL canonique par page.

### Ajouter une page SEO

- **Article de guide** : ajouter une entrée dans `src/content/guide.ts`
  (FR et EN). Métadonnées, fil d'Ariane, `hreflang`, `Article` schema.org,
  génération statique et plan du site sont automatiques.
- **Activité** : ajouter l'entrée dans `src/config/activities.ts` et le contenu
  dans les deux dictionnaires. La page, ses données structurées et son entrée de
  sitemap suivent.

---

## Métadonnées

Toute page passe par `buildMetadata()` (`src/lib/seo.ts`) et obtient :

- `title` et `meta description` propres ;
- `canonical` absolue ;
- `hreflang` fr / en / `x-default` ;
- Open Graph et Twitter/X ;
- directives `robots` explicites.

Le gabarit de titre (`%s | Les Roses du Lac`) est appliqué par le layout : les
titres de page ne doivent **pas** répéter le nom de la marque.

---

## Données structurées

| Type | Emplacement | Note |
| --- | --- | --- |
| `TouristAttraction` | Toutes les pages publiques | Champs absents omis, jamais inventés |
| `Product` + `Offer` | Pages d'activité | `Offer` seulement si un tarif existe |
| `FAQPage` | Accueil, FAQ, pages d'activité | Reprend exactement le contenu affiché |
| `BreadcrumbList` | Toutes les pages internes | |
| `Article` | Articles du guide | |

**`aggregateRating` est volontairement absent.** Publier une note non issue d'une
source vérifiable expose à une pénalité Google. Elle ne sera ajoutée que si les
notes proviennent de l'API Google Places.

---

## Plan du site et robots

- `/sitemap.xml` — généré depuis les routes, les activités publiées et les
  articles validés, avec `alternates.languages` pour chaque entrée.
- `/robots.txt` — **interdit toute indexation tant que `NEXT_PUBLIC_SITE_URL`
  n'est pas défini**. Un environnement de préproduction indexé fait plus de
  dégâts qu'il n'apporte de visibilité.

Exclus de l'indexation : `/admin`, `/api/`, confirmations de réservation, pages
de retour d'expérience, tunnel de réservation.

---

## Référencement local

À faire hors du code, mais déterminant :

1. Créer ou revendiquer la **fiche Google Business Profile** — c'est le premier
   levier de visibilité locale, avant le site lui-même.
2. Renseigner catégorie, horaires, zone de service, photos.
3. Assurer la cohérence stricte **nom / adresse / téléphone** entre la fiche
   Google et le site (le `TouristAttraction` schema.org est là pour ça).
4. Déclarer le site dans **Google Search Console** et y soumettre le sitemap.
5. Chercher des liens locaux réels : offices de tourisme, hébergements
   partenaires, guides régionaux.

**Ne jamais** acheter de liens ni publier de contenu généré uniquement pour
manipuler le classement. Le hub `/guide` existe pour répondre à de vraies
questions de visiteurs.

---

## Contenu éditorial

Publiés : « Que faire au Lac Rose ? » et « Préparer sa visite au Lac Rose ».
Ils ne contiennent aucune information non vérifiable — ni tarif de transport,
ni durée de trajet, ni recommandation d'établissement tiers.

Sujets à ouvrir une fois les informations disponibles :

- Comment aller au Lac Rose depuis Dakar (nécessite trajets et repères réels)
- Excursion à la journée au Lac Rose
- Quelle saison choisir
- Quad au Lac Rose · Balade en dromadaire (pages thématiques approfondies)

Un article marqué `reviewRequired: true` n'est ni listé, ni indexé, ni présent
dans le sitemap tant qu'il n'est pas validé.

---

## Analytics

`src/lib/analytics.ts` pousse dans `dataLayer` et appelle `gtag` s'il existe.
Sans `NEXT_PUBLIC_GA_MEASUREMENT_ID`, **aucun script de mesure n'est chargé** —
performance préservée et vie privée respectée par défaut.

### Tunnel mesuré

```
page_view
  → view_activity
    → begin_booking          source : flow | url | availability_preview
      → select_date
        → select_slot
          → select_participants
            → enter_details
              → select_payment_method
                → confirm_booking      ← conversion
```

Événements complémentaires : `booking_error` (avec la raison :
`slot_unavailable`, `rate_limited`, `network`…), `contact_click`
(whatsapp / phone / email), `leave_review`.

### Ce qu'il faut regarder

| Indicateur | Ce qu'il révèle |
| --- | --- |
| `view_activity` → `begin_booking` | Efficacité des pages d'activité |
| `select_slot` → `confirm_booking` | Friction du tunnel |
| Volume de `booking_error: slot_unavailable` | Capacité réellement saturée |
| `contact_click` vs `confirm_booking` | Part des visiteurs qui préfèrent appeler |
| Répartition `begin_booking.source` | Valeur des créneaux cliquables |

Dans GA4, marquer `confirm_booking` comme conversion. Le paramètre `value`
n'a de sens qu'une fois les tarifs configurés — il vaut `null` avant.

### Vie privée

Aucune donnée personnelle n'est envoyée à la mesure d'audience : ni e-mail, ni
téléphone, ni nom. Seule la référence de réservation, non nominative, accompagne
l'événement de conversion. `anonymize_ip` est actif.
