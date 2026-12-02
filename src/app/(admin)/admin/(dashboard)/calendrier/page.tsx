import Link from "next/link";
import { listActivities } from "@/server/repositories/activities.repository";
import { listBookings } from "@/server/repositories/bookings.repository";
import { listBlocks } from "@/server/repositories/schedule.repository";
import { getSettings } from "@/server/repositories/settings.repository";
import { activityTitleMap } from "@/features/admin/data";
import { bookingMinutes, toMinutes, travelMinutes } from "@/features/availability/overlap";
import { adminRoutes } from "@/config/routes";
import {
  addDaysISO,
  isISODate,
  parseISODate,
  toISODate,
  todayISO,
  weekdayOf,
} from "@/lib/date";
import { AdminPageHeader, AdminSection } from "@/features/admin/components/AdminUI";
import {
  AdminCalendar,
  type AgendaData,
  type AgendaDay,
} from "@/features/admin/components/CalendarViews";
import { EmptyState } from "@/components/ui/States";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type View = "jour" | "semaine" | "mois";

const VIEWS: { key: View; label: string }[] = [
  { key: "jour", label: "Jour" },
  { key: "semaine", label: "Semaine" },
  { key: "mois", label: "Mois" },
];

/** Horaires retenus tant que le salon n'a pas saisi les siens (comme availability/service.ts). */
const DEFAULT_HOURS = { open: "09:00", close: "19:00" };

/** Bornes de la période affichée, selon la vue demandée. */
function periodFor(view: View, date: string): { from: string; days: number } {
  if (view === "jour") return { from: date, days: 1 };

  if (view === "semaine") {
    // Semaine commençant le lundi.
    const weekday = parseISODate(date).getUTCDay();
    const offset = weekday === 0 ? -6 : 1 - weekday;
    return { from: addDaysISO(date, offset), days: 7 };
  }

  const cursor = parseISODate(date);
  const year = cursor.getUTCFullYear();
  const month = cursor.getUTCMonth();
  const first = toISODate(new Date(Date.UTC(year, month, 1)));
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return { from: first, days: daysInMonth };
}

function shift(view: View, date: string, direction: 1 | -1): string {
  if (view === "jour") return addDaysISO(date, direction);
  if (view === "semaine") return addDaysISO(date, 7 * direction);
  const cursor = parseISODate(date);
  return toISODate(
    new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + direction, 1)),
  );
}

