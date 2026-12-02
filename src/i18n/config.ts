import type { Locale } from "@/types";

/**
 * Architecture i18n — aucun texte n'est ecrit en dur dans les composants.
 *
 * Langue active : fr (defaut, sans prefixe d'URL). Pour ajouter l'anglais :
 * ecrire src/i18n/dictionaries/en.ts, le brancher dans src/i18n/index.ts,
 * puis l'ajouter ici — rien d'autre a modifier dans le routage.
 */
export const locales: Locale[] = ["fr"];
export const defaultLocale: Locale = "fr";

/** Locales dont l'architecture est prete mais la traduction non livree. */
export const plannedLocales = ["en"] as const;

export const localeLabels: Record<Locale, string> = {
  fr: "Francais",
  en: "English",
};

export const localeHtmlLang: Record<Locale, string> = {
  fr: "fr-SN",
  en: "en",
};

export function isLocale(value: string): value is Locale {
  return (locales as string[]).includes(value);
}

/**
 * La locale par defaut n'a pas de prefixe (/activites), les autres en ont un
 * (/en/activites). Le rewrite est assure par src/middleware.ts.
 */
export function localizedPath(path: string, locale: Locale): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (locale === defaultLocale) return clean;
  return `/${locale}${clean === "/" ? "" : clean}`;
}

/** Retire le prefixe de locale d'un chemin pour obtenir le chemin canonique FR. */
export function stripLocale(pathname: string): string {
  for (const locale of locales) {
    if (locale === defaultLocale) continue;
    if (pathname === `/${locale}`) return "/";
    if (pathname.startsWith(`/${locale}/`)) return pathname.slice(locale.length + 1);
  }
  return pathname;
}
