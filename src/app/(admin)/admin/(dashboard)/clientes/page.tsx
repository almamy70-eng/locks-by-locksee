import Link from "next/link";
import { listBookings } from "@/server/repositories/bookings.repository";
import { groupClients } from "@/features/admin/clients";
import { adminRoutes } from "@/config/routes";
import { formatDateShort, todayISO } from "@/lib/date";
import { formatPrice } from "@/lib/format";
import { AdminPageHeader, AdminSection } from "@/features/admin/components/AdminUI";
import { EmptyState } from "@/components/ui/States";

export const dynamic = "force-dynamic";

/** Clientes, regroupées par téléphone (features/admin/clients.ts). Recherche par nom ou numéro. */
export default async function AdminClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = ((await searchParams).q ?? "").trim();
  const all = groupClients(await listBookings(), todayISO());

  const needle = q.toLowerCase();
  const digits = q.replace(/\D/g, "");
  const clients = all
    .filter(
      (c) =>
        !q ||
        `${c.firstName} ${c.lastName}`.toLowerCase().includes(needle) ||
        (digits.length >= 3 && c.phone.replace(/\D/g, "").includes(digits)),
    )
    // Les plus récentes d'abord : celles qui viennent, puis celles qui sont venues.
    .sort((a, b) =>
      (b.next?.date ?? b.bookings[0].date).localeCompare(a.next?.date ?? a.bookings[0].date),
    );

  return (
    <>
      <AdminPageHeader title="Clientes" subtitle={`${all.length} clientes`} />

      <AdminSection>
        <form className="mb-5 flex gap-2" role="search">
          <input
            name="q"
            defaultValue={q}
            placeholder="Nom ou téléphone"
            aria-label="Rechercher une cliente"
            className="h-11 w-full max-w-sm rounded-full border border-line-strong bg-surface px-4 text-body"
          />
          <button
            type="submit"
            className="h-11 rounded-full bg-deep-800 px-5 text-caption font-semibold text-shell"
          >
            Rechercher
          </button>
        </form>

        {clients.length === 0 ? (
          <EmptyState
            title={q ? "Aucune cliente trouvée" : "Aucune cliente pour l'instant"}
            body={q ? "Essayez avec une partie du nom ou du numéro." : undefined}
          />
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {clients.map((c) => (
              <li key={c.key}>
                <Link
                  href={adminRoutes.client(c.key)}
                  className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3 transition-colors hover:bg-sand-100/60"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold text-deep-800">
                      {c.firstName} {c.lastName}
                    </span>
                    <span className="block text-caption text-ink-muted">{c.phone}</span>
                  </span>
                  <span className="text-right text-caption text-ink-muted">
                    {c.next ? (
                      <span className="block font-semibold text-action-700">
                        Prochain rdv le {formatDateShort(c.next.date, "fr")}
                      </span>
                    ) : c.lastVisit ? (
                      <span className="block">
                        Dernière visite le {formatDateShort(c.lastVisit, "fr")}
                      </span>
                    ) : null}
                    <span className="block">
                      {c.visits} visite{c.visits > 1 ? "s" : ""}
                      {c.spent ? ` · ${formatPrice(c.spent, "fr")}` : ""}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </AdminSection>
    </>
  );
}
