import Image from "next/image";
import { ButtonLink } from "@/components/ui/Button";
import { routes } from "@/config/routes";
import { localizedPath } from "@/i18n/config";
import { heroMedia, heroSlides } from "@/config/media";
import { HeroSlideshow } from "./HeroSlideshow";
import type { Dictionary } from "@/i18n/types";
import type { Locale } from "@/types";

/**
 * Hero de la page d'accueil.
 *
 * Tant qu'aucun visuel n'est fourni, le fond est une composition CSS :
 * couches de dégradés (lac, sable, soleil rasant) et silhouette de dunes en
 * SVG. C'est décoratif et assumé — jamais une photographie empruntée ailleurs.
 * Coût réseau : zéro octet d'image, donc un LCP excellent d'emblée.
 *
 * Dès que `heroMedia.image.src` est renseigné, la photo prend la place du
 * dégradé sans autre modification.
 */
export function Hero({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  const hero = dict.home.hero;
  const slides = heroSlides.filter((slide) => Boolean(slide.src));
  const hasImage = Boolean(heroMedia.image.src);

  return (
    <section className="relative isolate flex min-h-[92svh] items-end overflow-hidden bg-deep-900">
      {/* --- Fond --- */}
      {slides.length > 1 ? (
        <HeroSlideshow slides={slides} label={hero.slidesLabel} />
      ) : hasImage ? (
        <Image
          src={heroMedia.image.src as string}
          alt={heroMedia.image.alt}
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
      ) : (
        <DecorativeLakescape />
      )}

      {/* --- Masque de lisibilité --- */}
      <div aria-hidden className="absolute inset-0 scrim-bottom" />

      {/* --- Contenu --- */}
      <div className="relative container-page pt-28 pb-14 md:pb-20">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-caption font-medium text-white backdrop-blur-md">
            <span aria-hidden className="size-1.5 rounded-full bg-action-400" />
            {hero.locationBadge}
          </p>

          <p className="mt-6 text-label text-white/70 uppercase">{hero.eyebrow}</p>

          <h1 className="mt-3 text-display text-white">{hero.title}</h1>

          <p className="mt-5 max-w-xl text-body-lg text-white/80">{hero.description}</p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink
              href={localizedPath(routes.booking, locale)}
              variant="action"
              size="lg"
            >
              {hero.ctaPrimary}
            </ButtonLink>
            <ButtonLink
              href={localizedPath(routes.activities, locale)}
              variant="glass"
              size="lg"
            >
              {hero.ctaSecondary}
            </ButtonLink>
          </div>
        </div>

        <p className="mt-12 hidden items-center gap-2 text-caption text-white/50 md:flex">
          <span aria-hidden className="block h-8 w-px bg-gradient-to-b from-white/50 to-transparent" />
          {dict.common.scrollHint}
        </p>
      </div>
    </section>
  );
}

/**
 * Composition décorative : ciel de fin de journée, nappe rosée du lac,
 * cordon dunaire. Uniquement du CSS et un tracé SVG.
 */
function DecorativeLakescape() {
  return (
    <div aria-hidden className="absolute inset-0">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: [
            "radial-gradient(90% 60% at 72% 18%, rgba(242,204,201,0.55) 0%, transparent 62%)",
            "radial-gradient(70% 45% at 22% 8%, rgba(234,120,56,0.38) 0%, transparent 58%)",
            "linear-gradient(178deg, #261f18 0%, #275267 28%, #85403b 62%, #b8922f 82%, #e0cfb2 100%)",
          ].join(","),
        }}
      />

      {/* Soleil rasant */}
      <div
        className="absolute top-[18%] right-[16%] size-40 rounded-full blur-2xl md:size-56"
        style={{
          background:
            "radial-gradient(circle, rgba(255,225,190,0.9) 0%, rgba(234,120,56,0.45) 45%, transparent 70%)",
        }}
      />

      {/* Reflet sur l'eau */}
      <div
        className="absolute inset-x-0 bottom-0 h-[42%] opacity-70 mix-blend-soft-light"
        style={{
          backgroundImage:
            "repeating-linear-gradient(180deg, rgba(255,255,255,0.16) 0 1px, transparent 1px 7px)",
        }}
      />

      {/* Cordon dunaire */}
      <svg
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-[26%] w-full"
      >
        <path
          d="M0 138C120 96 232 82 356 104c124 22 186 62 306 58 120-4 190-52 316-58 126-6 274 26 462 6v114H0Z"
          fill="#1a1410"
          fillOpacity="0.92"
        />
        <path
          d="M0 170c150 -30 268 -22 402 6 134 28 226 44 358 30 132-14 232-46 372-40 96 4 210 24 308 26v28H0Z"
          fill="#120d09"
        />
      </svg>

      {/* Grain léger : casse les bandes de dégradé sur grands écrans */}
      <div
        className="absolute inset-0 opacity-[0.05]"
        style={{
          backgroundImage:
            "repeating-conic-gradient(rgba(255,255,255,0.8) 0% 25%, transparent 0% 50%)",
          backgroundSize: "3px 3px",
        }}
      />
    </div>
  );
}
