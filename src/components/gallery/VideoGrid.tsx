"use client";

import { cn } from "@/lib/utils";
import type { VideoAsset } from "@/config/media";

/**
 * Vidéos de réalisations, au format vertical des stories (9:16).
 *
 * `preload="none"` : seule l'image de couverture est chargée ; la vidéo ne
 * se télécharge que si la visiteuse appuie sur lecture (forfaits mobiles).
 * Lancer une vidéo met les autres en pause.
 */
export function VideoGrid({ items, className }: { items: VideoAsset[]; className?: string }) {
  const pauseOthers = (event: React.SyntheticEvent<HTMLVideoElement>) => {
    document.querySelectorAll<HTMLVideoElement>("video[data-realisation]").forEach((video) => {
      if (video !== event.currentTarget) video.pause();
    });
  };

  return (
    <ul className={cn("grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3", className)}>
      {items.map((video) => (
        <li key={video.id}>
          <figure>
            <video
              data-realisation
              src={video.src}
              poster={video.poster}
              controls
              playsInline
              preload="none"
              aria-label={video.alt}
              onPlay={pauseOthers}
              className="aspect-[9/16] w-full rounded-md bg-deep-900 object-cover"
            />
            <figcaption className="mt-2 text-caption text-ink-muted">{video.caption}</figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}
