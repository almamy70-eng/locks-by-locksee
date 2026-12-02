import "server-only";

import type { Locale } from "@/types";
import type { Dictionary } from "@/i18n/types";
import { defaultLocale, isLocale } from "@/i18n/config";

/**
 * Chargement paresseux des dictionnaires : seule la langue demandée est
 * embarquée dans le bundle de la route rendue.
 */
const loaders: Record<Locale, () => Promise<Dictionary>> = {
  fr: async () =>
    (await import("@/i18n/dictionaries/fr")).default as unknown as Dictionary,
  /* Pas de version anglaise pour l'instant : la locale reste typée pour une
     traduction future, mais n'est pas servie (voir i18n/config.ts). */
  en: async () =>
    (await import("@/i18n/dictionaries/fr")).default as unknown as Dictionary,
};

export async function getDictionary(locale: string): Promise<Dictionary> {
  const safe: Locale = isLocale(locale) ? locale : defaultLocale;
  return loaders[safe]();
}

export type { Dictionary };
