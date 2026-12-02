import { listActivities } from "@/server/repositories/activities.repository";
import { activityTitleMap } from "@/features/admin/data";
import { todayISO } from "@/lib/date";
import { AdminPageHeader, AdminSection } from "@/features/admin/components/AdminUI";
import {
  NewBookingForm,
  type BookableActivity,
} from "@/features/admin/components/NewBookingForm";

export const dynamic = "force-dynamic";

/**
 * Enregistrer un appel.
 *
 * Les activités ARCHIVÉES sont exclues, mais pas les BROUILLONS : une activité
 * peut très bien tourner sur le terrain avant d'être publiée sur le site.
 */
export default async function NewBookingPage() {
  const [activities, titles] = await Promise.all([
    listActivities(),
    activityTitleMap(),
  ]);

  const bookable: BookableActivity[] = activities
    .filter((activity) => activity.status !== "ARCHIVED")
    .map((activity) => ({
      id: activity.id,
      title: titles.get(activity.id) ?? activity.slug,
      slotTimes: activity.slotTimes,
      minParticipants: activity.minParticipants,
      maxParticipantsPerBooking: activity.maxParticipantsPerBooking,
      capacityPerSlot: activity.capacityPerSlot,
      formulas: activity.formulas,
    }));

  return (
    <>
      <AdminPageHeader
        title="Nouvelle réservation"
        subtitle="Pour une demande reçue par téléphone, WhatsApp ou au comptoir"
      />

      <AdminSection>
        <p className="mb-6 max-w-2xl text-body text-ink-muted">
          Saisir les appels ici n&apos;est pas une formalité administrative :
          tant qu&apos;une place prise au téléphone n&apos;est pas enregistrée,
          le site continue de la vendre en ligne.
        </p>

        <NewBookingForm activities={bookable} today={todayISO()} />
      </AdminSection>
    </>
  );
}