export default async function AdminCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string; date?: string }>;
}) {
  const params = await searchParams;
  const activities = await listActivities();

  if (activities.length === 0) {
    return (
      <>
        <AdminPageHeader title="Agenda" />
        <AdminSection>
          <EmptyState title="Aucune prestation" body="Créez d'abord une prestation." />
        </AdminSection>
      </>
    );
  }

  const view: View = VIEWS.some((item) => item.key === params.vue)
    ? (params.vue as View)
    : "semaine";
  const date = params.date && isISODate(params.date) ? params.date : todayISO();

  const { from, days } = periodFor(view, date);
  const to = addDaysISO(from, days - 1);

  const [bookings, blocks, titles, settings] = await Promise.all([
    listBookings({ fromDate: from, toDate: to }),
    listBlocks(from, to),
    activityTitleMap(),
    getSettings(),
  ]);

  /* Le salon est ouvert un jour donné si ses horaires le disent ET qu'au moins
     une prestation publiée se réserve ce jour-là. */
  const published = activities.filter((a) => a.status === "PUBLISHED");
  const agendaDays: AgendaDay[] = Array.from({ length: days }, (_, i) => {
    const day = addDaysISO(from, i);
    const weekday = weekdayOf(day);
    const hours = settings.openingHours?.find((h) => h.weekday === weekday);
    const open = !hours?.closed && published.some((a) => a.openWeekdays.includes(weekday));
    return {
      date: day,
      open: open ? toMinutes(hours?.open ?? DEFAULT_HOURS.open) : null,
      close: open ? toMinutes(hours?.close ?? DEFAULT_HOURS.close) : null,
      dayBlockId: blocks.find((b) => b.date === day && b.time === null)?.id ?? null,
    };
  });

  const items = bookings
    .filter((b) => b.status !== "CANCELLED")
    .map((b) => ({
      id: b.id,
      date: b.date,
      start: toMinutes(b.time),
      minutes: bookingMinutes(b),
      travel: travelMinutes(b),
      status: b.status,
      customerName: `${b.customer.firstName} ${b.customer.lastName}`,
      activityTitle: titles.get(b.activityId) ?? b.activityId,
      zoneLabel: b.homeVisit?.zoneLabel ?? null,
      amount: b.payment.amount,
    }));

  /* Plage affichée : de la première ouverture à la dernière fermeture de la
     période, élargie aux rendez-vous (et trajets) qui en débordent. */
  const starts = [
    ...agendaDays.flatMap((d) => (d.open === null ? [] : [d.open])),
    ...items.map((i) => i.start - i.travel),
  ];
  const ends = [
    ...agendaDays.flatMap((d) => (d.close === null ? [] : [d.close])),
    ...items.map((i) => i.start + i.minutes + i.travel),
  ];
  const rangeFrom = Math.floor(Math.min(toMinutes(DEFAULT_HOURS.open), ...starts) / 60) * 60;
  const rangeTo = Math.ceil(Math.max(toMinutes(DEFAULT_HOURS.close), ...ends) / 60) * 60;

  const data: AgendaData = {
    view,
    blockActivityId: activities[0].id,
    days: agendaDays,
    items,
    blocks: blocks.flatMap((b) =>
      b.time === null
        ? []
        : [{ id: b.id, date: b.date, start: toMinutes(b.time), reason: b.reason }],
    ),
    from: rangeFrom,
    to: rangeTo,
  };

  const link = (next: Partial<{ vue: View; date: string }>) =>
    `${adminRoutes.calendar}?vue=${next.vue ?? view}&date=${next.date ?? date}`;

  const periodLabel =
    view === "mois"
      ? new Intl.DateTimeFormat("fr-FR", {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        }).format(parseISODate(from))
      : view === "semaine"
        ? `Semaine du ${new Intl.DateTimeFormat("fr-FR", {
            day: "numeric",
            month: "long",
            timeZone: "UTC",
          }).format(parseISODate(from))}`
        : new Intl.DateTimeFormat("fr-FR", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }).format(parseISODate(from));

  return (
    <>
      <AdminPageHeader
        title="Agenda"
        subtitle={periodLabel}
        action={
          <Link
            href={adminRoutes.newBooking}
            className="inline-flex h-10 items-center rounded-full bg-deep-800 px-4 text-caption font-semibold text-shell"
          >
            Nouveau rendez-vous
          </Link>
        }
      />

      <AdminSection>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Vue" className="flex gap-1 rounded-full bg-sand-100 p-1">
            {VIEWS.map((item) => (
              <Link
                key={item.key}
                href={link({ vue: item.key })}
                aria-current={item.key === view ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center rounded-full px-4 text-caption font-semibold transition-colors",
                  item.key === view
                    ? "bg-surface text-deep-800 shadow-[0_2px_8px_rgba(20,47,61,0.07)]"
                    : "text-ink-muted hover:text-deep-800",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1">
            <Link
              href={link({ date: shift(view, date, -1) })}
              aria-label="Période précédente"
              className="grid size-10 place-items-center rounded-full border border-line-strong transition-colors hover:bg-deep-800/[0.06]"
            >
              <svg aria-hidden viewBox="0 0 20 20" className="size-4">
                <path
                  d="M12.5 4L6.5 10l6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
            <Link
              href={link({ date: todayISO() })}
              className="inline-flex h-10 items-center rounded-full border border-line-strong px-4 text-caption font-semibold transition-colors hover:bg-deep-800/[0.06]"
            >
              Aujourd&apos;hui
            </Link>
            <Link
              href={link({ date: shift(view, date, 1) })}
              aria-label="Période suivante"
              className="grid size-10 place-items-center rounded-full border border-line-strong transition-colors hover:bg-deep-800/[0.06]"
            >
              <svg aria-hidden viewBox="0 0 20 20" className="size-4">
                <path
                  d="M7.5 4l6 6-6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
          </div>
        </div>

        <AdminCalendar data={data} />
      </AdminSection>
    </>
  );
}
