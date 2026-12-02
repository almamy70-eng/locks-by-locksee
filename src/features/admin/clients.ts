import type { Booking } from "@/types";

/**
 * =============================================================================
 * FICHES CLIENTES
 * =============================================================================
 *
 * Il n'y a pas de table « clientes » : une cliente, ce sont ses rendez-vous,
 * regroupés par numéro de téléphone (9 derniers chiffres, pour que
 * « 77 123 45 67 » et « +221771234567 » désignent la même personne — même clé
 * que les relances, features/reminders/select.ts).
 *
 * Fonctions pures, testées par clients.test.mjs (`npm test`).
 * =============================================================================
 */

export const clientKey = (phone: string) => phone.replace(/\D/g, "").slice(-9);

export interface ClientSummary {
  key: string;
  /** Nom, téléphone, e-mail : ceux du rendez-vous le plus récent. */
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  /** Du plus récent au plus ancien. */
  bookings: Booking[];
  /** Rendez-vous terminés. */
  visits: number;
  /** Montant des rendez-vous terminés, en FCFA. */
  spent: number;
  lastVisit: string | null;
  /** Prochain rendez-vous à venir (à valider ou confirmé). */
  next: Booking | null;
  cancelled: number;
  /** Dernière adresse de domicile connue. */
  homeAddress: string | null;
}

export function groupClients(bookings: Booking[], today: string): ClientSummary[] {
  const groups = new Map<string, Booking[]>();
  for (const b of bookings) {
    const key = clientKey(b.customer.phone);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }

  return [...groups].map(([key, list]) => {
    const sorted = [...list].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    const latest = sorted[0].customer;
    const done = sorted.filter((b) => b.status === "COMPLETED");
    const upcoming = sorted
      .filter((b) => (b.status === "PENDING" || b.status === "CONFIRMED") && b.date >= today)
      .at(-1);
    return {
      key,
      firstName: latest.firstName,
      lastName: latest.lastName,
      phone: latest.phone,
      email: sorted.find((b) => b.customer.email)?.customer.email ?? null,
      bookings: sorted,
      visits: done.length,
      spent: done.reduce((sum, b) => sum + (b.payment.amount ?? 0), 0),
      lastVisit: done[0]?.date ?? null,
      next: upcoming ?? null,
      cancelled: sorted.filter((b) => b.status === "CANCELLED").length,
      homeAddress: sorted.find((b) => b.homeVisit)?.homeVisit?.address ?? null,
    };
  });
}
