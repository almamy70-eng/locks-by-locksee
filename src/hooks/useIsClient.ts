"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * Vrai une fois l'hydratation terminée, faux pendant le rendu serveur ET
 * pendant le rendu d'hydratation.
 *
 * C'est la manière correcte de conditionner un rendu à la présence du
 * navigateur : contrairement à `typeof document !== "undefined"`, React connaît
 * ici la valeur servie côté serveur et ne signale donc aucune divergence
 * d'hydratation. Contrairement à un `useEffect(() => setMounted(true))`, aucun
 * état n'est écrit dans un effet.
 *
 * À réserver aux éléments réellement impossibles à rendre côté serveur
 * (portails vers document.body). Tout le reste doit être rendu par le serveur.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
