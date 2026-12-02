import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale, localizedPath } from "@/i18n/config";
import { routes } from "@/config/routes";
import { buildMetadata, breadcrumbJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { Section, SectionHeading } from "@/components/ui/Section";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { ContactBlock } from "@/components/layout/ContactBlock";
import { getSettings } from "@/server/repositories/settings.repository";
import { Card } from "@/components/ui/Card";
import { ButtonLink } from "@/components/ui/Button";
import type { Locale } from "@/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  return buildMetadata({
    title: dict.seo.contact.title,
    description: dict.seo.contact.description,
    path: routes.contact,
    locale: (isLocale(locale) ? locale : "fr") as Locale,
  });
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const [dict, settings] = await Promise.all([
    getDictionary(locale),
    getSettings(),
  ]);
  const crumbs = [
    { name: dict.nav.home, path: routes.home },
    { name: dict.nav.contact, path: routes.contact },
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
          eyebrow={dict.contactPage.eyebrow}
          title={dict.contactPage.title}
          description={dict.contactPage.description}
        />
      </Section>

      <Section spacing="lg">
        <div className="grid gap-6 lg:grid-cols-2">
          <ContactBlock settings={settings} />

          <Card tone="sand" className="p-6">
            <h2 className="text-h3">{dict.contactPage.bookingTitle}</h2>
            <p className="mt-2 text-body text-ink-muted">
              {dict.contactPage.bookingBody}
            </p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <ButtonLink
                href={localizedPath(routes.booking, locale)}
                variant="action"
              >
                {dict.nav.book}
              </ButtonLink>
              <ButtonLink
                href={localizedPath(routes.activities, locale)}
                variant="outline"
              >
                {dict.nav.activities}
              </ButtonLink>
            </div>
          </Card>
        </div>
      </Section>

      <JsonLd data={breadcrumbJsonLd(crumbs, locale)} />
    </>
  );
}
