import Link from "next/link";
import { listBookings } from "@/server/repositories/bookings.repository";
import { listActivities } from "@/server/repositories/activities.repository";
import { listAllReviews } from "@/server/repositories/reviews.repository";
import { withActivityTitles } from "@/features/admin/data";
import { adminRoutes } from "@/config/routes";
import { todayISO, addDaysISO, formatDateLong } from "@/lib/date";
import { formatPrice } from "@/lib/format";
import {
  AdminPageHeader,
  AdminSection,
  StatCard,
} from "@/features/admin/components/AdminUI";
import { BookingsTable } from "@/features/admin/components/BookingsTable";
import { Alert } from "@/components/ui/Feedback";
import { NotificationService } from "@/features/notifications/service";
import { getSettings } from "@/server/repositories/settings.repository";
import { missingRequiredSettings } from "@/types/settings";

export const dynamic = "force-dynamic";

/**
 * Tableau de bord.
 *
 * Une seule question à laquelle il doit répondre en trois secondes :
 * « qu'est-ce qui se passe aujourd'hui ? ». Le reste est secondaire.
 */
export default async function AdminDashboardPage() {
  const today = todayISO();

  const [todayBookings, weekBookings, activities, reviews, settings] =
    await Promise.all([
      listBookings({ fromDate: today, toDate: today }),
      listBookings({ fromDate: today, toDate: addDaysISO(today, 7) }),
      listActivities(),
      listAllReviews(),
      getSettings(),
    ]);

  const active = todayBookings.filter((b) => b.status !== "CANCELLED");
  const participants = active.reduce((sum, b) => sum + b.participants, 0);
  const pending = weekBookings.filter((b) => b.status === "PENDING");

  /* Chiffre d'affaires du jour.
     Si une seule réservation a un montant inconnu (tarif non configuré), le
     total est déclaré indisponible : afficher une somme partielle comme si
     elle était complète serait un mensonge par omission. */
  const amounts = active.map((b) => b.payment.amount);
  const revenue = amounts.some((amount) => amount === null)
    ? null
    : amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0);

  const rows = await withActivityTitles(
    todayBookings.length > 0
      ? todayBookings
      : weekBookings.slice(0, 10),
  );

  const publishedActivities = activities.filter((a) => a.status === "PUBLISHED");
  const pendingReviews = reviews.filter((r) => !r.published);
  const channels = NotificationService.configuredChannels().filter((c) => c !== "log");

  /* Les deux blocages réels d'une mise en ligne : les coordonnées de
     l'établissement et les tarifs. Le tableau de bord les signale tant qu'ils
     ne sont pas traités — c'est le premier écran que voit le propriétaire. */
  const missingSettings = missingRequiredSettings(settings);
  const untarifedActivities = publishedActivities.filter(
    (activity) => activity.pricing.amount === null,
  );

  return (
    <>
      <AdminPageHeader
        title="Aujourd'hui"
        subtitle={formatDateLong(today, "fr")}
        action={
          <Link
            href={adminRoutes.newBooking}
            className="inline-flex h-11 items-center justify-center rounded-full bg-action-500 px-5 text-caption font-semibold text-shell transition-colors hover:bg-action-600"
          >
            + Réservation par téléphone
          </Link>
        }
      />

      <AdminSection>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Réservations du jour"
            value={String(active.length)}
            tone="action"
          />
          <StatCard label="Participants attendus" value={String(participants)} />
          <StatCard
            label="Chiffre d'affaires du jour"
            value={revenue !== null ? formatPrice(revenue, "fr") : null}
            hint={
              revenue === null
                ? "Tarifs non encore configurés"
                : undefined
            }
            tone="confirmed"
          />
          <StatCard
            label="Activités publiées"
            value={`${publishedActivities.length}/${activities.length}`}
          />
        </div>

        <div className="mt-4 space-y-3">
          {missingSettings.length > 0 ? (
            <Alert tone="warning" title="Informations de l&apos;établissement incomplètes">
              <Link
                href={adminRoutes.settings}
                className="font-semibold underline underline-offset-2"
              >
                Renseigner mes coordonnées et mon adresse
              </Link>
              <span className="mt-1 block">
                {missingSettings.length} information(s) manquante(s). Le site
                reste réservable : les blocs concernés sont simplement masqués.
              </span>
            </Alert>
          ) : null}

          {untarifedActivities.length > 0 ? (
            <Alert tone="warning" title="Tarifs non renseignés">
              <Link
                href={adminRoutes.activities}
                className="font-semibold underline underline-offset-2"
              >
                Saisir mes tarifs
              </Link>
              <span className="mt-1 block">
                {untarifedActivities.length} activité(s) affichent « Tarif
                communiqué à la confirmation » au lieu d&apos;un prix.
              </span>
            </Alert>
          ) : null}

          {pending.length > 0 ? (
            <Alert tone="warning" title={`${pending.length} réservation(s) en attente`}>
              <Link
                href={adminRoutes.bookings}
                className="font-semibold underline underline-offset-2"
              >
                Les traiter maintenant
              </Link>
            </Alert>
          ) : null}

          {pendingReviews.length > 0 ? (
            <Alert tone="info" title={`${pendingReviews.length} avis à modérer`}>
              <Link
                href={adminRoutes.reviews}
                className="font-semibold underline underline-offset-2"
              >
                Les relire et décider de leur publication
              </Link>
            </Alert>
          ) : null}

          {channels.length === 0 ? (
            <Alert tone="info" title="Notifications non branchées">
              Les confirmations sont enregistrées mais ne partent pas encore par
              e-mail, SMS ou WhatsApp. Voir <code className="font-mono">docs/NOTIFICATIONS.md</code>.
            </Alert>
          ) : null}
        </div>
      </AdminSection>

      <AdminSection
        title={todayBookings.length > 0 ? "Départs du jour" : "Prochaines réservations"}
        action={
          <Link
            href={adminRoutes.bookings}
            className="text-caption font-semibold text-action-600 underline-offset-4 hover:underline"
          >
            Tout voir
          </Link>
        }
      >
        <BookingsTable bookings={rows} />
      </AdminSection>
    </>
  );
}
