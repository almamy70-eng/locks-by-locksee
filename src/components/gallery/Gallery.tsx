"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/provider";
import { SmartImage } from "@/components/ui/SmartImage";
import { IconButton } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { useEscapeKey, useFocusTrap, useLockBodyScroll } from "@/hooks/useOverlay";
import type { MediaAsset } from "@/types";

/**
 * Galerie immersive.
 *
 * Mise en page en colonnes CSS (effet masonry) : aucun calcul JavaScript de
 * positionnement, donc aucun décalage de mise en page au chargement.
 * Chaque vignette est un bouton ouvrant la visionneuse plein écran.
 */
export function Gallery({
  items,
  className,
  columns = 3,
}: {
  items: MediaAsset[];
  className?: string;
  columns?: 2 | 3 | 4;
}) {
  const { dict } = useI18n();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  if (items.length === 0) {
    return (
      <EmptyState title={dict.galleryPage.empty} body={dict.galleryPage.emptyBody} />
    );
  }

  const columnClass = {
    2: "columns-1 sm:columns-2",
    3: "columns-1 sm:columns-2 lg:columns-3",
    4: "columns-2 sm:columns-3 lg:columns-4",
  }[columns];

  return (
    <>
      <div className={cn(columnClass, "gap-4 [column-fill:_balance]", className)}>
        {items.map((media, index) => (
          <button
            key={media.id}
            type="button"
            onClick={() => setOpenIndex(index)}
            aria-label={`${dict.galleryPage.openImage} — ${media.alt}`}
            className={cn(
              "group mb-4 block w-full break-inside-avoid overflow-hidden rounded-md",
              "transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
              "hover:-translate-y-1 hover:shadow-[0_18px_44px_-18px_rgba(26, 20, 16,0.45)]",
            )}
          >
            <SmartImage
              media={media}
              // Dimensions connues : la vraie forme de la photo, pour ne pas
              // couper la tête d'un cavalier photographié en portrait. Sinon,
              // ratios alternés pour garder le rythme d'une mosaïque.
              ratio={
                media.width && media.height
                  ? `${media.width}/${media.height}`
                  : index % 5 === 0
                    ? "3/4"
                    : index % 3 === 0
                      ? "1/1"
                      : "4/3"
              }
              hoverZoom
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            />
          </button>
        ))}
      </div>

      {openIndex !== null ? (
        <ImageViewer
          items={items}
          index={openIndex}
          onIndexChange={setOpenIndex}
          onClose={() => setOpenIndex(null)}
        />
      ) : null}
    </>
  );
}

/**
 * Visionneuse plein écran : clavier (flèches, Échap), balayage tactile,
 * focus piégé, défilement de l'arrière-plan verrouillé.
 */
export function ImageViewer({
  items,
  index,
  onIndexChange,
  onClose,
}: {
  items: MediaAsset[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}) {
  const { dict } = useI18n();
  const containerRef = useFocusTrap(true);
  const touchStartX = useRef<number | null>(null);
  useLockBodyScroll(true);
  useEscapeKey(true, onClose);

  const go = useCallback(
    (delta: number) => {
      onIndexChange((index + delta + items.length) % items.length);
    },
    [index, items.length, onIndexChange],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [go]);

  // La visionneuse n'existe qu'après un clic : jamais rendue côté serveur.
  if (typeof document === "undefined") return null;

  const media = items[index];

  return createPortal(
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={dict.galleryPage.title}
      className="fixed inset-0 z-[120] flex flex-col bg-deep-900/96 motion-safe:animate-lrdl-fade-in"
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0].clientX;
      }}
      onTouchEnd={(event) => {
        if (touchStartX.current === null) return;
        const delta = event.changedTouches[0].clientX - touchStartX.current;
        if (Math.abs(delta) > 48) go(delta < 0 ? 1 : -1);
        touchStartX.current = null;
      }}
    >
      <div className="flex items-center justify-between px-4 py-3 text-white/85">
        <p className="text-caption tabular-nums">
          {dict.common.image} {index + 1} {dict.common.of} {items.length}
        </p>
        <IconButton
          label={dict.common.close}
          variant="glass"
          size="sm"
          onClick={onClose}
        >
          <svg aria-hidden viewBox="0 0 20 20" className="size-5">
            <path
              d="M5 5l10 10M15 5L5 15"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        </IconButton>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-4">
        <div className="w-full max-w-5xl">
          <SmartImage
            media={media}
            ratio="16/10"
            sizes="100vw"
            priority
            className="rounded-lg"
          />
          {media.caption ? (
            <p className="mt-3 text-center text-caption text-white/70">{media.caption}</p>
          ) : null}
        </div>

        {items.length > 1 ? (
          <>
            <div className="absolute inset-y-0 left-3 flex items-center">
              <IconButton
                label={dict.galleryPage.previousImage}
                variant="glass"
                onClick={() => go(-1)}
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
              </IconButton>
            </div>
            <div className="absolute inset-y-0 right-3 flex items-center">
              <IconButton
                label={dict.galleryPage.nextImage}
                variant="glass"
                onClick={() => go(1)}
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
              </IconButton>
            </div>
          </>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
