"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/provider";
import { monthMatrix, parseISODate, todayISO } from "@/lib/date";
import type { DayAvailability } from "@/types";

/**
 * Calendrier de sélection de date.
 *
 * Règle fondamentale : une date n'est activable que si le serveur a renvoyé au
 * moins un créneau disponible pour elle. L'utilisateur ne peut donc jamais
 * sélectionner une disponibilité qui n'existe pas.
 *
 * Accessibilité : grille de boutons réels, libellé complet lu par les
 * lecteurs d'écran (« lundi 14 avril 2026, disponible / complet »), et
 * navigation clavier native.
 */
export function DatePicker({
  days,
  value,
  onSelect,
  className,
}: {
  days: DayAvailability[];
  value: string | null;
  onSelect: (date: string) => void;
  className?: string;
}) {
  const { dict, locale } = useI18n();
  const availability = useMemo(
    () => new Map(days.map((day) => [day.date, day])),
    [days],
  );

  const firstDate = days[0]?.date ?? todayISO();
  const initial = parseISODate(value ?? firstDate);
  const [cursor, setCursor] = useState({
    year: initial.getUTCFullYear(),
    month: initial.getUTCMonth(),
  });

  const weeks = useMemo(
    () => monthMatrix(cursor.year, cursor.month),
    [cursor.year, cursor.month],
  );

  const lastDate = days[days.length - 1]?.date ?? firstDate;
  const canGoBack = `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}` >
    firstDate.slice(0, 7);
  const canGoForward = `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}` <
    lastDate.slice(0, 7);

  const shift = (delta: number) => {
    setCursor((current) => {
      const next = new Date(Date.UTC(current.year, current.month + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  };

  const longDate = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <div className={cn("rounded-lg border border-line bg-surface p-4 md:p-5", className)}>
      <div className="mb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => shift(-1)}
          disabled={!canGoBack}
          aria-label={dict.availability.previousMonth}
          className="grid size-11 place-items-center rounded-full transition-colors hover:bg-deep-800/[0.06] disabled:opacity-30"
        >
          <svg aria-hidden viewBox="0 0 20 20" className="size-5">
            <path
              d="M12.5 4L6.5 10l6 6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <p aria-live="polite" className="text-h3 text-[1.0625rem]">
          {dict.availability.months[cursor.month]} {cursor.year}
        </p>

        <button
          type="button"
          onClick={() => shift(1)}
          disabled={!canGoForward}
          aria-label={dict.availability.nextMonth}
          className="grid size-11 place-items-center rounded-full transition-colors hover:bg-deep-800/[0.06] disabled:opacity-30"
        >
          <svg aria-hidden viewBox="0 0 20 20" className="size-5">
            <path
              d="M7.5 4l6 6-6 6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1" role="row">
        {dict.availability.weekdays.map((day) => (
          <div
            key={day}
            className="pb-1 text-center text-[0.6875rem] font-semibold tracking-wide text-ink-muted uppercase"
          >
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {weeks.flat().map((date, index) => {
          if (!date) return <div key={`empty-${index}`} aria-hidden />;

          const day = availability.get(date);
          const selectable = Boolean(day?.open);
          const selected = value === date;
          const dayNumber = parseISODate(date).getUTCDate();

          return (
            <button
              key={date}
              type="button"
              disabled={!selectable}
              onClick={() => onSelect(date)}
              aria-pressed={selected}
              aria-label={`${longDate.format(parseISODate(date))} — ${
                selectable ? dict.availability.available : dict.availability.full
              }`}
              className={cn(
                "relative grid h-11 place-items-center rounded-md text-body font-medium",
                "transition-[background-color,color,transform] duration-150",
                selected && "bg-action-500 text-white shadow-[0_6px_16px_-8px_rgba(138, 100, 22,0.9)]",
                !selected && selectable && "text-deep-800 hover:bg-clay-100",
                !selectable && "cursor-not-allowed text-ink-muted/40 line-through",
              )}
            >
              {dayNumber}
              {selectable && !selected ? (
                <span
                  aria-hidden
                  className="absolute bottom-1.5 size-1 rounded-full bg-action-500"
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
