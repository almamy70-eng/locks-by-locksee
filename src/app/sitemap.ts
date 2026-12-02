import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { routes } from "@/config/routes";
import { localizedPath, locales } from "@/i18n/config";
import { activities } from "@/config/activities";
import { termsAreComplete } from "@/config/terms";

/**
 * Plan du site.
 *
 * Chaque URL est déclarée dans toutes les langues via `alternates.languages`,
 * ce qui évite d'avoir à maintenir un fichier hreflang séparé.
 *
 * N'y figurent que des pages réellement indexables : ni le tunnel de
 * réservation, ni les confirmations, ni les pages de retour d'expérience,
 * ni les conditions tant qu'elles ne sont pas rédigées.
 *
 * L'entrée /conditions suit l'état réel des clauses (src/config/terms.ts) :
 * elle apparaît le jour où toutes sont complètes, et la page cesse au même
 * moment d'être `noindex`. Une seule source décide des deux.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticPaths: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }[] = [
    { path: routes.home, priority: 1, changeFrequency: "weekly" },
    { path: routes.activities, priority: 0.9, changeFrequency: "weekly" },
    { path: routes.gallery, priority: 0.6, changeFrequency: "monthly" },
    { path: routes.about, priority: 0.5, changeFrequency: "monthly" },
    { path: routes.faq, priority: 0.7, changeFrequency: "monthly" },
    { path: routes.contact, priority: 0.5, changeFrequency: "monthly" },
  ];

  if (termsAreComplete()) {
    staticPaths.push({
      path: routes.terms,
      priority: 0.3,
      changeFrequency: "monthly",
    });
  }

  const activityPaths = activities
    .filter((activity) => activity.status === "PUBLISHED")
    .map((activity) => ({
      path: routes.activity(activity.slug),
      priority: 0.9,
      changeFrequency: "weekly" as const,
    }));

  // Google exige une entrée <url> par langue, chacune listant toutes les versions.
  return [...staticPaths, ...activityPaths].flatMap((entry) => {
    const languages: Record<string, string> = {};
    for (const locale of locales) {
      languages[locale] = `${siteConfig.url}${localizedPath(entry.path, locale)}`;
    }

    return locales.map((locale) => ({
      url: languages[locale],
      lastModified: now,
      changeFrequency: entry.changeFrequency,
      priority: entry.priority,
      alternates: { languages },
    }));
  });
}
