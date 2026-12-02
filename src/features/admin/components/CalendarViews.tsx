"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { adminRoutes } from "@/config/routes";
import { formatDayNumber, parseISODate } from "@/lib/date";
import { formatPrice } from "@/lib/format";
import { EmptyState } from "@/components/ui/States";
import { blockSlotAction, unblockSlotAction } from "@/features/admin/actions";
import type { BookingStatus } from "@/types";

/**
 * =============================================================================
 * AGENDA UNIQUE
 * =============================================================================
 *
 * Une seule colonne de temps par jour, toutes prestations confondues : c'est
 * ainsi que Locksee travaille. Chaque rendez-vous occupe sa durée réelle ; à
 * domicile, le trajet aller et retour est dessiné avant et après, car il est
 * bloqué lui aussi (features/availability/overlap.ts).
 *
 * Un clic sur une demi-heure libre la bloque (pause, course) ; un clic sur un
 * blocage le retire. Les blocages valent pour tout le salon.
 * =============================================================================
 */

/** Hauteur d'une minute à l'écran, en pixels. */
const PX = 1.1;
const STEP = 30;

export interface AgendaItem {
  id: string;
  date: string;
  /** Minutes depuis minuit. */
  start: number;
  minutes: number;
  travel: number;
  status: BookingStatus;
  customerName: string;
  activityTitle: string;
  /** Zone, si à domicile. */
  zoneLabel: string | null;
  amount: number | null;
}

export interface AgendaDay {
  date: string;
  /** Heures d'ouverture en minutes ; null si le salon est fermé ce jour-là. */
  open: number | null;
  close: number | null;
  /** Journée entière bloquée (congé). */
  dayBlockId: string | null;
}

export interface AgendaBlock {
  id: string;
  date: string;
  /** Minutes depuis minuit (blocage d'une demi-heure). */
  start: number;
  reason: string;
}

export interface AgendaData {
  view: "jour" | "semaine" | "mois";
  /** Activité à laquelle rattacher un blocage (ils valent pour tout le salon). */
  blockActivityId: string;
  days: AgendaDay[];
  items: AgendaItem[];
  blocks: AgendaBlock[];
  /** Plage horaire affichée, en minutes. */
  from: number;
  to: number;
}

const hhmm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

const weekdayShort = (date: string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" }).format(
    parseISODate(date),
  );

export function AdminCalendar({ data }: { data: AgendaData }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = (question: string, action: () => Promise<{ ok: boolean }>) => {
    if (!window.confirm(question)) return;
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError("L'opération a échoué. Réessayez.");
      router.refresh();
    });
  };

  const block = (date: string, start: number | null) =>
    run(
      start === null
        ? "Fermer toute la journée ? Plus aucune cliente ne pourra réserver."
        : `Bloquer ${hhmm(start)} – ${hhmm(start + STEP)} ?`,
      () =>
        blockSlotAction({
          activityId: data.blockActivityId,
          date,
          time: start === null ? null : hhmm(start),
          reason: start === null ? "Journée fermée" : "Pause",
        }),
    );

  const unblock = (id: string, label: string) =>
    run(`Rouvrir ${label} ?`, () => unblockSlotAction(id));

  return (
    <>
      {error ? (
        <p role="alert" className="mb-4 text-caption font-medium text-status-cancelled">
          {error}
        </p>
      ) : null}

      {data.view === "mois" ? (
        <MonthView data={data} />
      ) : (
        <TimeGrid data={data} pending={pending} onBlock={block} onUnblock={unblock} />
      )}

      <Legend />
    </>
  );
}

/* ------------------------------------------------------------ JOUR / SEMAINE */

