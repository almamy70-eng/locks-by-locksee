import { siteConfig, isProvided } from "@/config/site";

/**
 * Réseaux sociaux de l'entreprise, dans l'ordre d'affichage.
 *
 * Seuls les comptes renseignés en configuration sont publiés : jamais de
 * lien vide ni de compte deviné.
 */
const ORDER = [
  ["instagram", "Instagram"],
  ["facebook", "Facebook"],
  ["tiktok", "TikTok"],
  ["snapchat", "Snapchat"],
  ["youtube", "YouTube"],
] as const;

export interface SocialLink {
  key: (typeof ORDER)[number][0];
  label: string;
  url: string;
}

export const socialLinks: SocialLink[] = ORDER.flatMap(([key, label]) => {
  const field = siteConfig.social[key];
  return isProvided(field) ? [{ key, label, url: field.value }] : [];
});
