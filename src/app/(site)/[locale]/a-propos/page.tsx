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
import { SmartImage } from "@/components/ui/SmartImage";
import { Reveal } from "@/components/ui/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { aboutMedia } from "@/config/media";
import type { Locale } from "@/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  return buildMetadata({
    title: dict.seo.about.title,
    description: dict.seo.about.description,
    path: routes.about,
    locale: (isLocale(locale) ? locale : "fr") as Locale,
  });
}

export default async function AboutPage({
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
    { name: dict.nav.about, path: routes.about },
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
          eyebrow={dict.aboutPage.eyebrow}
          title={dict.aboutPage.title}
          description={dict.aboutPage.intro}
        />
      </Section>

      <Section spacing="lg">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <Reveal className="lg:col-span-6">
            <div className="overflow-hidden rounded-lg">
              <SmartImage
                media={aboutMedia}
                ratio="4/3"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
            </div>
          </Reveal>

          <Reveal delay={90} className="lg:col-span-6">
            <h2 className="text-h2">{dict.aboutPage.approachTitle}</h2>
            <ul className="mt-6 space-y-5">
              {dict.aboutPage.approach.map((item, index) => (
                <li key={item} className="flex gap-4">
                  <span
                    aria-hidden
                    className="font-display text-h3 text-clay-400/70 tabular-nums"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <p className="text-body-lg text-ink-muted">{item}</p>
                </li>
              ))}
            </ul>

            <div className="mt-8">
              <ButtonLink
                href={localizedPath(routes.activities, locale)}
                variant="action"
              >
                {dict.common.discoverActivities}
              </ButtonLink>
            </div>
          </Reveal>
        </div>
      </Section>

      <Section tone="sand" spacing="lg">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-h2">{dict.aboutPage.contactTitle}</h2>
            <p className="mt-3 max-w-md text-body-lg text-ink-muted">
              {dict.contactPage.description}
            </p>
          </div>
          <ContactBlock settings={settings} />
        </div>
      </Section>

      <JsonLd data={breadcrumbJsonLd(crumbs, locale)} />
    </>
  );
}
