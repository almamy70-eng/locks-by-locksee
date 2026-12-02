"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/provider";
import { routes } from "@/config/routes";
import { ButtonLink } from "@/components/ui/Button";
import { PriceTag } from "@/features/activities/components/PriceTag";
import type { ActivityPricing } from "@/types";

/**
 * Barre de réservation persistante (mobile).
 *
 * Elle n'apparaît qu'après le hero, pour ne pas concurrencer le CTA principal
 * au premier écran, et se masque au niveau du bloc de réservation lui-même —
 * une barre qui recouvre le bouton qu'elle promeut serait contre-productive.
 *
 * `pb-[env(safe-area-inset-bottom)]` évite le chevauchement avec la barre
 * système des iPhone.
 */
export function StickyBookingBar({
  activitySlug,
  pricing,
  title,
  /** Identifiant de la section à partir de laquelle la barre disparaît. */
  hideNearId = "reservation",
}: {
  activitySlug: string;
  pricing: ActivityPricing;
  title: string;
  hideNearId?: string;
}) {
  const { dict, locale, href } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const pastHero = window.scrollY > window.innerHeight * 0.55;

      const anchor = document.getElementById(hideNearId);
      const anchorVisible = anchor
        ? anchor.getBoundingClientRect().top < window.innerHeight * 0.9
        : false;

      setVisible(pastHero && !anchorVisible);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [hideNearId]);

  return (
    <div
      aria-hidden={!visible}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 lg:hidden",
        "border-t border-line bg-shell/95 backdrop-blur-xl",
        "pb-[env(safe-area-inset-bottom)]",
        "transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        visible ? "translate-y-0" : "translate-y-full",
      )}
    >
      <div className="container-page flex items-center justify-between gap-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-caption font-semibold text-deep-800">{title}</p>
          <PriceTag pricing={pricing} locale={locale} dict={dict} size="sm" />
        </div>
        <ButtonLink
          href={href(routes.bookingForActivity(activitySlug))}
          variant="action"
          size="sm"
          className="shrink-0"
          tabIndex={visible ? 0 : -1}
        >
          {dict.common.book}
        </ButtonLink>
      </div>
    </div>
  );
}