function TimeGrid({
  data,
  pending,
  onBlock,
  onUnblock,
}: {
  data: AgendaData;
  pending: boolean;
  onBlock: (date: string, start: number | null) => void;
  onUnblock: (id: string, label: string) => void;
}) {
  const height = (data.to - data.from) * PX;
  const top = (m: number) => (m - data.from) * PX;
  const hours: number[] = [];
  for (let m = data.from; m <= data.to; m += 60) hours.push(m);

  return (
    <div className="overflow-x-auto pb-3">
      <div
        className={cn(
          "grid gap-2",
          data.days.length > 1 ? "min-w-[60rem]" : "",
        )}
        style={{ gridTemplateColumns: `3rem repeat(${data.days.length}, minmax(0, 1fr))` }}
      >
        {/* En-têtes */}
        <div />
        {data.days.map((day) => {
          const dayItems = data.items.filter((i) => i.date === day.date);
          const total = dayItems.reduce((s, i) => s + (i.amount ?? 0), 0);
          return (
            <div key={day.date} className="rounded-md border border-line bg-surface px-2 py-2">
              <div className="flex items-baseline justify-between gap-2">
                <Link
                  href={`${adminRoutes.calendar}?vue=jour&date=${day.date}`}
                  className="text-caption font-semibold text-ink-muted hover:text-action-600"
                >
                  <span className="capitalize">{weekdayShort(day.date)}</span>{" "}
                  <span className="font-display text-h3 text-deep-800">
                    {formatDayNumber(day.date)}
                  </span>
                </Link>
                {day.open !== null ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      day.dayBlockId
                        ? onUnblock(day.dayBlockId, "la journée")
                        : onBlock(day.date, null)
                    }
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold disabled:opacity-50",
                      day.dayBlockId
                        ? "bg-status-confirmed-bg text-status-confirmed"
                        : "text-status-cancelled hover:bg-status-cancelled-bg",
                    )}
                  >
                    {day.dayBlockId ? "Rouvrir" : "Fermer"}
                  </button>
                ) : null}
              </div>
              <p className="mt-0.5 text-caption text-ink-muted">
                {dayItems.length === 0
                  ? "—"
                  : `${dayItems.length} rdv${total ? ` · ${formatPrice(total, "fr")}` : ""}`}
              </p>
            </div>
          );
        })}

        {/* Graduation */}
        <div className="relative" style={{ height }}>
          {hours.map((m) => (
            <span
              key={m}
              className="absolute right-1 -translate-y-1/2 text-[0.6875rem] tabular-nums text-ink-muted"
              style={{ top: top(m) }}
            >
              {hhmm(m)}
            </span>
          ))}
        </div>

        {data.days.map((day) => (
          <DayColumn
            key={day.date}
            day={day}
            data={data}
            height={height}
            top={top}
            hours={hours}
            pending={pending}
            onBlock={onBlock}
            onUnblock={onUnblock}
          />
        ))}
      </div>
    </div>
  );
}

function DayColumn({
  day,
  data,
  height,
  top,
  hours,
  pending,
  onBlock,
  onUnblock,
}: {
  day: AgendaDay;
  data: AgendaData;
  height: number;
  top: (m: number) => number;
  hours: number[];
  pending: boolean;
  onBlock: (date: string, start: number | null) => void;
  onUnblock: (id: string, label: string) => void;
}) {
  const items = data.items.filter((i) => i.date === day.date);
  const blocks = data.blocks.filter((b) => b.date === day.date);
  const closed = day.open === null || day.dayBlockId !== null;

  /* Demi-heures libres, cliquables pour poser une pause. */
  const free: number[] = [];
  if (!closed && day.open !== null && day.close !== null) {
    for (let m = day.open; m < day.close; m += STEP) {
      const busy =
        items.some((i) => i.start - i.travel < m + STEP && i.start + i.minutes + i.travel > m) ||
        blocks.some((b) => b.start < m + STEP && b.start + STEP > m);
      if (!busy) free.push(m);
    }
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-md border border-line",
        closed ? "bg-surface-muted" : "bg-sand-100/60",
      )}
      style={{ height }}
    >
      {/* Heures d'ouverture */}
      {!closed && day.open !== null && day.close !== null ? (
        <div
          aria-hidden
          className="absolute inset-x-0 bg-surface"
          style={{ top: top(day.open), height: (day.close - day.open) * PX }}
        />
      ) : null}

      {hours.map((m) => (
        <div
          key={m}
          aria-hidden
          className="absolute inset-x-0 border-t border-line/70"
          style={{ top: top(m) }}
        />
      ))}

      {closed ? (
        <p className="absolute inset-x-0 top-6 text-center text-caption font-semibold text-ink-muted">
          {day.dayBlockId ? "Journée fermée" : "Fermé"}
        </p>
      ) : null}

      {free.map((m) => (
        <button
          key={m}
          type="button"
          disabled={pending}
          onClick={() => onBlock(day.date, m)}
          title={`Bloquer ${hhmm(m)} – ${hhmm(m + STEP)}`}
          aria-label={`Bloquer ${hhmm(m)} – ${hhmm(m + STEP)}`}
          className="group absolute inset-x-0 text-[0.6875rem] text-transparent hover:bg-sand-100 hover:text-ink-muted"
          style={{ top: top(m), height: STEP * PX }}
        >
          <span className="hidden group-hover:inline">+ bloquer {hhmm(m)}</span>
        </button>
      ))}

      {blocks.map((b) => (
        <button
          key={b.id}
          type="button"
          disabled={pending}
          onClick={() => onUnblock(b.id, `${hhmm(b.start)} – ${hhmm(b.start + STEP)}`)}
          title="Retirer ce blocage"
          className="absolute inset-x-1 rounded-sm border border-dashed border-status-cancelled/50 bg-status-cancelled-bg px-1.5 text-left text-[0.6875rem] font-semibold text-status-cancelled"
          style={{ top: top(b.start), height: STEP * PX }}
        >
          {hhmm(b.start)} · {b.reason || "Bloqué"}
        </button>
      ))}

      {items.map((item) => (
        <AgendaCard key={item.id} item={item} top={top} />
      ))}
    </div>
  );
}

