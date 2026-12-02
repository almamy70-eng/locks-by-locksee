import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/server/auth";
import { pageAuditLog } from "@/server/repositories/audit.repository";
import { activityTitleMap } from "@/features/admin/data";
import {
  AUDIT_CATEGORIES,
  actorLabel,
  describeAuditEntry,
  type AuditCategory,
  type AuditLabels,
} from "@/features/admin/audit-labels";
import { adminRoutes } from "@/config/routes";
import { formatDateLong } from "@/lib/date";
import { AdminPageHeader, AdminSection } from "@/features/admin/components/AdminUI";
import { EmptyState } from "@/components/ui/States";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 60;

/**
 * Quelles actions relèvent de quelle catégorie.
 *
 * Le filtrage porte sur le préfixe, pas sur une liste figée : une action
 * ajoutée plus tard tombera d'elle-même dans la bonne rubrique.
 */
const PREFIXES: Record<AuditCategory, string[]> = {
  reservations: [
    "booking.update",
    "booking.create",
    "booking.feedback",
    "booking.relance",
    /* Les événements de paiement appartiennent à la réservation : c'est là
       qu'on les cherche quand un client affirme avoir payé. */
    "payment.",
  ],
  offre: ["activity.", "pack."],
  planning: ["schedule."],
  donnees: ["booking.export", "settings."],
  acces: ["login", "logout"],
};

/**
 * Journal d'audit.
 *
 * Réservé au propriétaire. C'est un outil de supervision : l'équipe ne doit
 * pas pouvoir relire — ni surveiller l'absence de — la trace de ses propres
 * actions. Le layout ne garantit que la session ; le rôle se vérifie ici.
 *
 * L'écran répond à une question précise : « qui a fait quoi, et quand ? ».
 * Les entrées qui méritent une relecture — dépassement de capacité, annulation,
 * fermeture de créneau, export de données personnelles — sont visuellement
 * distinguées du bruit de fond.
 */
