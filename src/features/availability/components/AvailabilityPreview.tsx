"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { routes } from "@/config/routes";
import { formatDateLong } from "@/lib/date";
import { Card } from "@/components/ui/Card";
import { SlotsSkeleton } from "@/components/ui/States";
import { ErrorState } from "@/components/ui/States";
import { EmptyState } from "@/components/ui/States";
import { Button } from "@/components/ui/Button";
import { track } from "@/lib/analytics";
import type { AvailabilityRange } from "@/features/availability/service";

/**
 * Aperçu des prochaines disponibilités sur la page d'une activité.
 *
 * Objectif de conversion : montrer immédiatement que des départs existent, et
 * permettre d'entrer dans le tunnel avec la date et l'heure déjà choisies.
 *
 * Les quatre états sont traités explicitement : chargement, erreur (avec
 * reprise), aucun départ, et données disponibles.
 */
export function AvailabilityPreview({
  activityId,
  activitySlug,
}: {
  activityId: string;
  activitySlug: string;
}) {
  const { dict, locale, href } = useI18n();
  const [state, setState] = useState<
    | { status: "loading" }
    | { status: "error" }
    | { status: "ready"; range: AvailabilityRange }
  >({ status: "loading" });

  /** Requête seule : ne touche à l'état qu'après résolution. */
  const fetchRange = async () => {
    try {
      const response = await fetch(
        `/api/availability?activityId=${encodeURIComponent(activityId)}&days=21`,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error(String(response.status));
      const range = (await response.json()) as AvailabilityRange;
      setState({ status: "ready", range });
    } catch {
      setState({ status: "error" });
    }
  };

  /** Reprise manuelle : ici, repasser par « chargement » est attendu. */
  const retry = () => {
    setState({ status: "loading" });
    void fetchRange();
  };

  useEffect(() => {
    // L'état initial est déjà « loading » : l'effet se contente de lancer la
    // requête, sans écriture d'état synchrone.
    let cancelled = false;

    void (async () => {
      if (cancelled) return;
      await fetchRange();
    })();

    return () => {
      cancelled = true;
    };
    // Rechargé uniquement si l'activité change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityId]);

  if (state.status === "loading") {
    return (
      <Card className="p-5 md:p-6">
        <div className="mb-4 h-5 w-40 rounded-sm bg-sand-200/70" />
        <SlotsSkeleton count={6} />
      </Card>
    );
  }

  if (state.status === "error") {
    return (
      <ErrorState
        title={dict.availability.loadError}
        body={dict.states.networkBody}
        action={
          <Button variant="outline" onClick={retry}>
            {dict.common.retry}
          </Button>
        }
      />
    );
  }

  const openDays = state.range.days.filter((day) => day.open).slice(0, 3);

  if (openDays.length === 0) {
    return (
      <EmptyState
        title={dict.availability.noSlots}
        body={dict.availability.noSlotsBody}
        action={
          <Link
            href={href(routes.bookingForActivity(activitySlug))}
            className="inline-flex h-12 items-center rounded-full bg-deep-800 px-6 text-button font-semibold text-shell"
          >
            {dict.availability.selectDate}
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      {openDays.map((day) => (
        <Card key={day.date} className="p-5">
          <p className="text-h3 text-[1rem] first-letter:uppercase">
            {formatDateLong(day.date, locale)}
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {day.slots
              .filter((slot) => slot.available)
              .slice(0, 6)
              .map((slot) => (
                <li key={slot.time}>
                  <Link
                    href={`${href(routes.booking)}?activite=${activitySlug}&date=${day.date}&heure=${slot.time}`}
                    onClick={() =>
                      track({
                        name: "begin_booking",
                        activity: activitySlug,
                        source: "availability_preview",
                      })
                    }
                    className="inline-flex h-11 items-center rounded-full border border-line-strong bg-surface px-4 text-body font-semibold tabular-nums transition-[border-color,background-color,transform] hover:-translate-y-0.5 hover:border-action-500 hover:bg-action-50"
                  >
                    {slot.time}
                  </Link>
                </li>
              ))}
          </ul>
        </Card>
      ))}

      <Link
        href={href(routes.bookingForActivity(activitySlug))}
        className="inline-flex items-center gap-2 text-body font-semibold text-action-600 underline-offset-4 hover:underline"
      >
        {dict.availability.selectDate}
        <span aria-hidden>→</span>
      </Link>
    </div>
  );
}