const STATUS_STYLE: Record<BookingStatus, string> = {
  PENDING: "border-action-500 bg-action-50 text-deep-800",
  CONFIRMED: "border-deep-800 bg-deep-800 text-shell",
  COMPLETED: "border-line-strong bg-surface-muted text-ink-muted",
  CANCELLED: "hidden",
};

/* shortcut: deux rendez-vous qui se chevauchent (surréservation admin) se
   superposent ; à revoir si Locksee prend une assistante (capacité > 1). */
function AgendaCard({ item, top }: { item: AgendaItem; top: (m: number) => number }) {
  const end = item.start + item.minutes;
  return (
    <>
      {item.travel > 0 ? (
        <>
          <Travel top={top(item.start - item.travel)} minutes={item.travel} label="Trajet aller" />
          <Travel top={top(end)} minutes={item.travel} label="Retour" />
        </>
      ) : null}
      <Link
        href={adminRoutes.booking(item.id)}
        className={cn(
          "absolute inset-x-1 overflow-hidden rounded-sm border-l-4 px-1.5 py-1 text-[0.75rem] leading-tight shadow-sm transition-transform hover:z-10 hover:scale-[1.02]",
          STATUS_STYLE[item.status],
        )}
        style={{ top: top(item.start), height: Math.max(item.minutes * PX, 22) }}
      >
        <span className="block font-semibold tabular-nums">
          {hhmm(item.start)} – {hhmm(end)}
          {item.status === "PENDING" ? " · à valider" : ""}
        </span>
        <span className="block truncate font-semibold">{item.customerName}</span>
        <span className="block truncate opacity-80">
          {item.activityTitle}
          {item.zoneLabel ? ` · domicile (${item.zoneLabel})` : ""}
        </span>
      </Link>
    </>
  );
}

function Travel({ top, minutes, label }: { top: number; minutes: number; label: string }) {
  return (
    <div
      className="absolute inset-x-1 rounded-sm border border-dashed border-action-500/60 bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgba(138,100,22,0.12)_6px_12px)] px-1.5 text-[0.6875rem] text-action-700"
      style={{ top, height: minutes * PX }}
    >
      {label} · {minutes} min
    </div>
  );
}

function Legend() {
  return (
    <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-caption text-ink-muted">
      <li className="flex items-center gap-2">
        <span className="size-3 rounded-sm border-l-4 border-action-500 bg-action-50" /> À valider
      </li>
      <li className="flex items-center gap-2">
        <span className="size-3 rounded-sm bg-deep-800" /> Confirmé
      </li>
      <li className="flex items-center gap-2">
        <span className="size-3 rounded-sm bg-surface-muted" /> Terminé
      </li>
      <li className="flex items-center gap-2">
        <span className="size-3 rounded-sm border border-dashed border-action-500" /> Trajet
        (domicile)
      </li>
      <li className="flex items-center gap-2">
        <span className="size-3 rounded-sm bg-status-cancelled-bg" /> Bloqué — cliquez sur une
        demi-heure libre pour bloquer, sur un blocage pour le retirer
      </li>
    </ul>
  );
}

/* -------------------------------------------------------------------- MOIS */

function MonthView({ data }: { data: AgendaData }) {
  const first = data.days[0];
  if (!first) return <EmptyState title="Aucune donnée pour ce mois" />;
  // Semaine commençant le lundi, comme la vue semaine.
  const leading = (parseISODate(first.date).getUTCDay() + 6) % 7;

  return (
    <div className="grid grid-cols-7 gap-1.5">
      {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((label) => (
        <p key={label} className="pb-1 text-center text-caption font-semibold text-ink-muted">
          {label}
        </p>
      ))}
      {Array.from({ length: leading }).map((_, index) => (
        <div key={`lead-${index}`} aria-hidden />
      ))}
      {data.days.map((day) => {
        const items = data.items.filter((i) => i.date === day.date);
        const pending = items.filter((i) => i.status === "PENDING").length;
        const closed = day.open === null || day.dayBlockId !== null;
        return (
          <Link
            key={day.date}
            href={`${adminRoutes.calendar}?vue=jour&date=${day.date}`}
            className={cn(
              "flex min-h-[4.5rem] flex-col rounded-md border p-2 transition-colors",
              closed ? "border-line bg-surface-muted/60" : "border-line bg-surface hover:border-clay-400",
            )}
          >
            <span className="text-caption font-semibold tabular-nums">
              {formatDayNumber(day.date)}
            </span>
            {items.length > 0 ? (
              <span className="mt-auto rounded-sm bg-deep-800 px-1.5 py-0.5 text-center text-caption font-semibold text-shell">
                {items.length} rdv{pending ? ` · ${pending} à valider` : ""}
              </span>
            ) : (
              <span className="mt-auto text-caption text-ink-muted">
                {closed ? "fermé" : "libre"}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}
