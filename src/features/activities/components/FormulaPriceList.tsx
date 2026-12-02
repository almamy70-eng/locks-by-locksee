import { cn } from "@/lib/utils";
import { formatPrice } from "@/lib/format";
import { formatDuration } from "@/lib/date";
import type { Dictionary } from "@/i18n/types";
import type { ActivityFormula, Locale } from "@/types";

/** Libellé de l'unité d'un tarif : « par personne », « par véhicule »… */
export function unitLabel(unit: ActivityFormula["unit"], dict: Dictionary): string {
  return {
    per_person: dict.common.perPerson,
    per_group: dict.common.perGroup,
    per_vehicle: dict.common.perVehicle,
    per_boat: dict.common.perBoat,
  }[unit];
}

/**
 * Grille complète des formules d'une activité, avec leur prix.
 *
 * Le « à partir de » seul ne suffit pas : le client veut que chaque durée et
 * chaque parcours (petit tour, grand tour…) soient visibles avec leur tarif
 * avant même d'ouvrir le tunnel de réservation.
 *
 * L'unité est affichée sur chaque ligne : une même activité peut mêler un prix
 * par personne et un prix par véhicule, et l'écart entre les deux est
 * exactement ce que le visiteur doit comprendre avant de réserver.
 */
export function FormulaPriceList({
  formulas,
  locale,
  dict,
  className,
}: {
  formulas: ActivityFormula[];
  locale: Locale;
  dict: Dictionary;
  className?: string;
}) {
  if (formulas.length === 0) return null;

  const sorted = [...formulas].sort(
    (a, b) => a.price - b.price || a.durationMinutes - b.durationMinutes,
  );

  return (
    <div className={className}>
      <p className="text-label text-clay-600 uppercase">{dict.activity.pricesTitle}</p>
      <ul className="mt-3 divide-y divide-line">
        {sorted.map((formula) => {
          const duration = formatDuration(formula.durationMinutes, {
            minutes: dict.common.minutes,
            hours: dict.common.hours,
          });
          // Un parcours nommé (« petit tour ») parle mieux que sa durée
          // estimée : il passe en premier, la durée en précision.
          const title = formula.label
            ? formula.label.charAt(0).toUpperCase() + formula.label.slice(1)
            : duration;
          // Une durée encore estimée (statut DEMO) n'est pas publiée.
          const detail =
            formula.label && formula.status !== "DEMO" ? duration : null;

          return (
            <li
              key={formula.id}
              className="flex items-baseline justify-between gap-4 py-2.5"
            >
              <span className="min-w-0">
                <span className="block text-body font-semibold text-deep-800">
                  {title}
                </span>
                {detail ? (
                  <span className="block text-caption text-ink-muted">{detail}</span>
                ) : null}
              </span>
              <span className="shrink-0 text-right">
                <span
                  className={cn(
                    "block font-display text-body font-semibold tabular-nums text-deep-800",
                  )}
                >
                  {formatPrice(formula.price, locale)}
                </span>
                <span className="block text-caption text-ink-muted">
                  {unitLabel(formula.unit, dict)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
