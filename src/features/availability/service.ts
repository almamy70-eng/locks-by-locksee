import "server-only";

import { findFormula } from "@/config/activities";
import { findHomeZone } from "@/config/home-visit";
import { findActivityById } from "@/server/repositories/activities.repository";
import { listActiveBookings } from "@/server/repositories/bookings.repository";
import {
  listBlocks,
  listCapacityOverrides,
} from "@/server/repositories/schedule.repository";
import { getSettings } from "@/server/repositories/settings.repository";
import { addDaysISO, isSlotPast, todayISO, weekdayOf } from "@/lib/date";
import { overlappingSeats, overlapsBlock, toMinutes } from "./overlap";
import type { Activity, DayAvailability, TimeSlot } from "@/types";

/**
 * =============================================================================
 * DISPONIBILITÉS
 * =============================================================================
 *
 * Source de vérité unique : cette fonction. Le client ne peut jamais
 * sélectionner un créneau qui n'existe pas ici, car le tunnel de réservation
 * revérifie la disponibilité côté serveur au moment de l'insertion
 * (voir features/booking/service.ts).
 *
 * Un horaire de début est disponible si, cumulativement :
 *   - la prestation est publiée et le jour fait partie de ses jours ouverts,
 *   - le salon est ouvert ce jour-là, et la prestation ENTIÈRE tient entre
 *     l'ouverture et la fermeture (Paramètres → horaires),
 *   - le créneau n'est pas passé,
 *   - aucun blocage ne touche l'intervalle,
 *   - aucun autre rendez-vous ne le chevauche au-delà de la capacité
 *     (nombre de clientes coiffées en même temps) — voir ./overlap.ts.
 */

/** Nombre de jours affichés par défaut dans le calendrier de réservation. */
export const AVAILABILITY_WINDOW_DAYS = 60;

/** Horaires retenus tant que le salon n'a pas saisi les siens. */
const DEFAULT_HOURS = { open: "09:00", close: "19:00" };

export interface AvailabilityRange {
  activityId: string;
  fromDate: string;
  toDate: string;
  days: DayAvailability[];
}

function capacityFor(
  activity: Activity,
  date: string,
  time: string,
  overrides: { date: string; time: string; capacity: number }[],
): number {
  const override = overrides.find((o) => o.date === date && o.time === time);
  return override ? override.capacity : activity.capacityPerSlot;
}

/**
 * @param formulaId formule choisie : c'est sa durée qui doit tenir dans
 *   l'agenda. Sans elle, la plus courte de la prestation (vue d'ensemble admin).
 * @param zoneId zone de déplacement : son trajet est bloqué avant et après.
 */
export async function getAvailabilityRange(
  activityId: string,
  fromDate: string = todayISO(),
  days: number = AVAILABILITY_WINDOW_DAYS,
  formulaId: string | null = null,
  zoneId: string | null = null,
): Promise<AvailabilityRange | null> {
  const activity = await findActivityById(activityId);
  if (!activity || activity.status !== "PUBLISHED") return null;

  const minutes =
    findFormula(activity, formulaId)?.durationMinutes ?? activity.durationMinutes ?? 60;
  const travel = findHomeZone(zoneId)?.travelMinutes ?? 0;
  const toDate = addDaysISO(fromDate, days - 1);
  const [bookings, blocks, overrides, settings] = await Promise.all([
    listActiveBookings(fromDate, toDate),
    listBlocks(fromDate, toDate),
    listCapacityOverrides(activityId, fromDate, toDate),
    getSettings(),
  ]);

  const now = new Date();
  const result: DayAvailability[] = [];

  for (let i = 0; i < days; i += 1) {
    const date = addDaysISO(fromDate, i);
    const weekday = weekdayOf(date);
    const hours = settings.openingHours?.find((h) => h.weekday === weekday);
    const dayBlocked = blocks.some((b) => b.date === date && b.time === null);
    const open = activity.openWeekdays.includes(weekday) && !hours?.closed && !dayBlocked;
    const opening = toMinutes(hours?.open ?? DEFAULT_HOURS.open);
    const closing = toMinutes(hours?.close ?? DEFAULT_HOURS.close);

    const slots: TimeSlot[] = activity.slotTimes.map((time) => {
      const start = toMinutes(time);
      const capacity = capacityFor(activity, date, time, overrides);
      const booked = overlappingSeats(bookings, date, time, minutes, travel);

      let reason: TimeSlot["reason"];
      // À domicile, Locksee part et rentre pendant les heures d'ouverture.
      if (!open || start - travel < opening || start + minutes + travel > closing) reason = "closed";
      else if (isSlotPast(date, time, now)) reason = "past";
      else if (overlapsBlock(blocks, date, time, minutes, travel)) reason = "blocked";
      else if (booked >= capacity) reason = "full";

      return {
        time,
        capacity,
        booked,
        available: reason === undefined,
        reason,
      };
    });

    result.push({
      date,
      open: open && slots.some((s) => s.available),
      slots,
    });
  }

  return { activityId, fromDate, toDate, days: result };
}

/** Disponibilité d'un horaire précis, pour une formule — utilisée avant toute écriture. */
export async function getSlot(
  activityId: string,
  date: string,
  time: string,
  formulaId: string | null,
  zoneId: string | null = null,
): Promise<{ activity: Activity; slot: TimeSlot } | null> {
  const activity = await findActivityById(activityId);
  if (!activity || activity.status !== "PUBLISHED") return null;
  if (!activity.slotTimes.includes(time)) return null;

  const range = await getAvailabilityRange(activityId, date, 1, formulaId, zoneId);
  const slot = range?.days[0]?.slots.find((s) => s.time === time);
  if (!slot) return null;
  return { activity, slot };
}
