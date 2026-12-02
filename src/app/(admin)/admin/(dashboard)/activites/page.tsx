import Link from "next/link";
import { listActivities } from "@/server/repositories/activities.repository";
import { activityTitleMap } from "@/features/admin/data";
import { adminRoutes, routes } from "@/config/routes";
import { formatPrice } from "@/lib/format";
import { formatDuration } from "@/lib/date";
import { AdminPageHeader, AdminSection } from "@/features/admin/components/AdminUI";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

/**
 * Liste des activités.
 *
 * La colonne « Tarif » est la plus importante de cette page : tant qu'un tarif
 * n'est pas renseigné, le site affiche « Tarif communiqué à la confirmation ».
 * L'écran doit donc rendre cette lacune impossible à manquer.
 */
export default async function AdminActivitiesPage() {
  const [activities, titles] = await Promise.all([
    listActivities(),
    activityTitleMap(),
  ]);

  return (
    <>
      <AdminPageHeader
        title="Activités"
        subtitle="Durée, capacité, créneaux, tarifs et publication"
      />

      <AdminSection>
        <ul className="grid gap-3 md:grid-cols-2">
          {activities.map((activity) => {
            const price = formatPrice(activity.pricing.amount, "fr");

            return (
              <li key={activity.id}>
                <div className="flex h-full flex-col rounded-lg border border-line bg-surface p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-h3">{titles.get(activity.id) ?? activity.slug}</h2>
                      <p className="mt-0.5 font-mono text-caption text-ink-muted">
                        /{activity.slug}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-caption font-semibold",
                        activity.status === "PUBLISHED"
                          ? "bg-status-confirmed-bg text-status-confirmed"
                          : "bg-sand-200 text-sand-700",
                      )}
                    >
                      {activity.status === "PUBLISHED"
                        ? "Publiée"
                        : activity.status === "DRAFT"
                          ? "Brouillon"
                          : "Archivée"}
                    </span>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-caption">
                    <Item
                      label="Formules vendues"
                      value={
                        activity.formulas.length > 0
                          ? `${activity.formulas.length} durée(s)`
                          : "aucune"
                      }
                      warning={activity.formulas.length === 0}
                    />
                    <Item
                      label="À partir de"
                      value={price ?? "à renseigner"}
                      warning={!price}
                    />
                    <Item
                      label="Capacité / départ"
                      value={String(activity.capacityPerSlot)}
                    />
                    <Item
                      label="Créneaux"
                      value={`${activity.slotTimes.length} par jour`}
                    />
                  </dl>

                  {activity.formulas.length > 0 ? (
                    <ul className="mt-3 flex flex-wrap gap-1.5">
                      {activity.formulas.map((formula) => (
                        <li
                          key={formula.id}
                          className="rounded-full bg-sand-100 px-2.5 py-1 text-caption text-sand-700"
                        >
                          {formatDuration(formula.durationMinutes, {
                            minutes: "min",
                            hours: "h",
                          })}
                          {formula.label ? ` ${formula.label}` : ""} ·{" "}
                          <span className="font-semibold tabular-nums">
                            {formatPrice(formula.price, "fr")}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                    <Link
                      href={adminRoutes.activity(activity.id)}
                      className="inline-flex h-10 items-center rounded-full bg-deep-800 px-4 text-caption font-semibold text-shell transition-colors hover:bg-deep-700"
                    >
                      Modifier
                    </Link>
                    <Link
                      href={routes.activity(activity.slug)}
                      target="_blank"
                      className="inline-flex h-10 items-center rounded-full border border-line-strong px-4 text-caption font-semibold transition-colors hover:bg-deep-800/[0.06]"
                    >
                      Voir sur le site
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </AdminSection>
    </>
  );
}

function Item({
  label,
  value,
  warning,
}: {
  label: string;
  value: string;
  warning?: boolean;
}) {
  return (
    <div>
      <dt className="text-ink-muted">{label}</dt>
      <dd
        className={cn(
          "font-medium",
          warning ? "text-status-pending" : "text-deep-800",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
