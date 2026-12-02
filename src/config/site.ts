import type { DataStatus, Locale } from "@/types";

/**
 * =============================================================================
 * CONFIGURATION ENTREPRISE — LOCKS BY LOCKSEE
 * =============================================================================
 *
 * RÈGLE ABSOLUE : rien n'est inventé ici.
 *
 * Les valeurs marquées REAL figurent sur les visuels publiés par Locksee
 * (flyers de ses stories, relevés le 30 novembre 2026). Les valeurs manquantes
 * restent nulles : l'interface masque alors le bloc concerné.
 *
 * Chaque champ porte un statut :
 *   REAL          -> information publiée par la cliente ou vérifiable
 *   TO_CONFIGURE  -> la cliente doit fournir la valeur (null en attendant)
 *   DEMO          -> valeur supposée, à confirmer avant mise en ligne
 *
 * Ces valeurs sont les DÉFAUTS versionnés. La propriétaire peut les modifier
 * elle-même depuis Administration → Informations, sans redéploiement ; c'est
 * alors sa saisie qui fait foi (voir server/repositories/settings.repository).
 * =============================================================================
 */

interface Field<T> {
  value: T | null;
  status: DataStatus;
  /** Note interne — jamais affichée au visiteur. */
  note?: string;
}

const todo = <T>(note: string): Field<T> => ({
  value: null,
  status: "TO_CONFIGURE",
  note,
});

const real = <T>(value: T, note?: string): Field<T> => ({
  value,
  status: "REAL",
  note,
});

const assumed = <T>(value: T, note: string): Field<T> => ({
  value,
  status: "DEMO",
  note,
});

export const siteConfig = {
  name: "Locks By Locksee",
  shortName: "Locksee",

  /** URL canonique de production. À définir via NEXT_PUBLIC_SITE_URL. */
  url:
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
    "http://localhost:3000",

  defaultLocale: "fr" as Locale,
  locales: ["fr"] as Locale[],
  plannedLocales: [] as const,

  currency: "XOF" as const,
  /** Le Sénégal est à UTC+0 toute l'année. */
  timeZone: "Africa/Dakar",

  location: {
    region: real("Cité Fadia, Dakar", "Flyers"),
    addressLine: real("Cité Fadia", "Flyers — adresse précise ou repère à fournir"),
    city: real("Dakar"),
    country: real("SN"),
    coordinates: todo<{ lat: number; lng: number }>(
      "Position du salon (épingle Google Maps)",
    ),
    plusCode: todo<string>("Plus Code Google du salon"),
    googleMapsUrl: todo<string>("Lien Google Maps du salon"),
    distanceFromDakar: todo<string>("Sans objet : le salon est à Dakar"),
  },

  contact: {
    phone: real("+221 77 326 57 47", "Flyers « Nos prestations » et logo"),
    whatsapp: assumed(
      "+221 77 326 57 47",
      "Supposé identique au téléphone des flyers — à confirmer",
    ),
    email: todo<string>("Adresse e-mail du salon"),
    openingHours: todo<string[]>("À saisir dans Administration → Informations"),
  },

  /** Comptes à fournir : ils s'affichent dans le pied de page dès qu'ils existent. */
  social: {
    instagram: todo<string>("Compte Instagram"),
    facebook: todo<string>("Page Facebook"),
    tiktok: todo<string>("Compte TikTok"),
    youtube: todo<string>("Chaîne YouTube"),
    snapchat: todo<string>("Compte Snapchat"),
  },

  google: {
    reviewUrl: todo<string>(
      "URL Google d'écriture d'avis (Google Business → Demander des avis)",
    ),
    placeId: todo<string>("Google Place ID"),
    /** Uniquement via l'API Google Places — jamais saisie à la main. */
    aggregateRating: todo<{ rating: number; count: number }>(
      "Uniquement via l'API Google Places — jamais saisi à la main",
    ),
  },

  legal: {
    companyName: todo<string>("Dénomination exacte"),
    registration: todo<string>("NINEA / RCCM"),
    foundedYear: todo<number>("Année de création"),
  },

  analytics: {
    gaMeasurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? null,
  },
} as const;

export type SiteConfig = typeof siteConfig;

/** Vrai si le champ est exploitable pour l'affichage public. */
export function isProvided<T>(field: Field<T>): field is Field<T> & { value: T } {
  return field.value !== null && field.value !== undefined;
}

/** Renvoie la valeur si elle est fournie, sinon null. Jamais de valeur inventée. */
export function fieldValue<T>(field: Field<T>): T | null {
  return isProvided(field) ? field.value : null;
}

/**
 * Les coordonnées, l'adresse, les horaires et la fiche Google sont modifiables
 * par la propriétaire depuis l'administration ; `getSettings()` résout la
 * valeur effective (config par défaut + saisie).
 *
 * Les liens de contact se construisent avec src/lib/contact-links.ts.
 */
