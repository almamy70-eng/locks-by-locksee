import type fr from "@/i18n/dictionaries/fr";

/**
 * Élargit les types littéraux issus du `as const` du dictionnaire FR pour
 * obtenir une forme réutilisable par les autres langues :
 *   "Réserver" -> string, readonly [...] -> Array
 */
type Widen<T> = T extends string
  ? string
  : T extends number
    ? number
    : T extends boolean
      ? boolean
      : T extends readonly (infer U)[]
        ? Widen<U>[]
        : T extends object
          ? { -readonly [K in keyof T]: Widen<T[K]> }
          : T;

/** Contrat de traduction : le FR fait foi, toute langue doit le couvrir. */
export type Dictionary = Widen<typeof fr>;

export type ActivitySlugKey = keyof Dictionary["activityContent"];
