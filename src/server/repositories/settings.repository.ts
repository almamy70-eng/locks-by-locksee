import "server-only";

import { mutateDatabase, readDatabase } from "@/server/db/store";
import { siteConfig, fieldValue } from "@/config/site";
import {
  emptySiteSettings,
  type OpeningHoursDay,
  type SiteSettings,
} from "@/types/settings";

/**
 * Paramètres de l'établissement.
 *
 * Résolution en deux couches, comme pour les activités :
 *   1. les valeurs de `src/config/site.ts` (aujourd'hui toutes nulles,
 *      elles documentent ce qui est attendu) ;
 *   2. la saisie du propriétaire dans l'administration, qui les remplace.
 *
 * Aucun appelant n'a à connaître cette mécanique : il lit `getSettings()`.
 */

/** Valeurs par défaut issues de la configuration versionnée. */
function configDefaults(): SiteSettings {
  return {
    ...emptySiteSettings(),
    phone: fieldValue(siteConfig.contact.phone),
    whatsapp: fieldValue(siteConfig.contact.whatsapp),
    email: fieldValue(siteConfig.contact.email),
    addressLine: fieldValue(siteConfig.location.addressLine),
    city: fieldValue(siteConfig.location.city),
    coordinates: fieldValue(siteConfig.location.coordinates),
    googleMapsUrl: fieldValue(siteConfig.location.googleMapsUrl),
    distanceFromDakar: fieldValue(siteConfig.location.distanceFromDakar),
    googleReviewUrl: fieldValue(siteConfig.google.reviewUrl),
    googlePlaceId: fieldValue(siteConfig.google.placeId),
    companyName: fieldValue(siteConfig.legal.companyName),
    registration: fieldValue(siteConfig.legal.registration),
    foundedYear: fieldValue(siteConfig.legal.foundedYear),
  };
}

export async function getSettings(): Promise<SiteSettings> {
  const db = await readDatabase();
  const stored = db.settings ?? {};

  // La saisie du propriétaire prime, y compris lorsqu'il a explicitement vidé
  // un champ : `null` signifie « retiré du site », et ne doit donc pas
  // retomber sur la valeur par défaut. Seul `undefined` (champ jamais saisi)
  // laisse la valeur par défaut s'appliquer — c'est exactement la sémantique
  // de la fusion d'objets, à condition d'écarter les clés `undefined`.
  const provided = Object.fromEntries(
    Object.entries(stored).filter(([, value]) => value !== undefined),
  ) as Partial<SiteSettings>;

  return { ...configDefaults(), ...provided };
}

export async function updateSettings(
  patch: Partial<SiteSettings>,
): Promise<SiteSettings> {
  await mutateDatabase((db) => {
    db.settings = {
      ...db.settings,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
  });
  return getSettings();
}

/* ============================================================================
   HORAIRES
   ========================================================================== */

const SCHEMA_DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

/**
 * Convertit les horaires saisis (un bloc par jour) au format schema.org.
 * Un jour fermé est simplement absent : schema.org l'interprète correctement.
 */
export function toSchemaOpeningHours(
  days: OpeningHoursDay[] | null,
): string[] | null {
  if (!days || days.length === 0) return null;

  const open = days
    .filter((day) => !day.closed && day.open && day.close)
    .sort((a, b) => a.weekday - b.weekday)
    .map((day) => `${SCHEMA_DAYS[day.weekday]} ${day.open}-${day.close}`);

  return open.length > 0 ? open : null;
}

/** Horaires par défaut proposés dans le formulaire — jamais publiés tels quels. */
export function defaultOpeningHours(): OpeningHoursDay[] {
  return Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    closed: false,
    open: "09:00",
    close: "18:00",
  }));
}
