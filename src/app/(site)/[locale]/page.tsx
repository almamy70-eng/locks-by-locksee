import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { notFound } from "next/navigation";
import { localizedPath } from "@/i18n/config";
import { routes } from "@/config/routes";
import { buildMetadata, faqJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { listPublishedActivities } from "@/server/repositories/activities.repository";
import { listPublishedReviews } from "@/server/repositories/reviews.repository";
import { toActivityViews } from "@/features/activities/view";
import { Hero } from "@/components/home/Hero";
import { Section, SectionHeading } from "@/components/ui/Section";
import { Reveal } from "@/components/ui/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { ActivityCard } from "@/features/activities/components/ActivityCard";
import { ReviewCard } from "@/features/reviews/components/ReviewCard";
import { FAQ } from "@/components/ui/Accordion";
import { VideoGrid } from "@/components/gallery/VideoGrid";
import { realisationVideos } from "@/config/media";
import type { Locale } from "@/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  return buildMetadata({
    title: dict.seo.home.title,
    description: dict.seo.home.description,
    path: routes.home,
    locale: (isLocale(locale) ? locale : "fr") as Locale,
  });
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);
  const [activities, reviews] = await Promise.all([
    listPublishedActivities(),
    listPublishedReviews(),
  ]);
  const views = toActivityViews(activities, dict);

  // La FAQ d'accueil ne reprend que les 4 premières questions : la page /faq
  // porte l'intégralité et le balisage FAQPage complet.
  const homeFaq = dict.faqPage.items.slice(0, 4);

  return (
    <>
      <Hero dict={dict} locale={locale} />

      {/* --- Introduction éditoriale --- */}
      <Section tone="lakeshore" spacing="lg">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
          <Reveal className="lg:col-span-5">
            <p className="text-label text-clay-600 uppercase">{dict.home.intro.eyebrow}</p>
            <h2 className="mt-3 text-h2">{dict.home.intro.title}</h2>
          </Reveal>
          <Reveal delay={80} className="lg:col-span-7">
            <p className="text-body-lg text-ink-muted">{dict.home.intro.description}</p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {dict.home.why.items.slice(0, 2).map((item) => (
                <div key={item.title} className="rounded-md bg-surface/70 p-4">
                  <p className="text-h3 text-[1rem]">{item.title}</p>
                  <p className="mt-1.5 text-caption text-ink-muted">{item.description}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </Section>

      {/* --- Prestations --- */}
      <Section id="prestations" spacing="lg">
        <SectionHeading
          eyebrow={dict.home.activities.eyebrow}
          title={dict.home.activities.title}
          description={dict.home.activities.description}
          action={
            <ButtonLink href={localizedPath(routes.activities, locale)} variant="outline">
              {dict.home.activities.cta}
            </ButtonLink>
          }
        />

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {views.map((view, index) => (
            <Reveal key={view.activity.id} delay={index * 90}>
              <ActivityCard
                view={view}
                dict={dict}
                locale={locale}
                priority={index === 0}
              />
            </Reveal>
          ))}
        </div>
      </Section>

      {/* --- Pourquoi nous --- */}
      <Section tone="sand" spacing="lg">
        <SectionHeading eyebrow={dict.home.why.eyebrow} title={dict.home.why.title} />
        <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {dict.home.why.items.map((item, index) => (
            <Reveal key={item.title} delay={index * 70}>
              <span
                aria-hidden
                className="block text-h2 font-display text-clay-400/60 tabular-nums"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-3 text-h3">{item.title}</h3>
              <p className="mt-2 text-body text-ink-muted">{item.description}</p>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* --- Carnet de locks : suivi et rappels (features/reminders) --- */}
      <Section spacing="lg">
        <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
          <Reveal>
            <p className="text-label text-clay-600 uppercase">{dict.home.carnet.eyebrow}</p>
            <h2 className="mt-3 text-h2">{dict.home.carnet.title}</h2>
            <p className="mt-4 text-body-lg text-ink-muted">{dict.home.carnet.description}</p>
            <div className="mt-8">
              <ButtonLink href={localizedPath(routes.booking, locale)} variant="action">
                {dict.common.bookNow}
              </ButtonLink>
            </div>
          </Reveal>
          <Reveal delay={90}>
            <ul className="space-y-6">
              {dict.home.carnet.items.map((item) => (
                <li key={item.title} className="rounded-md border border-line bg-surface p-5">
                  <p className="text-h3 text-[1rem]">{item.title}</p>
                  <p className="mt-1.5 text-body text-ink-muted">{item.description}</p>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </Section>

      {/* --- Galerie --- */}
      <Section tone="lakeshore" spacing="lg">
        <SectionHeading
          eyebrow={dict.home.gallery.eyebrow}
          title={dict.home.gallery.title}
          description={dict.home.gallery.description}
          action={
            <ButtonLink href={localizedPath(routes.gallery, locale)} variant="outline">
              {dict.home.gallery.cta}
            </ButtonLink>
          }
        />
        <div className="mt-10">
          {/* Les vidéos (vraies réalisations) passent avant les photos, qui
              sont encore des captures de stories en basse résolution. */}
          <VideoGrid items={realisationVideos.slice(0, 3)} />
        </div>
      </Section>

      {/* --- Avis : la section n'existe que s'il y a de vrais avis publiés --- */}
      {reviews.length > 0 ? (
        <Section spacing="lg">
          <SectionHeading
            eyebrow={dict.home.reviews.eyebrow}
            title={dict.home.reviews.title}
            description={dict.home.reviews.description}
          />
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {reviews.slice(0, 3).map((review, index) => (
              <Reveal key={review.id} delay={index * 80}>
                <ReviewCard review={review} dict={dict} locale={locale} />
              </Reveal>
            ))}
          </div>
        </Section>
      ) : null}

      {/* --- FAQ --- */}
      <Section tone="sand" spacing="lg">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
          <Reveal className="lg:col-span-4">
            <p className="text-label text-clay-600 uppercase">{dict.home.faq.eyebrow}</p>
            <h2 className="mt-3 text-h2">{dict.home.faq.title}</h2>
            <Link
              href={localizedPath(routes.faq, locale)}
              className="mt-6 inline-flex items-center gap-2 text-body font-semibold text-action-600 underline-offset-4 hover:underline"
            >
              {dict.home.faq.cta}
              <span aria-hidden>→</span>
            </Link>
          </Reveal>
          <div className="lg:col-span-8">
            <FAQ items={homeFaq} idPrefix="home-faq" />
          </div>
        </div>
      </Section>

      {/* --- CTA final --- */}
      <Section tone="deep" spacing="xl">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-h1 text-shell">{dict.home.finalCta.title}</h2>
          <p className="mx-auto mt-4 max-w-lg text-body-lg text-shell/75">
            {dict.home.finalCta.description}
          </p>
          <div className="mt-9 flex justify-center">
            <ButtonLink
              href={localizedPath(routes.booking, locale)}
              variant="action"
              size="lg"
            >
              {dict.home.finalCta.cta}
            </ButtonLink>
          </div>
        </Reveal>
      </Section>

      <JsonLd data={faqJsonLd(homeFaq)} />
    </>
  );
}
