"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Media query réactive.
 *
 * Implémentée avec `useSyncExternalStore` plutôt qu'avec un effet : la valeur
 * serveur est explicitement `false`, la valeur client est lue au moment du
 * rendu, et React gère lui-même l'abonnement. Aucun rendu en cascade, aucune
 * divergence d'hydratation.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    [query],
  );

  const getSnapshot = useCallback(() => window.matchMedia(query).matches, [query]);

  // Sur le serveur, aucune media query n'est évaluable : on renvoie false et
  // le vrai résultat arrive à l'hydratation.
  const getServerSnapshot = useCallback(() => false, []);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function usePrefersReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}

export function useIsDesktop(): boolean {
  return useMediaQuery("(min-width: 1024px)");
}
