"use client";

import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";
import type { Locale } from "@/types";
import type { Dictionary } from "@/i18n/types";
import { localizedPath } from "@/i18n/config";

interface I18nValue {
  locale: Locale;
  dict: Dictionary;
  /** Préfixe un chemin interne avec la locale courante. */
  href: (path: string) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

/**
 * Rend le dictionnaire disponible aux composants clients. Le dictionnaire est
 * un objet sérialisable : il traverse la frontière serveur/client sans coût
 * de runtime supplémentaire.
 */
export function I18nProvider({
  locale,
  dict,
  children,
}: {
  locale: Locale;
  dict: Dictionary;
  children: ReactNode;
}) {
  const value = useMemo<I18nValue>(
    () => ({
      locale,
      dict,
      href: (path: string) => localizedPath(path, locale),
    }),
    [locale, dict],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n doit être utilisé à l'intérieur de <I18nProvider>.");
  }
  return ctx;
}
