import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { routes } from "@/config/routes";
import { buildMetadata, breadcrumbJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { Section, SectionHeading } from "@/components/ui/Section";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Gallery } from "@/components/gallery/Gallery";
import { galleryMedia, realisationVideos } from "@/config/media";
import { VideoGrid } from "@/components/gallery/VideoGrid";
import { listPublishedActivities } from "@/server/repositories/activities.repository";
import type { Locale } from "@/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  return buildMetadata({
    title: dict.seo.gallery.title,
    description: dict.seo.gallery.description,
    path: routes.gallery,
    locale: (isLocale(locale) ? locale : "fr") as Locale,
  });
}

export default async function GalleryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);

  // La galerie agrège les visuels généraux et ceux de chaque activité :
  // une seule source de médias à alimenter côté client.
  const activities = await listPublishedActivities();
  // Une même photo sert à la galerie générale ET à une prestation : une seule fois.
  const items = [
    ...new Map(
      [...galleryMedia, ...activities.flatMap((a) => a.gallery)].map((m) => [m.id, m]),
    ).values(),
  ];

  const crumbs = [
    { name: dict.nav.home, path: routes.home },
    { name: dict.nav.gallery, path: routes.gallery },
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
          eyebrow={dict.galleryPage.eyebrow}
          title={dict.galleryPage.title}
          description={dict.galleryPage.description}
        />
      </Section>

      <Section spacing="lg">
        <SectionHeading
          title={dict.galleryPage.videosTitle}
          description={dict.galleryPage.videosDescription}
        />
        <VideoGrid items={realisationVideos} className="mt-8" />
      </Section>

      <Section spacing="lg">
        <SectionHeading title={dict.galleryPage.photosTitle} />
        <Gallery items={items} columns={3} className="mt-8" />
      </Section>

      <JsonLd data={breadcrumbJsonLd(crumbs, locale)} />
    </>
  );
}