export default async function AdminAuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ categorie?: string; n?: string }>;
}) {
  const session = await requireRole("OWNER");
  if (!session) redirect(adminRoutes.root);

  const params = await searchParams;

  const category = AUDIT_CATEGORIES.find(
    (item) => item.key === params.categorie,
  )?.key;

  /* La pagination est un simple compteur croissant : « voir plus » recharge la
     page avec un lot plus grand. Sans état client, l'URL reste partageable. */
  const requested = Number.parseInt(params.n ?? "", 10);
  const limit =
    Number.isInteger(requested) && requested > 0
      ? Math.min(requested, 2000)
      : PAGE_SIZE;

  const [{ entries, total }, titles] = await Promise.all([
    pageAuditLog({
      prefixes: category ? PREFIXES[category] : undefined,
      limit,
    }),
    activityTitleMap(),
  ]);

  /**
   * Les activités sont journalisées tantôt par identifiant (`act_quad`, côté
   * planning), tantôt par slug (`quad`, côté fiche activité). Les deux clés
   * mènent au même titre.
   */
  const labels: AuditLabels = {
    activity: (idOrSlug) => {
      const byId = titles.get(idOrSlug);
      if (byId) return byId;
      const byPrefixed = titles.get(`act_${idOrSlug}`);
      if (byPrefixed) return byPrefixed;
      return idOrSlug;
    },
    pack: (id) => id,
    date: (iso) => formatDateLong(iso, "fr"),
  };

  /* Regroupement par jour : un journal se lit par journées, pas en liste
     continue de 200 lignes indifférenciées. */
  const byDay = new Map<string, typeof entries>();
  for (const entry of entries) {
    const day = entry.createdAt.slice(0, 10);
    const bucket = byDay.get(day);
    if (bucket) bucket.push(entry);
    else byDay.set(day, [entry]);
  }

  const queryWith = (overrides: Record<string, string | undefined>) => {
    const search = new URLSearchParams();
    const merged = { categorie: category, n: params.n, ...overrides };
    for (const [key, value] of Object.entries(merged)) {
      if (value) search.set(key, value);
    }
    const query = search.toString();
    return query ? `?${query}` : "";
  };

  return (
    <>
      <AdminPageHeader
        title="Journal"
        subtitle={`${total} action(s) enregistrée(s)${
          category
            ? ` · ${AUDIT_CATEGORIES.find((c) => c.key === category)?.label}`
            : ""
        }`}
      />

      <AdminSection>
        <nav
          aria-label="Filtrer le journal"
          className="mb-5 flex flex-wrap gap-2"
        >
          <Link
            href={`${adminRoutes.auditLog}${queryWith({ categorie: undefined, n: undefined })}`}
            aria-current={!category ? "page" : undefined}
            className={cn(
              "inline-flex h-10 items-center rounded-full border px-4 text-caption font-semibold transition-colors",
              !category
                ? "border-deep-800 bg-deep-800 text-shell"
                : "border-line-strong text-deep-700 hover:bg-deep-800/[0.06]",
            )}
          >
            Tout
          </Link>

          {AUDIT_CATEGORIES.map((item) => {
            const active = item.key === category;
            return (
              <Link
                key={item.key}
                href={`${adminRoutes.auditLog}${queryWith({
                  categorie: item.key,
                  n: undefined,
                })}`}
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

        {entries.length === 0 ? (
          <EmptyState
            title="Aucune action enregistrée"
            body={
              category
                ? "Rien dans cette catégorie pour le moment."
                : "Le journal se remplit au fur et à mesure : connexions, modifications de tarifs, réservations, exports."
            }
          />
        ) : (
          <div className="space-y-8">
            {[...byDay.entries()].map(([day, dayEntries]) => (
              <section key={day}>
                <h2 className="mb-3 text-caption font-semibold tracking-[0.08em] text-ink-muted uppercase">
                  {formatDateLong(day, "fr")}
                </h2>

                <ol className="space-y-2">
                  {dayEntries.map((entry) => {
                    const view = describeAuditEntry(entry, labels);
                    const time = entry.createdAt.slice(11, 16);

                    return (
                      <li
                        key={entry.id}
                        className={cn(
                          "flex flex-col gap-1 rounded-lg border p-4 sm:flex-row sm:items-baseline sm:gap-4",
                          view.tone === "warning"
                            ? "border-clay-300 bg-clay-100"
                            : "border-line bg-surface",
                        )}
                      >
                        <time
                          dateTime={entry.createdAt}
                          className="shrink-0 font-mono text-caption tabular-nums text-ink-muted"
                        >
                          {time}
                        </time>

                        <div className="min-w-0 flex-1">
                          <p className="text-body font-medium text-deep-800">
                            {view.title}
                          </p>
                          {view.detail ? (
                            <p className="mt-0.5 text-caption text-ink-muted">
                              {view.detail}
                            </p>
                          ) : null}
                        </div>

                        <span className="shrink-0 text-caption text-ink-muted">
                          {actorLabel(entry.actor)}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </div>
        )}

        {entries.length < total ? (
          <div className="mt-6 flex items-center gap-4">
            <Link
              href={`${adminRoutes.auditLog}${queryWith({
                n: String(limit + PAGE_SIZE),
              })}`}
              className="inline-flex h-11 items-center justify-center rounded-full border border-line-strong px-5 text-caption font-semibold text-deep-700 transition-colors hover:bg-deep-800/[0.06]"
            >
              Voir plus
            </Link>
            <span className="text-caption text-ink-muted">
              {entries.length} sur {total}
            </span>
          </div>
        ) : null}

        <p className="mt-8 max-w-2xl text-caption text-ink-muted">
          Le journal conserve les 2 000 dernières actions. Il n&apos;enregistre
          jamais le contenu des coordonnées clients — seulement quels champs ont
          été modifiés, par qui et quand.
        </p>
      </AdminSection>
    </>
  );
}
