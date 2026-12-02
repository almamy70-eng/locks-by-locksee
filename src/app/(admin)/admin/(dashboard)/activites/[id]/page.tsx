import Link from "next/link";
import { notFound } from "next/navigation";
import { findActivityById } from "@/server/repositories/activities.repository";
import { activityTitleMap } from "@/features/admin/data";
import { adminRoutes } from "@/config/routes";
import { AdminPageHeader, AdminSection } from "@/features/admin/components/AdminUI";
import { ActivityEditor } from "@/features/admin/components/ActivityEditor";
import { Alert } from "@/components/ui/Feedback";

export const dynamic = "force-dynamic";

export default async function AdminActivityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [activity, titles] = await Promise.all([
    findActivityById(id),
    activityTitleMap(),
  ]);

  if (!activity) notFound();

  const title = titles.get(activity.id) ?? activity.slug;

  return (
    <>
      <AdminPageHeader
        title={title}
        subtitle={`/activites/${activity.slug}`}
        action={
          <Link
            href={adminRoutes.activities}
            className="inline-flex h-10 items-center rounded-full border border-line-strong px-4 text-caption font-semibold transition-colors hover:bg-deep-800/[0.06]"
          >
            Retour
          </Link>
        }
      />

      <AdminSection>
        <Alert tone="info" className="mb-6 max-w-2xl">
          Les textes, photos et la vue 360° de cette activité sont gérés dans le
          code du site (<code className="font-mono">src/i18n/dictionaries</code> et{" "}
          <code className="font-mono">src/config/activities.ts</code>). Cet écran
          gère tout ce qui change au quotidien : horaires, capacité, tarif et
          publication.
        </Alert>

        <ActivityEditor activity={activity} title={title} />
      </AdminSection>
    </>
  );
}
