import Image from "next/image";
import { cn } from "@/lib/utils";
import type { MediaAsset } from "@/types";

/**
 * =============================================================================
 * SmartImage
 * =============================================================================
 *
 * Aucune photographie n'a été fournie à ce stade, et il est hors de question
 * d'illustrer le site avec des images qui ne proviennent pas du client.
 *
 * Ce composant résout le problème proprement :
 *   - `media.src` renseigné  -> <Image> Next.js (AVIF/WebP, lazy, sizes)
 *   - `media.src` à null     -> surface décorative générée, cohérente avec la
 *                               direction artistique, sans jamais prétendre
 *                               être une photo du lieu.
 *
 * Déposer les fichiers dans /public/media puis renseigner `src` dans
 * src/config/activities.ts suffit à basculer l'ensemble du site sur les vraies
 * images. Voir docs/MEDIAS.md.
 * =============================================================================
 */

const tonePalettes = {
  rose: ["#f2ccc9", "#d68580", "#a44f49"],
  sand: ["#efe3d0", "#ccb591", "#8e7757"],
  clay: ["#ecd0b7", "#c2874f", "#87552e"],
  deep: ["#a9c4d2", "#416d84", "#261f18"],
} as const;

function placeholderStyle(tone: keyof typeof tonePalettes = "sand") {
  const [light, mid, dark] = tonePalettes[tone];
  return {
    backgroundImage: [
      `radial-gradient(120% 90% at 18% 12%, ${light} 0%, transparent 58%)`,
      `radial-gradient(100% 110% at 88% 92%, ${dark} 0%, transparent 62%)`,
      `linear-gradient(152deg, ${mid} 0%, ${light} 46%, ${mid} 100%)`,
    ].join(","),
  };
}

export interface SmartImageProps {
  media: MediaAsset;
  /** Ratio CSS appliqué au conteneur (ex. "4/3", "16/9", "1/1"). */
  ratio?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
  imageClassName?: string;
  /** Léger zoom au survol, réservé aux cartes cliquables. */
  hoverZoom?: boolean;
  fill?: boolean;
  /**
   * Texte alternatif localisé, prioritaire sur celui du média.
   * Les alternatives définitives seront livrées avec les visuels du client,
   * en français ET en anglais (voir docs/DONNEES-CLIENT.md).
   */
  alt?: string;
}

export function SmartImage({
  media,
  ratio = "4/3",
  sizes = "(max-width: 768px) 100vw, 50vw",
  priority = false,
  className,
  imageClassName,
  hoverZoom = false,
  alt,
}: SmartImageProps) {
  const hasSource = Boolean(media.src);
  const altText = alt ?? media.alt;

  return (
    <div
      className={cn("relative overflow-hidden bg-sand-100", className)}
      style={{ aspectRatio: ratio }}
    >
      {hasSource ? (
        <Image
          src={media.src as string}
          alt={altText}
          fill
          sizes={sizes}
          priority={priority}
          className={cn(
            "object-cover",
            hoverZoom &&
              "transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]",
            imageClassName,
          )}
        />
      ) : (
        <div
          aria-hidden
          className={cn(
            "absolute inset-0",
            hoverZoom &&
              "transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]",
          )}
          style={placeholderStyle(media.tone)}
        >
          {/* Trame fine : évite l'aplat plat sans simuler une photographie. */}
          <div
            className="absolute inset-0 opacity-[0.14] mix-blend-soft-light"
            style={{
              backgroundImage:
                "repeating-linear-gradient(115deg, rgba(255,255,255,0.9) 0 1px, transparent 1px 9px)",
            }}
          />
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/15 to-transparent" />
        </div>
      )}

      {/* Le texte alternatif reste accessible même sans fichier image. */}
      {!hasSource && <span className="sr-only">{altText}</span>}
    </div>
  );
}

/** Indique qu'un média reste à fournir. Affiché hors production uniquement. */
export function MediaPendingFlag({ media }: { media: MediaAsset }) {
  if (process.env.NODE_ENV === "production" || media.src) return null;
  return (
    <span className="pointer-events-none absolute right-2 bottom-2 z-10 rounded-sm bg-sky-900/80 px-1.5 py-0.5 text-[0.625rem] font-bold tracking-wide text-white uppercase">
      Média à fournir
    </span>
  );
}
