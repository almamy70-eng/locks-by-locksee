import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

/**
 * robots.txt
 *
 * Tant que NEXT_PUBLIC_SITE_URL n'est pas défini (préproduction, prévisualisation),
 * l'indexation est refusée en bloc : un environnement de test indexé fait plus
 * de dégâts SEO qu'il n'apporte de visibilité.
 *
 * Même refus pour les URL techniques de l'hébergeur (`…onrender.com`) : pendant
 * la phase de recette, NEXT_PUBLIC_SITE_URL vaut cette adresse pour que les
 * liens des e-mails fonctionnent, mais elle ne doit surtout pas être indexée —
 * elle deviendrait un doublon du domaine définitif. Le jour où la variable
 * reçoit lesrosesdulac.com, l'indexation s'ouvre d'elle-même.
 */
const PREVIEW_HOSTS = [".onrender.com", "localhost", "127.0.0.1"];

export default function robots(): MetadataRoute.Robots {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const isProduction =
    Boolean(configured) &&
    !PREVIEW_HOSTS.some((host) => configured!.includes(host));

  if (!isProduction) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/api/",
          "/reservation/confirmation/",
          "/experience-feedback/",
          "/en/reservation/confirmation/",
          "/en/experience-feedback/",
        ],
      },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
