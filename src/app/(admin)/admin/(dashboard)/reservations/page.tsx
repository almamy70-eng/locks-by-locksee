import Link from "next/link";
import { listBookings } from "@/server/repositories/bookings.repository";
import { withActivityTitles } from "@/features/admin/data";
import { adminRoutes } from "@/config/routes";
import { formatDateLong, isISODate } from "@/lib/date";
import { AdminPageHeader, AdminSection } from "@/features/admin/components/AdminUI";
import { BookingsTable } from "@/features/admin/components/BookingsTable";
import { cn } from "@/lib/utils";
import type { BookingStatus } from "@/types";

export const dynamic = "force-dynamic";

const FILTERS: { key: string; label: string; status?: BookingStatus }[] = [
  { key: "toutes", label: "Toutes" },
  { key: "attente", label: "En attente", status: "PENDING" },
  { key: "confirmees", label: "Confirmées", status: "CONFIRMED" },
  { key: "terminees", label: "Terminées", status: "COMPLETED" },
  { key: "annulees", label: "Annulées", status: "CANCELLED" },
];

/**
 * Liste complète des réservations.
 *
 * Les filtres passent par l'URL (?statut=attente&du=…&au=…) plutôt que par un
 * état local : le propriétaire peut mettre en favori « les réservations en
 * attente », et le rafraîchissement de la page ne perd pas le filtre.
 *
 * L'export CSV reprend exactement les mêmes paramètres : ce qui est affiché à
 * l'écran est ce qui sort dans le fichier. Un export qui ne correspondrait pas
 * au tableau visible serait une source d'erreur comptable.
 */
export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ statut?: string; du?: string; au?: string }>;
}) {
  const params = await searchParams;
  const filter = FILTERS.find((item) => item.key === params.statut) ?? FILTERS[0];

  /* Une date mal formée est ignorée plutôt que de faire échouer la page :
     l'URL peut être bricolée à la main ou tronquée par un partage. */
  const du = params.du && isISODate(params.du) ? params.du : undefined;
  const au = params.au && isISODate(params.au) ? params.au : undefined;

  const bookings = await listBookings({
    status: filter.status,
    fromDate: du,
    toDate: au,
  });
  const rows = await withActivityTitles(bookings.reverse());

  /** Conserve les filtres actifs d'un lien à l'autre. */
  const queryWith = (overrides: Record<string, string | undefined>) => {
    const search = new URLSearchParams();
    const merged = { statut: params.statut, du, au, ...overrides };
    for (const [key, value] of Object.entries(merged)) {
      if (value && value !== "toutes") search.set(key, value);
    }
    const query = search.toString();
    return query ? `?${query}` : "";
  };

  /* L'export attend le statut technique, la navigation le mot français. */
  const exportQuery = new URLSearchParams();
  if (filter.status) exportQuery.set("statut", filter.status);
  if (du) exportQuery.set("du", du);
  if (au) exportQuery.set("au", au);
  const exportHref = `${adminRoutes.bookings}/export${
    exportQuery.toString() ? `?${exportQuery}` : ""
  }`;

  /* En toutes lettres : le propriétaire lit « du 10 septembre » plus vite que
     « du 2026-09-10 ». Les champs de saisie, eux, restent au format ISO parce
     que c'est ce qu'attend l'URL. */
  const periodLabel =
    du && au
      ? ` du ${formatDateLong(du, "fr")} au ${formatDateLong(au, "fr")}`
      : du
        ? ` depuis le ${formatDateLong(du, "fr")}`
        : au
          ? ` jusqu'au ${formatDateLong(au, "fr")}`
          : "";

  return (
    <>
      <AdminPageHeader
        title="Réservations"
        subtitle={`${rows.length} réservation(s) affichée(s)${periodLabel}`}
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
        <nav aria-label="Filtrer par statut" className="mb-4 flex flex-wrap gap-2">
          {FILTERS.map((item) => {
            const active = item.key === filter.key;
            return (
              <Link
                key={item.key}
                href={`${adminRoutes.bookings}${queryWith({ statut: item.key })}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-10 items-center rounded-full border px-4 text-caption font-semibold transition-colors",
                  active
                    ? "border-deep-800 bg-deep-800 text-shell"
                    : "border-line-strong text-deep-700 hover:bg-deep-800/[0.06]",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Période + export.
            Un formulaire GET, sans JavaScript : les valeurs se retrouvent dans
            l'URL, donc partageables et enregistrables en favori. */}
        <div className="mb-5 flex flex-col gap-3 rounded-lg border border-line bg-sand-50 p-4 sm:flex-row sm:items-end sm:justify-between">
          <form method="GET" className="flex flex-wrap items-end gap-3">
            {params.statut ? (
              <input type="hidden" name="statut" value={params.statut} />
            ) : null}

            <label className="flex flex-col gap-1.5">
              <span className="text-caption font-semibold text-deep-700">Du</span>
              <input
                type="date"
                name="du"
                defaultValue={du ?? ""}
                className="h-11 rounded-md border border-line-strong bg-surface px-3 text-body"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-caption font-semibold text-deep-700">Au</span>
              <input
                type="date"
                name="au"
                defaultValue={au ?? ""}
                className="h-11 rounded-md border border-line-strong bg-surface px-3 text-body"
              />
            </label>

            <button
              type="submit"
              className="h-11 rounded-full border border-line-strong px-5 text-caption font-semibold text-deep-700 transition-colors hover:bg-deep-800/[0.06]"
            >
              Filtrer
            </button>

            {du || au ? (
              <Link
                href={`${adminRoutes.bookings}${queryWith({ du: undefined, au: undefined })}`}
                className="h-11 self-end px-2 text-caption font-semibold text-ink-muted underline-offset-4 hover:underline"
              >
                Effacer
              </Link>
            ) : null}
          </form>

          <div className="flex flex-col gap-1 sm:items-end">
            <a
              href={exportHref}
              className="inline-flex h-11 items-center justify-center rounded-full border border-deep-800 px-5 text-caption font-semibold text-deep-800 transition-colors hover:bg-deep-800 hover:text-shell"
            >
              Exporter en CSV
            </a>
            <span className="text-caption text-ink-muted">
              {rows.length} ligne(s) · s&apos;ouvre dans Excel
            </span>
          </div>
        </div>

        <BookingsTable bookings={rows} />
      </AdminSection>
    </>
  );
}
