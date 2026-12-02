import type { Locale } from "@/types";

const localeTag: Record<Locale, string> = { fr: "fr-FR", en: "en-GB" };

/**
 * Formate un montant en francs CFA. Le XOF n'a pas de sous-unité :
 * on n'affiche jamais de décimales.
 *
 * Retourne null si le montant n'est pas défini — l'appelant doit alors
 * afficher « Tarif communiqué à la confirmation », jamais un prix inventé.
 */
export function formatPrice(amount: number | null, locale: Locale): string | null {
  if (amount === null || Number.isNaN(amount)) return null;
  return new Intl.NumberFormat(localeTag[locale], {
    style: "currency",
    currency: "XOF",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(localeTag[locale]).format(value);
}

/** Réduit un texte à N caractères sans couper un mot. */
export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

/** Initiales pour les avatars d'avis (jamais le nom complet). */
export function initials(firstName: string, lastName?: string): string {
  const a = firstName.trim().charAt(0).toUpperCase();
  const b = lastName?.trim().charAt(0).toUpperCase() ?? "";
  return `${a}${b}`;
}

/** Masque partiellement un e-mail dans l'admin et les journaux. */
export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return email;
  const visible = user.slice(0, 2);
  return `${visible}${"•".repeat(Math.max(user.length - 2, 1))}@${domain}`;
}
