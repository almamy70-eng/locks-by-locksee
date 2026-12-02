import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { routes } from "@/config/routes";
import { buildMetadata, breadcrumbJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { listPublishedActivities } from "@/server/repositories/activities.repository";
import { toActivityViews } from "@/features/activities/view";
import { ActivityCard } from "@/features/activities/components/ActivityCard";
import { Section, SectionHeading } from "@/components/ui/Section";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Reveal } from "@/components/ui/Reveal";
import { EmptyState } from "@/components/ui/States";
import type { Locale } from "@/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  return buildMetadata({
    title: dict.seo.activities.title,
    description: dict.seo.activities.description,
    path: routes.activities,
    locale: (isLocale(locale) ? locale : "fr") as Locale,
  });
}

export default async function ActivitiesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);
  const views = toActivityViews(await listPublishedActivities(), dict);

  const crumbs = [
    { name: dict.nav.home, path: routes.home },
    { name: dict.nav.activities, path: routes.activities },
  ];

  return (
    <>
      <Section tone="lakeshore" spacing="md" className="pt-28 md:pt-36">
        <Breadcrumbs
          items={crumbs}
          locale={locale}
          label={dict.nav.breadcrumb}
          className="mb-6"
        />
        <SectionHeading
          as="h1"
          eyebrow={dict.activitiesPage.eyebrow}
          title={dict.activitiesPage.title}
          description={dict.activitiesPage.description}
        />
      </Section>

      <Section spacing="lg">
        {views.length === 0 ? (
          <EmptyState title={dict.activitiesPage.empty} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {views.map((view, index) => (
              <Reveal key={view.activity.id} delay={index * 80}>
                <ActivityCard
                  view={view}
                  dict={dict}
                  locale={locale}
                  priority={index < 2}
                />
              </Reveal>
            ))}
          </div>
        )}
      </Section>

      <JsonLd data={breadcrumbJsonLd(crumbs, locale)} />
    </>
  );
}
