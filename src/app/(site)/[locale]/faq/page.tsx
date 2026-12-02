import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale, localizedPath } from "@/i18n/config";
import { routes } from "@/config/routes";
import { buildMetadata, breadcrumbJsonLd, faqJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { Section, SectionHeading } from "@/components/ui/Section";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { FAQ } from "@/components/ui/Accordion";
import { ButtonLink } from "@/components/ui/Button";
import { listPublishedActivities } from "@/server/repositories/activities.repository";
import { toActivityViews } from "@/features/activities/view";
import type { Locale } from "@/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  return buildMetadata({
    title: dict.seo.faq.title,
    description: dict.seo.faq.description,
    path: routes.faq,
    locale: (isLocale(locale) ? locale : "fr") as Locale,
  });
}

export default async function FaqPage({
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
    { name: dict.nav.faq, path: routes.faq },
  ];

  // Le balisage FAQPage reprend les questions générales ET celles des activités :
  // c'est le contenu réellement affiché sur cette page, rien de plus.
  const allItems = [
    ...dict.faqPage.items,
    ...views.flatMap((view) => view.content.faq),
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
          eyebrow={dict.faqPage.eyebrow}
          title={dict.faqPage.title}
          description={dict.faqPage.description}
        />
      </Section>

      <Section spacing="lg">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-8">
            <FAQ items={dict.faqPage.items} idPrefix="faq-general" />

            {views.map((view) => (
              <div key={view.activity.id} className="mt-12">
                <h2 className="mb-4 text-h3">{view.content.title}</h2>
                <FAQ items={view.content.faq} idPrefix={`faq-${view.activity.slug}`} />
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4">
            <div className="rounded-lg bg-sand-100 p-6 lg:sticky lg:top-28">
              <h2 className="text-h3">{dict.contactPage.bookingTitle}</h2>
              <p className="mt-2 text-body text-ink-muted">
                {dict.contactPage.bookingBody}
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <ButtonLink
                  href={localizedPath(routes.booking, locale)}
                  variant="action"
                  fullWidth
                >
                  {dict.nav.book}
                </ButtonLink>
                <ButtonLink
                  href={localizedPath(routes.contact, locale)}
                  variant="outline"
                  fullWidth
                >
                  {dict.common.contactUs}
                </ButtonLink>
              </div>
            </div>
          </aside>
        </div>
      </Section>

      <JsonLd data={faqJsonLd(allItems)} />
      <JsonLd data={breadcrumbJsonLd(crumbs, locale)} />
    </>
  );
}
