"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import type { MediaAsset } from "@/types";

const INTERVAL_MS = 6000;

/**
 * Photos du client en défilé, en fond du hero.
 *
 * - fondu enchaîné, une photo toutes les 6 secondes ;
 * - seule la première est prioritaire : les suivantes se chargent ensuite,
 *   sans retarder l'affichage de la page ;
 * - le défilé s'arrête si l'onglet est masqué, et ne démarre pas du tout pour
 *   les visiteurs qui ont demandé à réduire les animations ;
 * - les points permettent de choisir une photo, et suspendent le défilé
 *   automatique dès qu'on s'en sert.
 */
export function HeroSlideshow({
  slides,
  label,
}: {
  slides: MediaAsset[];
  label: string;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (paused || reducedMotion || slides.length < 2) return;

    const tick = () => {
      if (document.visibilityState === "visible") {
        setIndex((current) => (current + 1) % slides.length);
      }
    };
    const timer = window.setInterval(tick, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, reducedMotion, slides.length]);

  return (
    <>
      <div className="absolute inset-0">
        {slides.map((slide, i) => (
          <Image
            key={slide.id}
            src={slide.src as string}
            alt={i === index ? slide.alt : ""}
            aria-hidden={i !== index}
            fill
            priority={i === 0}
            loading={i === 0 ? undefined : "lazy"}
            sizes="100vw"
            className={cn(
              "object-cover transition-opacity duration-[1400ms] ease-out motion-reduce:transition-none",
              i === index ? "opacity-100" : "opacity-0",
            )}
          />
        ))}
      </div>

      {slides.length > 1 ? (
        <div
          role="group"
          aria-label={label}
          className="absolute right-4 bottom-5 z-10 flex gap-1.5 md:right-8 md:bottom-8"
        >
          {slides.map((slide, i) => (
            <button
              key={slide.id}
              type="button"
              aria-label={`${i + 1} / ${slides.length}`}
              aria-current={i === index}
              onClick={() => {
                setIndex(i);
                setPaused(true);
              }}
              className="grid size-6 place-items-center"
            >
              <span
                className={cn(
                  "block h-1.5 rounded-full transition-all duration-300",
                  i === index ? "w-5 bg-white" : "w-1.5 bg-white/50 hover:bg-white/80",
                )}
              />
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
