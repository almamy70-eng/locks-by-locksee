"use client";

import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/provider";
import { EmptyState } from "@/components/ui/States";
import type { TimeSlot } from "@/types";

/**
 * Grille de créneaux.
 *
 * Un créneau indisponible est un <button disabled> : il n'est ni cliquable, ni
 * atteignable au clavier, et sa raison d'indisponibilité est explicitée en
 * texte — jamais par la seule couleur.
 */

function reasonLabel(
  slot: TimeSlot,
  labels: { full: string; closed: string; past: string; blocked: string },
): string {
  switch (slot.reason) {
    case "full":
      return labels.full;
    case "closed":
      return labels.closed;
    case "past":
      return labels.past;
    case "blocked":
      return labels.blocked;
    default:
      return "";
  }
}

export function TimeSlotGrid({
  slots,
  value,
  onSelect,
  /** Nombre de participants souhaité : masque les créneaux trop justes. */
  requiredSeats = 1,
  className,
}: {
  slots: TimeSlot[];
  value: string | null;
  onSelect: (time: string) => void;
  requiredSeats?: number;
  className?: string;
}) {
  const { dict } = useI18n();
  const labels = dict.availability;

  const usable = slots.filter((slot) => slot.reason !== "closed");
  if (usable.length === 0) {
    return <EmptyState title={labels.noSlots} body={labels.noSlotsBody} />;
  }

  return (
    <ul className={cn("grid grid-cols-2 gap-2 sm:grid-cols-3", className)}>
      {usable.map((slot) => {
        const remaining = Math.max(slot.capacity - slot.booked, 0);
        const enoughSeats = remaining >= requiredSeats;
        const selectable = slot.available && enoughSeats;
        const selected = value === slot.time;

        return (
          <li key={slot.time}>
            <button
              type="button"
              disabled={!selectable}
              onClick={() => onSelect(slot.time)}
              aria-pressed={selected}
              className={cn(
                "flex w-full flex-col items-start gap-0.5 rounded-md border px-3.5 py-3 text-left",
                "min-h-[4.5rem] transition-[background-color,border-color,transform,box-shadow] duration-200",
                selected &&
                  "border-action-500 bg-action-50 shadow-[0_8px_20px_-12px_rgba(138, 100, 22,0.8)]",
                !selected &&
                  selectable &&
                  "border-line-strong bg-surface hover:-translate-y-0.5 hover:border-clay-400 hover:shadow-[0_8px_20px_-14px_rgba(26, 20, 16,0.5)]",
                !selectable && "cursor-not-allowed border-line bg-surface-muted/60",
              )}
            >
              <span
                className={cn(
                  "text-[1.0625rem] font-semibold tabular-nums",
                  selectable ? "text-deep-800" : "text-ink-muted/60 line-through",
                )}
              >
                {slot.time}
              </span>

              {selectable ? (
                /* Une cliente à la fois : « 1 place restante » sur chaque
                   horaire n'apprendrait rien. Le compteur ne sert qu'au-delà. */
                slot.capacity > 1 ? (
                  <span
                    className={cn(
                      "text-caption",
                      remaining <= 2 ? "font-medium text-action-600" : "text-ink-muted",
                    )}
                  >
                    {remaining === 1
                      ? labels.onePlaceLeft
                      : `${remaining} ${labels.placesLeft}`}
                  </span>
                ) : null
              ) : (
                <span className="text-caption text-ink-muted">
                  {enoughSeats ? reasonLabel(slot, labels) : labels.full}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Pastille de disponibilité utilisée hors du tunnel (page activité, admin).
 * Le texte accompagne toujours la couleur.
 */
export function AvailabilityIndicator({
  state,
  label,
  className,
}: {
  state: "available" | "limited" | "full" | "closed";
  label: string;
  className?: string;
}) {
  const tones = {
    available: "bg-status-confirmed-bg text-status-confirmed",
    limited: "bg-status-pending-bg text-status-pending",
    full: "bg-status-cancelled-bg text-status-cancelled",
    closed: "bg-surface-muted text-ink-muted",
  } as const;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-semibold",
        tones[state],
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full bg-current",
          state === "available" && "motion-safe:animate-pulse",
        )}
      />
      {label}
    </span>
  );
}
