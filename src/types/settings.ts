/**
 * =============================================================================
 * PARAMÈTRES DE L'ÉTABLISSEMENT
 * =============================================================================
 *
 * Ce sont les informations que seul le client possède : coordonnées, adresse,
 * horaires, fiche Google, mentions légales.
 *
 * Elles vivaient dans un fichier de code, ce qui imposait un développeur et un
 * redéploiement pour changer un numéro de téléphone. Elles sont désormais
 * éditables depuis l'administration (Paramètres) et stockées comme les autres
 * données d'exploitation.
 *
 * `null` reste une valeur parfaitement légitime : elle signifie « pas encore
 * communiqué », et l'interface publique masque alors proprement le bloc
 * concerné plutôt que d'afficher une valeur inventée.
 * =============================================================================
 */

/** Horaires d'un jour de la semaine. 0 = dimanche … 6 = samedi. */
export interface OpeningHoursDay {
  weekday: number;
  closed: boolean;
  /** Format "HH:mm". Ignoré si `closed` vaut true. */
  open: string;
  close: string;
}

export interface SiteSettings {
  /* --- Contact --- */
  phone: string | null;
  /** Numéro WhatsApp, format international. */
  whatsapp: string | null;
  email: string | null;

  /* --- Localisation --- */
  addressLine: string | null;
  city: string | null;
  coordinates: { lat: number; lng: number } | null;
  googleMapsUrl: string | null;
  /**
   * Formulation validée par le client pour la distance depuis Dakar.
   * Champ libre volontairement : une distance non vérifiée ne doit pas être
   * affichée, et seul le client peut confirmer la sienne.
   */
  distanceFromDakar: string | null;

  /* --- Horaires --- */
  openingHours: OpeningHoursDay[] | null;

  /* --- Fiche Google --- */
  googleReviewUrl: string | null;
  googlePlaceId: string | null;

  /* --- Mentions légales --- */
  companyName: string | null;
  registration: string | null;
  foundedYear: number | null;

  /* --- Traçabilité --- */
  updatedAt: string | null;
}

/** Paramètres vierges : rien n'est présumé, rien n'est inventé. */
export const emptySiteSettings = (): SiteSettings => ({
  phone: null,
  whatsapp: null,
  email: null,
  addressLine: null,
  city: null,
  coordinates: null,
  googleMapsUrl: null,
  distanceFromDakar: null,
  openingHours: null,
  googleReviewUrl: null,
  googlePlaceId: null,
  companyName: null,
  registration: null,
  foundedYear: null,
  updatedAt: null,
});

/** Champs qui bloquent la mise en ligne tant qu'ils ne sont pas renseignés. */
export const REQUIRED_SETTINGS: (keyof SiteSettings)[] = [
  "phone",
  "email",
  "addressLine",
  "city",
  "coordinates",
];

/** Nombre de champs bloquants encore vides — pilote l'alerte du tableau de bord. */
export function missingRequiredSettings(settings: SiteSettings): (keyof SiteSettings)[] {
  return REQUIRED_SETTINGS.filter((key) => settings[key] === null);
}
