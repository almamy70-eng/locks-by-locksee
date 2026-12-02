import Link from "next/link";
import { listBookings } from "@/server/repositories/bookings.repository";
import { listActivities } from "@/server/repositories/activities.repository";
import { retwistDue, type RetwistDue } from "@/features/reminders/select";
import { activityTitleMap } from "@/features/admin/data";
import { RETWIST_ACTIVITY_ID } from "@/config/activities";
import { siteConfig } from "@/config/site";
import { adminRoutes, routes } from "@/config/routes";
import { whatsappLink } from "@/lib/contact-links";
import { formatDateLong } from "@/lib/date";
import { formatPrice } from "@/lib/format";
import { AdminPageHeader, AdminSection, StatCard } from "@/features/admin/components/AdminUI";
import { RelanceButton } from "@/features/admin/components/RelanceButton";
import { EmptyState } from "@/components/ui/States";

export const dynamic = "force-dynamic";

/**
 * Relances de resserrage.
 *
 * Les clientes dont le resserrage est dû (dernière pose ou dernier resserrage
 * terminé depuis plus de `retwistAfterDays` jours) et qui n'ont aucun
 * rendez-vous à venir. Même calcul que la relance automatique par e-mail
 * (features/reminders/select.ts), mais sans filtre d'accord : la relance
 * WhatsApp est un message personnel de Locksee, envoyé de son téléphone.
 */
export default async function AdminRelancesPage() {
  const [bookings, activities, titles] = await Promise.all([
    listBookings(),
    listActivities(),
    activityTitleMap(),
  ]);

  const retwistDays = new Map(
    activities.flatMap((a) => (a.retwistAfterDays ? [[a.id, a.retwistAfterDays] as const] : [])),
  );
  const due = retwistDue(bookings, retwistDays, new Date());
  const todo = due.filter((entry) => !entry.booking.whatsappRelanceAt);
  const done = due.filter((entry) => entry.booking.whatsappRelanceAt);

  const retwist = activities.find((a) => a.id === RETWIST_ACTIVITY_ID);
  const retwistPrice = retwist?.pricing.amount ?? null;
  const sleeping = retwistPrice === null ? null : formatPrice(todo.length * retwistPrice, "fr");
  const bookingUrl = `${siteConfig.url}${routes.bookingForActivity(retwist?.slug ?? "resserrage")}`;

  const row = ({ booking, ageDays }: RetwistDue) => {
    const { customer } = booking;
    const weeks = Math.floor(ageDays / 7);
    const title = titles.get(booking.activityId) ?? booking.activityId;
    const message = [
      `Bonjour ${customer.firstName} ✨`,
      `Cela fait ${weeks} semaines depuis votre dernier passage chez ${siteConfig.name} (${title}). C'est le bon moment pour un resserrage !`,
      "",
      `Réservez votre créneau ici : ${bookingUrl}`,
      "",
      "Locksee",
    ].join("\n");

    const emailStatus = booking.retwistReminderAt
      ? `Rappel e-mail envoyé le ${formatDateLong(booking.retwistReminderAt.slice(0, 10), "fr")}`
      : customer.reminderOptIn && customer.email
        ? "A accepté les rappels par e-mail"
        : "Pas d'accord pour les e-mails : WhatsApp seulement";

    return (
      <li
        key={booking.id}
        className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 sm:flex-row sm:items-center sm:gap-6"
      >
        <div className="min-w-0 flex-1">
          <Link
            href={adminRoutes.booking(booking.id)}
            className="text-body font-semibold text-deep-800 underline-offset-4 hover:underline"
          >
            {customer.firstName} {customer.lastName}
          </Link>
          <p className="mt-0.5 text-caption text-ink-muted">
            {title} · {customer.phone}
          </p>
          <p className="mt-1 text-caption">
            Dernier passage le {formatDateLong(booking.date, "fr")} —{" "}
            <strong className="text-status-cancelled">il y a {weeks} semaines</strong>
          </p>
          <p className="mt-0.5 text-caption text-ink-muted">{emailStatus}</p>
        </div>
        <RelanceButton
          bookingId={booking.id}
          href={whatsappLink(customer.phone, message)}
          relancedOn={
            booking.whatsappRelanceAt
              ? formatDateLong(booking.whatsappRelanceAt.slice(0, 10), "fr")
              : null
          }
        />
      </li>
    );
  };

  return (
    <>
      <AdminPageHeader
        title="Relances"
        subtitle="Clientes dont le resserrage est dû et qui n'ont pas de rendez-vous à venir"
      />

      <AdminSection>
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="À relancer" value={String(todo.length)} />
          <StatCard
            label="Chiffre d'affaires qui dort"
            value={sleeping}
            hint="Un resserrage par cliente à relancer"
            tone="action"
          />
          <StatCard label="Déjà relancées" value={String(done.length)} />
        </div>
      </AdminSection>

      <AdminSection title="À relancer">
        {todo.length === 0 ? (
          <EmptyState
            title="Toutes vos clientes sont à jour"
            body="Une cliente apparaît ici quand son resserrage est dû et qu'elle n'a pas repris rendez-vous."
          />
        ) : (
          <ul className="space-y-3">{todo.map(row)}</ul>
        )}
      </AdminSection>

      {done.length > 0 ? (
        <AdminSection title="Déjà relancées, sans rendez-vous pour l'instant">
          <ul className="space-y-3">{done.map(row)}</ul>
        </AdminSection>
      ) : null}
    </>
  );
}
