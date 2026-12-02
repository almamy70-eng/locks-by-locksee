/**
 * Construction des liens de contact.
 *
 * Fonctions pures : elles reçoivent la valeur, elles ne lisent aucune
 * configuration. Elles sont donc utilisables indifféremment côté serveur et
 * côté client, et renvoient `null` quand la donnée n'a pas été communiquée —
 * l'appelant masque alors le bouton plutôt que d'exposer un lien mort.
 */

export function whatsappLink(
  number: string | null,
  message?: string,
): string | null {
  if (!number) return null;
  const digits = number.replace(/[^\d]/g, "");
  if (digits.length < 8) return null;
  // Mobile sénégalais saisi sans indicatif (77 123 45 67) : wa.me exige le 221.
  const international = digits.length === 9 && digits.startsWith("7") ? `221${digits}` : digits;
  const query = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${international}${query}`;
}

export function telLink(phone: string | null): string | null {
  if (!phone) return null;
  return `tel:${phone.replace(/\s/g, "")}`;
}

export function mailtoLink(email: string | null, subject?: string): string | null {
  if (!email) return null;
  const query = subject ? `?subject=${encodeURIComponent(subject)}` : "";
  return `mailto:${email}${query}`;
}

/* ============================================================================
   HORAIRES — rendu lisible
   ========================================================================== */

const WEEKDAY_SHORT = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const WEEKDAY_SHORT_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface DisplayHours {
  label: string;
  value: string;
}

/**
 * Met les horaires en forme pour l'affichage, en regroupant les jours
 * consécutifs identiques : « Lun – Ven 09:00 – 18:00 » plutôt que sept lignes.
 */
export function formatOpeningHours(
  days: { weekday: number; closed: boolean; open: string; close: string }[] | null,
  locale: "fr" | "en" = "fr",
): DisplayHours[] {
  if (!days || days.length === 0) return [];

  const labels = locale === "fr" ? WEEKDAY_SHORT : WEEKDAY_SHORT_EN;
  const closedLabel = locale === "fr" ? "Fermé" : "Closed";

  // La semaine commence le lundi, le dimanche ferme la liste.
  const ordered = [1, 2, 3, 4, 5, 6, 0]
    .map((weekday) => days.find((day) => day.weekday === weekday))
    .filter((day): day is NonNullable<typeof day> => day !== undefined);

  const groups: DisplayHours[] = [];
  let start = 0;

  const signature = (day: (typeof ordered)[number]) =>
    day.closed ? "closed" : `${day.open}-${day.close}`;

  for (let i = 1; i <= ordered.length; i += 1) {
    const sameAsPrevious =
      i < ordered.length && signature(ordered[i]) === signature(ordered[start]);

    if (!sameAsPrevious) {
      const first = ordered[start];
      const last = ordered[i - 1];

      groups.push({
        label:
          start === i - 1
            ? labels[first.weekday]
            : `${labels[first.weekday]} – ${labels[last.weekday]}`,
        value: first.closed ? closedLabel : `${first.open} – ${first.close}`,
      });

      start = i;
    }
  }

  return groups;
}
