import Link from "next/link";
import { notFound } from "next/navigation";
import { listBookings } from "@/server/repositories/bookings.repository";
import { listActivities } from "@/server/repositories/activities.repository";
import { clientKey, groupClients } from "@/features/admin/clients";
import { retwistDue } from "@/features/reminders/select";
import { activityTitleMap } from "@/features/admin/data";
import { adminRoutes } from "@/config/routes";
import { whatsappLink } from "@/lib/contact-links";
import { formatDateLong, formatDateShort, todayISO } from "@/lib/date";
import { formatPrice } from "@/lib/format";
import { AdminPageHeader, AdminSection, StatCard } from "@/features/admin/components/AdminUI";
import { StatusBadge } from "@/components/ui/Badge";

export const dynamic = "force-dynamic";

/**
 * Fiche cliente : coordonnées, fidélité, resserrage dû, notes laissées à la
 * réservation, historique complet. Tout est déduit de ses rendez-vous.
 */
export default async function AdminClientPage({
  params,
}: {
  params: Promise<{ cle: string }>;
}) {
  const { cle } = await params;
  const [bookings, activities, titles] = await Promise.all([
    listBookings(),
    listActivities(),
    activityTitleMap(),
  ]);
  const mine = bookings.filter((b) => clientKey(b.customer.phone) === cle);
  const [client] = groupClients(mine, todayISO());
  if (!client) notFound();

  const retwistDays = new Map(
    activities.flatMap((a) => (a.retwistAfterDays ? [[a.id, a.retwistAfterDays] as const] : [])),
  );
  const due = retwistDue(mine, retwistDays, new Date())[0] ?? null;
  const notes = client.bookings.filter((b) => b.customer.notes?.trim());
  const whatsapp = whatsappLink(client.phone, `Bonjour ${client.firstName}, `);

  return (
    <>
      <AdminPageHeader
        title={`${client.firstName} ${client.lastName}`}
        subtitle={client.phone}
        action={
          <div className="flex flex-wrap gap-2">
            <a
              href={`tel:${client.phone.replace(/\s/g, "")}`}
              className="inline-flex h-10 items-center rounded-full bg-deep-800 px-4 text-caption font-semibold text-shell"
            >
              Appeler
            </a>
            {whatsapp ? (
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center rounded-full border border-line-strong px-4 text-caption font-semibold"
              >
                WhatsApp
              </a>
            ) : null}
          </div>
        }
      />

      <AdminSection>
        <div className="grid gap-3 sm:grid-cols-4">
          <StatCard label="Visites" value={String(client.visits)} />
          <StatCard label="Total dépensé" value={formatPrice(client.spent, "fr") ?? "—"} />
          <StatCard
            label="Dernière visite"
            value={client.lastVisit ? formatDateShort(client.lastVisit, "fr") : null}
          />
          <StatCard
            label="Prochain rendez-vous"
            value={client.next ? formatDateShort(client.next.date, "fr") : null}
            hint={client.next ? `${client.next.time} · ${titles.get(client.next.activityId) ?? ""}` : undefined}
            tone={client.next ? "action" : "neutral"}
          />
        </div>

        {due ? (
          <p className="mt-4 rounded-lg border border-status-cancelled/30 bg-status-cancelled-bg px-4 py-3 text-caption text-status-cancelled">
            Resserrage dû : {titles.get(due.booking.activityId)?.toLowerCase() ?? "dernière prestation"} il y a{" "}
            {Math.floor(due.ageDays / 7)} semaines, sans
            rendez-vous à venir.{" "}
            <Link href={adminRoutes.relances} className="font-semibold underline">
              Relancer
            </Link>
          </p>
        ) : null}

        <dl className="mt-4 grid gap-x-8 gap-y-2 text-caption sm:grid-cols-2">
          <div>
            <dt className="text-ink-muted">E-mail</dt>
            <dd className="break-all">{client.email ?? "Non communiqué"}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Adresse (domicile)</dt>
            <dd>{client.homeAddress ?? "Vient au salon"}</dd>
          </div>
          {client.cancelled ? (
            <div>
              <dt className="text-ink-muted">Annulations</dt>
              <dd>{client.cancelled}</dd>
            </div>
          ) : null}
        </dl>
      </AdminSection>

      {notes.length > 0 ? (
        <AdminSection title="Ce qu'elle a écrit en réservant">
          <ul className="space-y-2">
            {notes.map((b) => (
              <li key={b.id} className="rounded-lg border border-line bg-surface px-4 py-3">
                <p className="text-caption text-ink-muted">{formatDateLong(b.date, "fr")}</p>
                <p className="mt-1 whitespace-pre-line text-body">{b.customer.notes}</p>
              </li>
            ))}
          </ul>
        </AdminSection>
      ) : null}

      <AdminSection title="Historique">
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {client.bookings.map((b) => (
            <li key={b.id}>
              <Link
                href={adminRoutes.booking(b.id)}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3 transition-colors hover:bg-sand-100/60"
              >
                <span>
                  <span className="block font-semibold text-deep-800">
                    {titles.get(b.activityId) ?? b.activityId}
                    {b.homeVisit ? " · à domicile" : ""}
                  </span>
                  <span className="block text-caption text-ink-muted first-letter:uppercase">
                    {formatDateLong(b.date, "fr")} · {b.time} · {b.reference}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-caption tabular-nums">
                    {formatPrice(b.payment.amount, "fr") ?? "—"}
                  </span>
                  <StatusBadge status={b.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </AdminSection>
    </>
  );
}
