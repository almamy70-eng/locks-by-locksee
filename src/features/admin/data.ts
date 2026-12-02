import "server-only";

import { getDictionary } from "@/i18n";
import { listActivities } from "@/server/repositories/activities.repository";
import type { Booking } from "@/types";
import type { BookingRow } from "@/features/admin/components/BookingsTable";

/**
 * Enrichit les réservations avec le titre lisible de l'activité.
 *
 * L'administration est en français : le dictionnaire FR sert de source des
 * libellés, sans passer par le mécanisme i18n du site public.
 */
export async function withActivityTitles(bookings: Booking[]): Promise<BookingRow[]> {
  const [dict, activities] = await Promise.all([
    getDictionary("fr"),
    listActivities(),
  ]);

  const titleById = new Map(
    activities.map((activity) => [
      activity.id,
      dict.activityContent[activity.slug as keyof typeof dict.activityContent]?.title ??
        activity.slug,
    ]),
  );

  return bookings.map((booking) => ({
    ...booking,
    activityTitle: titleById.get(booking.activityId) ?? booking.activityId,
  }));
}

/** Titre d'activité indexé par identifiant — pour le calendrier et les listes. */
export async function activityTitleMap(): Promise<Map<string, string>> {
  const [dict, activities] = await Promise.all([
    getDictionary("fr"),
    listActivities(),
  ]);

  return new Map(
    activities.map((activity) => [
      activity.id,
      dict.activityContent[activity.slug as keyof typeof dict.activityContent]?.title ??
        activity.slug,
    ]),
  );
}
