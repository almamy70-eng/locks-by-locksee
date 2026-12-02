import type { Activity, ActivityFormula, MediaAsset } from "@/types";
import { locks } from "@/config/media";

/**
 * =============================================================================
 * PRESTATIONS — Locks By Locksee
 * =============================================================================
 *
 * Source : flyer « Nos prestations » publié par Locksee (30 novembre 2026).
 * Les prestations sont les siennes ; les DURÉES et les TARIFS ne sont pas
 * publiés : ce sont des valeurs de travail (statut DEMO), à corriger dans
 * Administration → Prestations avant la mise en ligne.
 *
 * Modèle « agenda » (voir features/availability/overlap.ts) :
 *   - `durationMinutes` de la formule = temps bloqué dans l'agenda ;
 *   - `slotTimes` = heures de début proposées ; un horaire n'est retenu que si
 *     la prestation ENTIÈRE tient avant la fermeture du salon ;
 *   - `capacityPerSlot` = clientes coiffées en même temps (1 : Locksee seule).
 *
 * Les textes (titres, descriptions, FAQ) vivent dans src/i18n/dictionaries/fr.ts.
 * =============================================================================
 */

const formula = (id: string, durationMinutes: number, price: number): ActivityFormula => ({
  id,
  durationMinutes,
  price,
  unit: "per_person",
  status: "DEMO",
});

/** Toutes les demi-heures, de 9 h à 18 h 30 : l'agenda écarte ce qui déborde. */
const EVERY_HALF_HOUR = Array.from({ length: 20 }, (_, i) => {
  const minutes = 9 * 60 + i * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});

/** Les poses occupent la journée : on commence le matin. */
const MORNING_ONLY = ["09:00"];

/** Lundi à samedi. Les horaires précis se règlent dans Paramètres. */
const MON_TO_SAT = [1, 2, 3, 4, 5, 6];

/** Délai conseillé avant le resserrage suivant (relance par e-mail). */
const RETWIST_DAYS = 35;

/** La prestation proposée aux clientes relancées (lien de réservation, estimation du CA). */
export const RETWIST_ACTIVITY_ID = "act_resserrage";

const prestation = (p: {
  id: string;
  slug: string;
  order: number;
  formula: ActivityFormula;
  cover: MediaAsset;
  gallery?: MediaAsset[];
  slotTimes?: string[];
  retwistAfterDays?: number;
}): Activity => ({
  id: p.id,
  slug: p.slug,
  category: p.slug,
  formulas: [p.formula],
  durationMinutes: p.formula.durationMinutes,
  capacityPerSlot: 1,
  minParticipants: 1,
  maxParticipantsPerBooking: 1,
  pricing: { amount: p.formula.price, currency: "XOF", unit: "per_person", status: "DEMO" },
  status: "PUBLISHED",
  order: p.order,
  cover: p.cover,
  gallery: p.gallery ?? [p.cover],
  slotTimes: p.slotTimes ?? EVERY_HALF_HOUR,
  openWeekdays: MON_TO_SAT,
  retwistAfterDays: p.retwistAfterDays,
  highlightIcons: [],
  dataStatus: "DEMO",
});

export const activities: Activity[] = [
  prestation({
    id: "act_micro_locks",
    slug: "micro-locks",
    order: 1,
    formula: formula("micro-locks", 600, 75_000),
    cover: locks.micro,
    gallery: [locks.micro, locks.modele],
    slotTimes: MORNING_ONLY,
    retwistAfterDays: RETWIST_DAYS,
  }),
  prestation({
    id: "act_sisterlocks",
    slug: "sisterlocks",
    order: 2,
    formula: formula("sisterlocks", 600, 100_000),
    cover: locks.sister,
    slotTimes: MORNING_ONLY,
    retwistAfterDays: RETWIST_DAYS,
  }),
  prestation({
    id: "act_dreadlocks",
    slug: "dreadlocks",
    order: 3,
    formula: formula("dreadlocks", 300, 35_000),
    cover: locks.dread,
    retwistAfterDays: RETWIST_DAYS,
  }),
  prestation({
    id: "act_resserrage",
    slug: "resserrage",
    order: 4,
    formula: formula("resserrage", 180, 15_000),
    cover: locks.modele,
    retwistAfterDays: RETWIST_DAYS,
  }),
  prestation({
    id: "act_reparation",
    slug: "reparation",
    order: 5,
    formula: formula("reparation", 90, 10_000),
    cover: locks.dread,
  }),
  prestation({
    id: "act_soins",
    slug: "soins",
    order: 6,
    formula: formula("soins", 90, 12_000),
    cover: locks.portrait,
  }),
  prestation({
    id: "act_conseil",
    slug: "conseil",
    order: 7,
    formula: formula("conseil", 30, 5_000),
    cover: locks.portrait,
  }),
];

export const activitiesBySlug = new Map(activities.map((a) => [a.slug, a]));
export const activitiesById = new Map(activities.map((a) => [a.id, a]));

export function getActivityBySlug(slug: string): Activity | undefined {
  return activitiesBySlug.get(slug);
}

export function getActivityById(id: string): Activity | undefined {
  return activitiesById.get(id);
}

export function publishedActivities(): Activity[] {
  return activities
    .filter((a) => a.status === "PUBLISHED")
    .sort((a, b) => a.order - b.order);
}

/** Formule d'une prestation, par identifiant. */
export function findFormula(
  activity: Activity,
  formulaId: string | null,
): ActivityFormula | null {
  if (!formulaId) return null;
  return activity.formulas.find((f) => f.id === formulaId) ?? null;
}

/**
 * Options additionnelles du tunnel de réservation. Aucune pour l'instant :
 * le déplacement à domicile arrivera avec ses zones et ses frais.
 */
export interface BookingOptionConfig {
  id: string;
  maxQuantity: number;
  price: number | null;
  enabled: boolean;
  status: "REAL" | "DEMO" | "TO_CONFIGURE";
}

export const bookingOptions: BookingOptionConfig[] = [];

export function enabledBookingOptions(): BookingOptionConfig[] {
  return bookingOptions.filter((option) => option.enabled);
}
