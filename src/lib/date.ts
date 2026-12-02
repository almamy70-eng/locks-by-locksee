import type { Locale } from "@/types";

/**
 * Toutes les dates de réservation sont manipulées en heure locale de Dakar.
 * Le Sénégal est à UTC+0 toute l'année (pas d'heure d'été) : on peut donc
 * raisonner en UTC sans risque de décalage, ce qui évite toute dépendance
 * à une bibliothèque de fuseaux horaires.
 *
 * Format pivot : "YYYY-MM-DD" pour les dates, "HH:mm" pour les heures.
 */

const DAY_MS = 86_400_000;

export function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseISODate(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

export function isISODate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parseISODate(value).getTime());
}

export function isTimeString(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** Date du jour à Dakar, au format ISO. */
export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

export function addDaysISO(iso: string, days: number): string {
  return toISODate(new Date(parseISODate(iso).getTime() + days * DAY_MS));
}

export function diffInDays(fromISO: string, toISOValue: string): number {
  return Math.round(
    (parseISODate(toISOValue).getTime() - parseISODate(fromISO).getTime()) / DAY_MS,
  );
}

/** 0 = dimanche … 6 = samedi. */
export function weekdayOf(iso: string): number {
  return parseISODate(iso).getUTCDay();
}

/** Vrai si le créneau (date + heure) est déjà passé. */
export function isSlotPast(iso: string, time: string, now: Date = new Date()): boolean {
  const [h, m] = time.split(":").map(Number);
  const slot = new Date(`${iso}T00:00:00.000Z`);
  slot.setUTCHours(h, m, 0, 0);
  return slot.getTime() <= now.getTime();
}

export function isPastDate(iso: string, now: Date = new Date()): boolean {
  return iso < todayISO(now);
}

/**
 * Matrice du mois pour le calendrier : semaines de 7 cases, la première
 * commençant un dimanche. Les cases hors du mois valent null.
 */
export function monthMatrix(year: number, month: number): (string | null)[][] {
  const first = new Date(Date.UTC(year, month, 1));
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const leading = first.getUTCDay();

  const cells: (string | null)[] = Array<string | null>(leading).fill(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(toISODate(new Date(Date.UTC(year, month, day))));
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

const localeTag: Record<Locale, string> = { fr: "fr-FR", en: "en-GB" };

export function formatDateLong(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(localeTag[locale], {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(parseISODate(iso));
}

export function formatDateShort(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(localeTag[locale], {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(parseISODate(iso));
}

export function formatDayNumber(iso: string): string {
  return String(parseISODate(iso).getUTCDate());
}

/** Au-delà, une prestation occupe la journée du salon (9 h – 19 h). */
const FULL_DAY_MINUTES = 600;

/** Durée en minutes vers un libellé court : 90 -> "1 h 30", 600 -> "La journée". */
export function formatDuration(
  minutes: number | null,
  labels: { minutes: string; hours: string; fullDay?: string },
): string | null {
  if (minutes === null || minutes <= 0) return null;
  // shortcut: libellé français par défaut, le site n'est servi qu'en français.
  if (minutes >= FULL_DAY_MINUTES) return labels.fullDay ?? "La journée";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} ${labels.minutes}`;
  if (m === 0) return `${h} ${labels.hours}`;
  return `${h} ${labels.hours} ${m}`;
}
