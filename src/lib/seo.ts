import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import type { SiteSettings } from "@/types/settings";
import { localizedPath } from "@/i18n/config";
import { locales } from "@/i18n/config";
import type { Locale } from "@/types";
import { socialLinks } from "@/lib/social-links";
import { heroMedia } from "@/config/media";

/**
 * =============================================================================
 * INFRASTRUCTURE SEO
 * =============================================================================
 *
 * Chaque page passe par `buildMetadata` et obtient automatiquement :
 *   title · description · canonical · hreflang (fr/en + x-default)
 *   Open Graph · Twitter/X · robots
 *
 * Rien n'est inventé : aucune note agrégée, aucun avis, aucune statistique
 * n'est publiée en données structurées tant que la source n'est pas vérifiable.
 * =============================================================================
 */

interface MetadataInput {
  title: string;
  description: string;
  /** Chemin canonique SANS préfixe de langue (ex: /activites/quad). */
  path: string;
  locale: Locale;
  /**
   * Image de partage. Par défaut, la photo d'accueil du lac : sans elle, un
   * lien partagé sur WhatsApp ou Facebook s'affiche sans aperçu (l'objet
   * openGraph de la page masque l'opengraph-image racine).
   */
  image?: string | null;
  noIndex?: boolean;
  type?: "website" | "article";
}

export function buildMetadata({
  title,
  description,
  path,
  locale,
  image = heroMedia.image.src,
  noIndex = false,
  type = "website",
}: MetadataInput): Metadata {
  const canonical = `${siteConfig.url}${localizedPath(path, locale)}`;

  const languages: Record<string, string> = {};
  for (const item of locales) {
    languages[item] = `${siteConfig.url}${localizedPath(path, item)}`;
  }
  languages["x-default"] = `${siteConfig.url}${localizedPath(path, "fr")}`;

  return {
    title,
    description,
    alternates: { canonical, languages },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
    openGraph: {
      type,
      url: canonical,
      title,
      description,
      siteName: siteConfig.name,
      locale: locale === "fr" ? "fr_SN" : "en_GB",
      images: image ? [{ url: image }] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

/* ============================================================================
   DONNÉES STRUCTURÉES (schema.org)
   ========================================================================== */

/**
 * Fiche entreprise.
 *
 * Chaque champ non renseigné par le propriétaire est purement et simplement
 * omis du balisage : déclarer une adresse ou un horaire inventé à Google est
 * pire que ne rien déclarer.
 */
export function organizationJsonLd(
  settings: SiteSettings,
  openingHours: string[] | null,
) {
  const { coordinates, addressLine: address, city, phone, email } = settings;
  const hours = openingHours;

  return {
    "@context": "https://schema.org",
    // LocalBusiness : seul ce type rend l'entreprise éligible aux résultats locaux.
    "@type": ["TouristAttraction", "LocalBusiness"],
    name: siteConfig.name,
    url: siteConfig.url,
    ...(heroMedia.image.src ? { image: `${siteConfig.url}${heroMedia.image.src}` } : {}),
    ...(socialLinks.length > 0 ? { sameAs: socialLinks.map((link) => link.url) } : {}),
    ...(phone ? { telephone: phone } : {}),
    ...(email ? { email } : {}),
    ...(hours ? { openingHours: hours } : {}),
    address: {
      "@type": "PostalAddress",
      addressCountry: "SN",
      ...(address ? { streetAddress: address } : {}),
      ...(city ? { addressLocality: city } : {}),
    },
    ...(coordinates
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: coordinates.lat,
            longitude: coordinates.lng,
          },
        }
      : {}),
    // aggregateRating volontairement absent : aucune note n'est publiée tant
    // qu'elle ne provient pas d'une source vérifiable.
  };
}

/** Produit touristique réservable. Le prix n'est déclaré que s'il existe. */
export function activityJsonLd(params: {
  name: string;
  description: string;
  url: string;
  price: number | null;
  durationMinutes: number | null;
  image: string | null;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: params.name,
    description: params.description,
    url: params.url,
    ...(params.image ? { image: `${siteConfig.url}${params.image}` } : {}),
    brand: { "@type": "Brand", name: siteConfig.name },
    ...(params.price !== null
      ? {
          offers: {
            "@type": "Offer",
            price: params.price,
            priceCurrency: "XOF",
            availability: "https://schema.org/InStock",
            url: params.url,
          },
        }
      : {}),
  };
}

export function faqJsonLd(items: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

export function breadcrumbJsonLd(
  items: { name: string; path: string }[],
  locale: Locale,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${siteConfig.url}${localizedPath(item.path, locale)}`,
    })),
  };
}
