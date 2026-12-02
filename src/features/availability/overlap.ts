import type { Booking, SlotBlock } from "@/types";

/**
 * =============================================================================
 * AGENDA — une prestation occupe un intervalle de temps
 * =============================================================================
 *
 * Un salon ne vend pas des places sur un départ : une pose de micro locks
 * occupe la journée, un resserrage trois heures. Un créneau n'est libre que si
 * TOUTE la prestation tient sans chevaucher un autre rendez-vous, quelle que
 * soit sa prestation.
 *
 * La « capacité » d'une activité devient le nombre de clientes coiffées en
 * même temps (1 tant que Locksee travaille seule).
 *
 * Déplacement à domicile : le trajet aller et retour (`travel`) s'ajoute de
 * part et d'autre de la prestation. Locksee part avant l'heure du rendez-vous
 * et rentre après : ce temps est aussi bloqué.
 *
 * Fonctions pures, testées par overlap.test.mjs (`npm test`).
 * =============================================================================
 */

/** Pas de la grille horaire, et durée couverte par le blocage d'un créneau précis. */
export const SLOT_STEP_MINUTES = 30;

/** Réservations antérieures au champ `durationMinutes` : une heure par défaut. */
export const DEFAULT_BOOKING_MINUTES = 60;

export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function bookingMinutes(booking: Pick<Booking, "durationMinutes">): number {
  return booking.durationMinutes ?? DEFAULT_BOOKING_MINUTES;
}

/** Trajet (un sens) d'un rendez-vous à domicile, 0 au salon. */
export function travelMinutes(booking: Pick<Booking, "homeVisit">): number {
  return booking.homeVisit?.travelMinutes ?? 0;
}

/** Intervalle [from, to[ bloqué dans l'agenda, trajets compris. */
export function span(start: string, minutes: number, travel = 0): [number, number] {
  const from = toMinutes(start) - travel;
  return [from, toMinutes(start) + minutes + travel];
}

/** Clientes déjà installées sur [start, start + minutes[ ce jour-là, toutes prestations confondues. */
export function overlappingSeats(
  bookings: Booking[],
  date: string,
  start: string,
  minutes: number,
  travel = 0,
): number {
  const [from, to] = span(start, minutes, travel);
  return bookings
    .filter((b) => {
      if (b.date !== date || b.status === "CANCELLED") return false;
      const [bFrom, bTo] = span(b.time, bookingMinutes(b), travelMinutes(b));
      return bFrom < to && bTo > from;
    })
    .reduce((sum, b) => sum + b.participants, 0);
}

/** Vrai si un blocage (journée entière, ou créneau précis) touche l'intervalle. */
export function overlapsBlock(
  blocks: Pick<SlotBlock, "date" | "time">[],
  date: string,
  start: string,
  minutes: number,
  travel = 0,
): boolean {
  const [from, to] = span(start, minutes, travel);
  return blocks.some(
    (k) =>
      k.date === date &&
      (k.time === null ||
        (toMinutes(k.time) < to && toMinutes(k.time) + SLOT_STEP_MINUTES > from)),
  );
}
