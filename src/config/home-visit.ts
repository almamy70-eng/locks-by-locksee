/**
 * =============================================================================
 * DÉPLACEMENT À DOMICILE
 * =============================================================================
 *
 * Une zone = un forfait de déplacement (ajouté au prix de la prestation) et un
 * temps de trajet (un sens), bloqué dans l'agenda avant ET après le rendez-vous
 * (features/availability/overlap.ts).
 *
 * Valeurs DEMO : zones, frais et trajets réels à obtenir de Locksee
 * (docs/CONDITIONS-A-VALIDER.md).
 * =============================================================================
 */

export interface HomeZone {
  id: string;
  label: string;
  /** Quartiers donnés en exemple à la cliente. */
  hint: string;
  fee: number;
  travelMinutes: number;
}

export const homeZones: HomeZone[] = [
  {
    id: "proche",
    label: "Quartiers proches",
    hint: "Parcelles Assainies, Golf, Guédiawaye",
    fee: 3_000,
    travelMinutes: 30,
  },
  {
    id: "dakar",
    label: "Dakar",
    hint: "Grand Yoff, Liberté, Mermoz, Plateau, Almadies",
    fee: 5_000,
    travelMinutes: 45,
  },
  {
    id: "banlieue",
    label: "Banlieue éloignée",
    hint: "Pikine, Thiaroye, Keur Massar, Rufisque",
    fee: 7_000,
    travelMinutes: 60,
  },
];

export function findHomeZone(id: string | null | undefined): HomeZone | null {
  return homeZones.find((z) => z.id === id) ?? null;
}
