"use client";

import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { formatDateLong, formatDuration } from "@/lib/date";
import { formatPrice } from "@/lib/format";
import { Card } from "@/components/ui/Card";
import type { ActivityView } from "@/features/activities/view";
import type { ActivityFormula } from "@/types";
import type { HomeZone } from "@/config/home-visit";

/**
 * Récapitulatif permanent.
 *
 * Il reste visible pendant tout le tunnel (colonne latérale sur desktop,
 * bandeau repliable sur mobile) : à aucun moment l'utilisateur ne doit se
 * demander ce qu'il est en train de réserver ni combien cela coûte.
 */
export function BookingSummary({
  view,
  formula,
  date,
  time,
  participants,
  total,
  deposit = null,
  zone = null,
  className,
  compact = false,
}: {
  /** Acompte demandé en ligne (Wave, Orange Money) ; null au salon. */
  deposit?: number | null;
  /** Zone de déplacement ; null au salon. Ses frais sont déjà dans `total`. */
  zone?: HomeZone | null;
  view: ActivityView | null;
  /** Formule choisie : porte la duree et le prix reellement vendus. */
  formula?: ActivityFormula | null;
  date: string | null;
  time: string | null;
  participants: number;
  total: number | null;
  className?: string;
  compact?: boolean;
}) {
  const { dict, locale } = useI18n();
  const price = formatPrice(total, locale);

  /** Duree vendue, suivie de la precision eventuelle (« a cheval »). */
  const formulaLabel = formula
    ? [
        formatDuration(formula.durationMinutes, {
          minutes: dict.common.minutes,
          hours: dict.common.hours,
        }),
        formula.label,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  if (compact) {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-4 rounded-md border border-line bg-surface px-4 py-3",
          className,
        )}
      >
        <div className="min-w-0">
          <p className="truncate text-caption font-semibold text-deep-800">
            {view?.content.title ?? dict.booking.steps.activity}
          </p>
          <p className="truncate text-caption text-ink-muted">
            {date ? formatDateLong(date, locale) : dict.booking.steps.date}
            {time ? ` · ${time}` : ""}
          </p>
        </div>
        <p className="shrink-0 text-body font-semibold tabular-nums">
          {price ?? dict.common.priceToConfirm}
        </p>
      </div>
    );
  }

  return (
    <Card className={cn("p-5", className)}>
      <h2 className="text-h3">{dict.booking.summary.title}</h2>

      <dl className="mt-5 space-y-3.5">
        <Row
          label={dict.booking.summary.activity}
          value={view?.content.title ?? "—"}
        />
        <Row
          label={dict.booking.summary.date}
          value={date ? formatDateLong(date, locale) : "—"}
          className="first-letter:uppercase"
        />
        <Row label={dict.booking.summary.time} value={time ?? "—"} />
        {/* Une réservation = une cliente : la ligne n'apprend rien à 1. */}
        {participants > 1 ? (
          <Row
            label={dict.booking.summary.participants}
            value={String(participants)}
          />
        ) : null}
        {formulaLabel ? (
          <Row label={dict.booking.summary.formula} value={formulaLabel} />
        ) : null}
        <Row
          label={dict.booking.summary.place}
          value={zone ? `${dict.booking.place.home} · ${zone.label}` : dict.booking.place.salon}
        />
        {zone ? (
          <Row
            label={dict.booking.summary.travelFee}
            value={formatPrice(zone.fee, locale) ?? ""}
          />
        ) : null}
      </dl>

      <div className="mt-5 border-t border-line pt-5">
        <div className="flex items-baseline justify-between gap-4">
          <p className="text-body font-semibold">{dict.booking.summary.total}</p>
          <p className="text-h3 tabular-nums">
            {price ?? dict.common.priceToConfirm}
          </p>
        </div>
        {!price ? (
          <p className="mt-2 text-caption text-ink-muted">
            {dict.booking.summary.totalPending}
          </p>
        ) : null}
        {deposit && total !== null ? (
          <dl className="mt-3 space-y-1.5">
            <Row label={dict.booking.summary.depositDue} value={formatPrice(deposit, locale) ?? ""} />
            <Row
              label={dict.booking.summary.remaining}
              value={formatPrice(total - deposit, locale) ?? ""}
            />
          </dl>
        ) : null}
      </div>
    </Card>
  );
}

function Row({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-caption text-ink-muted">{label}</dt>
      <dd
        className={cn(
          "max-w-[62%] text-right text-body font-medium text-deep-800",
          className,
        )}
      >
        {value}
      </dd>
    </div>
  );
}
