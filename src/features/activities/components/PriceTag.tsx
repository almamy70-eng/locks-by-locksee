import { cn } from "@/lib/utils";
import { formatPrice } from "@/lib/format";
import type { Dictionary } from "@/i18n/types";
import type { ActivityPricing, Locale } from "@/types";

/**
 * Affichage d'un tarif.
 *
 * Aucun prix n'est inventé : tant que le client n'a pas communiqué ses tarifs,
 * ce composant affiche « Tarif communiqué à la confirmation » — une formulation
 * honnête, qui ne bloque pas la réservation.
 */
export function PriceTag({
  pricing,
  locale,
  dict,
  size = "md",
  className,
}: {
  pricing: ActivityPricing;
  locale: Locale;
  dict: Dictionary;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const price = formatPrice(pricing.amount, locale);

  const unitLabel = {
    per_person: dict.common.perPerson,
    per_group: dict.common.perGroup,
    per_vehicle: dict.common.perVehicle,
    per_boat: dict.common.perBoat,
  }[pricing.unit];

  if (!price) {
    return (
      <p
        className={cn(
          "font-medium text-ink-muted",
          size === "lg" ? "text-body" : "text-caption",
          className,
        )}
      >
        {dict.common.priceOnRequest}
      </p>
    );
  }

  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-1.5", className)}>
      <span className="whitespace-nowrap text-caption text-ink-muted">
        {dict.common.from}
      </span>
      <span
        className={cn(
          "font-display font-semibold tabular-nums text-deep-800",
          size === "lg" ? "text-h2" : size === "md" ? "text-[1.25rem]" : "text-body",
        )}
      >
        {price}
      </span>
      <span className="whitespace-nowrap text-caption text-ink-muted">
        {unitLabel}
      </span>
    </p>
  );
}
