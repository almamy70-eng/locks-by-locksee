import Link from "next/link";
import { cn } from "@/lib/utils";
import { routes } from "@/config/routes";
import { formatDuration } from "@/lib/date";
import { localizedPath } from "@/i18n/config";
import { SmartImage, MediaPendingFlag } from "@/components/ui/SmartImage";
import { Card } from "@/components/ui/Card";
import { Eyebrow, DataFlag } from "@/components/ui/Badge";
import { PriceTag } from "./PriceTag";
import type { Dictionary } from "@/i18n/types";
import type { Locale } from "@/types";
import type { ActivityView } from "@/features/activities/view";

/**
 * Carte d'activité — l'unité de conversion principale du site.
 *
 * Toute la carte est cliquable (zone tactile maximale sur mobile) grâce à un
 * lien étendu ; le titre reste le libellé accessible du lien, et aucun autre
 * élément interactif n'est imbriqué à l'intérieur.
 */
export function ActivityCard({
  view,
  dict,
  locale,
  priority = false,
  className,
}: {
  view: ActivityView;
  dict: Dictionary;
  locale: Locale;
  priority?: boolean;
  className?: string;
}) {
  const { activity, content } = view;
  const duration = formatDuration(activity.durationMinutes, {
    minutes: dict.common.minutes,
    hours: dict.common.hours,
  });

  return (
    <Card
      as="article"
      interactive
      className={cn("group relative flex flex-col overflow-hidden", className)}
    >
      <div className="relative">
        <SmartImage
          media={activity.cover}
          alt={`${content.title} — ${content.tagline}`}
          ratio="4/3"
          hoverZoom
          priority={priority}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        />
        <MediaPendingFlag media={activity.cover} />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
          {duration ? (
            <span className="rounded-full border border-white/25 bg-deep-900/55 px-3 py-1 text-caption font-medium text-white backdrop-blur-md">
              {duration}
            </span>
          ) : (
            <span />
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <Eyebrow>{content.title}</Eyebrow>

        <h3 className="mt-2 text-h3">
          <Link
            href={localizedPath(routes.activity(activity.slug), locale)}
            className="after:absolute after:inset-0 after:content-['']"
          >
            {content.tagline}
          </Link>
        </h3>

        <p className="mt-2 line-clamp-2 text-body text-ink-muted">
          {content.shortDescription}
        </p>

        <div className="mt-5 flex items-end justify-between gap-3 pt-4 border-t border-line">
          <PriceTag pricing={activity.pricing} locale={locale} dict={dict} />
          <span
            aria-hidden
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-full bg-deep-800/[0.06] text-deep-700",
              "transition-[background-color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
              "group-hover:translate-x-0.5 group-hover:bg-action-500 group-hover:text-white",
            )}
          >
            <svg viewBox="0 0 20 20" className="size-4">
              <path
                d="M4 10h11M10.5 5l5 5-5 5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </div>

        {activity.dataStatus !== "REAL" ? (
          <div className="mt-3">
            <DataFlag status="DEMO" label="durée, capacité, créneaux" />
          </div>
        ) : null}
      </div>
    </Card>
  );
}
