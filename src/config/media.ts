import type { MediaAsset } from "@/types";

/**
 * =============================================================================
 * MÉDIAS DU SITE — Locks By Locksee
 * =============================================================================
 *
 * Origine : les deux visuels publiés par Locksee dans ses stories (flyer
 * « Nos prestations » et logo), recadrés le 30 novembre 2026. Ce sont des
 * captures d'écran de téléphone : basse résolution, et pour la plupart des
 * visuels de présentation plutôt que des photos de ses réalisations.
 *
 * Statut DEMO tant que Locksee n'a pas fourni ses photos HD (avant / après de
 * ses clientes, avec leur accord). Les zones roses des visuels d'origine ont
 * été écartées : la charte est noir, or et crème.
 * =============================================================================
 */

const photo = (id: string, file: string, alt: string): MediaAsset => ({
  id,
  src: `/media/locksee/${file}`,
  alt,
  tone: "deep",
  status: "DEMO",
});

export const locks = {
  portrait: photo(
    "locksee-portrait",
    "locksee.jpg",
    "Locksee, locticienne, souriante, locks mi-longues ornées de bijoux dorés",
  ),
  modele: photo(
    "modele",
    "modele.jpg",
    "Cliente aux locks longues et fines, raie nette, créoles dorées",
  ),
  micro: photo("micro", "micro.jpg", "Micro locks fines vues de profil"),
  sister: photo("sister", "sister.jpg", "Sisterlocks fines et souples, vue de profil"),
  dread: photo("dread", "dread.jpg", "Dreadlocks régulières vues de dos"),
} satisfies Record<string, MediaAsset>;

export const heroMedia = {
  image: locks.modele,
  videoSrc: null as string | null,
};

/** Défilé du hero de l'accueil, dans l'ordre d'affichage. */
export const heroSlides: MediaAsset[] = [locks.modele, locks.portrait];

/** Galerie générale (les galeries de chaque prestation s'y ajoutent). */
export const galleryMedia: MediaAsset[] = [
  locks.modele,
  locks.portrait,
  locks.micro,
  locks.sister,
  locks.dread,
];

export const aboutMedia = locks.portrait;

/**
 * Vidéos de réalisations, fournies le 2 décembre 2026 (vidéos de téléphone de
 * Locksee). Converties en MP4 H.264 720p (les .mov HEVC d'origine ne se lisent
 * pas dans Chrome ni Firefox), couverture extraite de chaque vidéo.
 * Fichiers : public/media/videos/realisation-N.mp4 et .jpg.
 */
export interface VideoAsset {
  id: string;
  src: string;
  poster: string;
  /** Description pour les lecteurs d'écran. */
  alt: string;
  caption: string;
}

const video = (n: number, alt: string, caption: string): VideoAsset => ({
  id: `realisation-${n}`,
  src: `/media/videos/realisation-${n}.mp4`,
  poster: `/media/videos/realisation-${n}.jpg`,
  alt,
  caption,
});

/** Dans l'ordre d'affichage ; l'accueil montre les trois premières. */
export const realisationVideos: VideoAsset[] = [
  video(3, "Pose de locks fines, de la racine aux pointes, sur une cliente vue de dos", "Pose de locks fines"),
  video(6, "Cliente aux locks méchées blond doré, coiffées en relevé, au salon", "Locks méchées blond doré"),
  video(1, "Micro locks fines et régulières, raies nettes, vues de dos au salon", "Micro locks, raies nettes"),
  video(2, "Locks courtes et régulières vues du dessus, après resserrage", "Resserrage"),
  video(4, "Locks mi-longues méchées de blond, vues de dos", "Locks mi-longues méchées"),
  video(5, "Avant : locks emmêlées et abîmées, avant réparation", "Avant une réparation"),
];
