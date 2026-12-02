import type { Booking } from "@/types";

/**
 * =============================================================================
 * RAPPELS — qui doit recevoir quoi, maintenant ?
 * =============================================================================
 *
 * Fonctions pures, sans accès à la base : la tâche planifiée fournit les
 * réservations et l'heure, ce module décide. C'est ce qui permet de les tester
 * sans serveur (select.test.mjs, `npm test`).
 *
 * Deux messages, deux logiques :
 *   - le rappel de la veille est un message de service, lié au rendez-vous que
 *     la cliente a pris : il part pour toute réservation confirmée ;
 *   - la relance de resserrage sollicite une NOUVELLE réservation : elle ne
 *     part qu'avec l'accord donné en réservant (`customer.reminderOptIn`).
 *
 * Le Sénégal est à UTC+0 toute l'année : l'heure UTC est l'heure de Dakar.
 * =============================================================================
 */

/** Pas avant 9 h la veille : un rappel reçu à minuit agace plus qu'il n'aide. */
export const DAY_BEFORE_FROM_HOUR = 9;

/**
 * Au-delà de ce retard sur l'échéance, plus de relance. Sans cette borne, la
 * première exécution en production écrirait d'un coup à toutes les clientes
 * perdues de vue depuis des mois.
 */
export const RETWIST_MAX_LATE_DAYS = 30;

const DAY_MS = 86_400_000;
const isoDay = (date: Date) => date.toISOString().slice(0, 10);
/** Même cliente quel que soit le format saisi : +221 77 123 45 67 = 771234567. */
const phoneKey = (phone: string) => phone.replace(/\D/g, "").slice(-9);

/** Rappel de la veille : réservations confirmées de demain, jamais deux fois. */
export function dueDayBefore(bookings: Booking[], now: Date): Booking[] {
  if (now.getUTCHours() < DAY_BEFORE_FROM_HOUR) return [];
  const tomorrow = isoDay(new Date(now.getTime() + DAY_MS));
  return bookings.filter(
    (b) =>
      b.status === "CONFIRMED" &&
      b.date === tomorrow &&
      !b.reminderSentAt &&
      Boolean(b.customer.email),
  );
}

export interface RetwistDue {
  /** Dernière prestation terminée de la cliente. */
  booking: Booking;
  /** Jours écoulés depuis cette prestation. */
  ageDays: number;
  /** Délai de resserrage de la prestation (Activity.retwistAfterDays). */
  afterDays: number;
}

/**
 * Clientes dont le resserrage est dû et qui n'ont pas de rendez-vous à venir,
 * les plus en retard d'abord — quel que soit leur accord pour l'e-mail.
 * C'est la liste de l'écran « Relances » de l'administration.
 *
 * Pour chaque cliente, seule sa DERNIÈRE prestation terminée compte : une
 * cliente revenue la semaine dernière ne doit pas être relancée pour une pose
 * d'il y a deux mois.
 *
 * @param retwistDays délai de resserrage par activité (Activity.retwistAfterDays)
 */
export function retwistDue(
  bookings: Booking[],
  retwistDays: ReadonlyMap<string, number>,
  now: Date,
): RetwistDue[] {
  const today = isoDay(now);
  const latest = new Map<string, Booking>();
  const upcoming = new Set<string>();

  for (const b of bookings) {
    const key = phoneKey(b.customer.phone);
    if ((b.status === "PENDING" || b.status === "CONFIRMED") && b.date >= today) {
      upcoming.add(key);
    }
    if (b.status !== "COMPLETED" || !retwistDays.has(b.activityId)) continue;
    const previous = latest.get(key);
    if (!previous || b.date > previous.date) latest.set(key, b);
  }

  return [...latest.entries()]
    .filter(([key]) => !upcoming.has(key))
    .map(([, booking]) => ({
      booking,
      ageDays: Math.round((Date.parse(today) - Date.parse(booking.date)) / DAY_MS),
      afterDays: retwistDays.get(booking.activityId) ?? Infinity,
    }))
    .filter((entry) => entry.ageDays >= entry.afterDays)
    .sort((a, b) => b.ageDays - a.ageDays);
}

/**
 * Relance de resserrage PAR E-MAIL : parmi les clientes dues, celles qui l'ont
 * accepté en réservant, une seule fois par prestation, et pas au-delà de
 * RETWIST_MAX_LATE_DAYS de retard.
 */
export function dueRetwist(
  bookings: Booking[],
  retwistDays: ReadonlyMap<string, number>,
  now: Date,
): Booking[] {
  return retwistDue(bookings, retwistDays, now)
    .filter(
      ({ booking: b, ageDays, afterDays }) =>
        b.customer.reminderOptIn === true &&
        Boolean(b.customer.email) &&
        !b.retwistReminderAt &&
        ageDays <= afterDays + RETWIST_MAX_LATE_DAYS,
    )
    .map(({ booking }) => booking);
}
