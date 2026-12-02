import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale, locales, localizedPath } from "@/i18n/config";
import { routes } from "@/config/routes";
import { siteConfig } from "@/config/site";
import {
  buildMetadata,
  activityJsonLd,
  breadcrumbJsonLd,
  faqJsonLd,
} from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  findActivityBySlug,
  listPublishedActivities,
} from "@/server/repositories/activities.repository";
import { listPublishedReviews } from "@/server/repositories/reviews.repository";
import { getSettings } from "@/server/repositories/settings.repository";
import { toActivityView, toActivityViews } from "@/features/activities/view";
import { activities as configActivities } from "@/config/activities";
import { formatDuration } from "@/lib/date";
import { formatPrice } from "@/lib/format";
import { SmartImage, MediaPendingFlag } from "@/components/ui/SmartImage";
import { Section, SectionHeading } from "@/components/ui/Section";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Reveal } from "@/components/ui/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FAQ } from "@/components/ui/Accordion";
import { Gallery } from "@/components/gallery/Gallery";
import { AvailabilityPreview } from "@/features/availability/components/AvailabilityPreview";
import { ActivityCard } from "@/features/activities/components/ActivityCard";
import { ReviewCard } from "@/features/reviews/components/ReviewCard";
import { PriceTag } from "@/features/activities/components/PriceTag";
import {
  FormulaPriceList,
  unitLabel,
} from "@/features/activities/components/FormulaPriceList";
import { StickyBookingBar } from "@/components/layout/StickyBookingBar";
import { EmptyState } from "@/components/ui/States";
import type { Locale } from "@/types";

/**
 * Toutes les pages d'activité sont pré-générées, dans chaque langue.
 *
 * SURTOUT PAS `dynamicParams = false` ici. Avec ce réglage, la première
 * sauvegarde dans l'administration (qui appelle revalidatePath sur tout le
 * site) régénère ces pages en 404 : toutes les activités ont disparu du site
 * en ligne le 10 novembre 2026. Un slug inconnu reçoit un vrai 404 du proxy
 * (src/proxy.ts), avant même le rendu.
 */

export function generateStaticParams() {
  return locales.flatMap((locale) =>
    configActivities.map((activity) => ({ locale, slug: activity.slug })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const dict = await getDictionary(locale);
  const activity = await findActivityBySlug(slug);
  if (!activity) return {};

  const view = toActivityView(activity, dict);
  if (!view) return {};

  /**
   * Le tarif est ajouté ici, jamais écrit en dur dans le dictionnaire : le
   * propriétaire modifie ses prix depuis l'administration, et la description
   * lue par Google doit suivre. Un montant figé dans un texte SEO devient faux
   * dès la première hausse de tarif.
   */
  const safeLocale = (isLocale(locale) ? locale : "fr") as Locale;
  const from = formatPrice(activity.pricing.amount, safeLocale);
  const description = from
    ? `${view.content.seo.description} ${dict.common.from} ${from} ${unitLabel(activity.pricing.unit, dict)}.`
    : view.content.seo.description;

  return buildMetadata({
    title: view.content.seo.title,
    description,
    path: routes.activity(slug),
    locale: safeLocale,
    image: activity.cover.src ?? undefined,
  });
}

export default async function ActivityPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);
  const activity = await findActivityBySlug(slug);
  if (!activity || activity.status !== "PUBLISHED") notFound();

  const view = toActivityView(activity, dict);
  if (!view) notFound();

  const { content } = view;
  const [allActivities, reviews, settings] = await Promise.all([
    listPublishedActivities(),
    listPublishedReviews(activity.id),
    getSettings(),
  ]);

  const related = toActivityViews(
    allActivities.filter((item) => item.id !== activity.id),
    dict,
  );

  const duration = formatDuration(activity.durationMinutes, {
    minutes: dict.common.minutes,
    hours: dict.common.hours,
  });

  const crumbs = [
    { name: dict.nav.home, path: routes.home },
    { name: dict.nav.activities, path: routes.activities },
    { name: content.title, path: routes.activity(slug) },
  ];

  return (
    <>
      {/* ---------- HERO ---------- */}
      <section className="relative isolate flex min-h-[70svh] items-end overflow-hidden bg-deep-900">
        <div className="absolute inset-0">
          <SmartImage
            media={activity.cover}
            alt={`${content.title} — ${content.tagline}`}
            ratio="16/9"
            priority
            sizes="100vw"
            className="size-full [&>div]:size-full"
          />
          <MediaPendingFlag media={activity.cover} />
        </div>
        <div aria-hidden className="absolute inset-0 scrim-bottom" />

        <div className="relative container-page pt-28 pb-12 md:pb-16">
          <Breadcrumbs
            items={crumbs}
            locale={locale}
            label={dict.nav.breadcrumb}
            tone="light"
            className="mb-5"
          />
          <p className="text-label text-white/70 uppercase">{content.title}</p>
          <h1 className="mt-3 max-w-3xl text-h1 text-white">{content.tagline}</h1>
          <p className="mt-4 max-w-xl text-body-lg text-white/80">
            {content.shortDescription}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <ButtonLink
              href={localizedPath(routes.bookingForActivity(slug), locale)}
              variant="action"
              size="lg"
            >
              {dict.activity.bookCta}
            </ButtonLink>
            <ButtonLink href="#disponibilites" variant="glass" size="lg">
              {dict.activity.checkAvailability}
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* ---------- CORPS ---------- */}
      <Section spacing="lg">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7">
            <Reveal>
              <h2 className="text-h2">{dict.activity.overview}</h2>
              <div className="mt-5 space-y-4 text-body-lg text-ink-muted">
                {content.longDescription.map((paragraph) => (
                  <p key={paragraph.slice(0, 24)}>{paragraph}</p>
                ))}
              </div>
            </Reveal>

            <Reveal className="mt-12 grid gap-8 sm:grid-cols-2">
              <div>
                <h3 className="text-h3">{dict.activity.included}</h3>
                <ul className="mt-4 space-y-2.5">
                  {content.included.map((item) => (
                    <li key={item} className="flex gap-2.5 text-body text-ink-muted">
                      <CheckIcon />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-h3">{dict.activity.toBring}</h3>
                <ul className="mt-4 space-y-2.5">
                  {content.toBring.map((item) => (
                    <li key={item} className="flex gap-2.5 text-body text-ink-muted">
                      <DotIcon />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>

            <Reveal className="mt-12">
              <h3 className="text-h3">{dict.activity.goodToKnow}</h3>
              <ul className="mt-4 space-y-2.5">
                {content.goodToKnow.map((item) => (
                  <li key={item} className="flex gap-2.5 text-body text-ink-muted">
                    <DotIcon />
                    {item}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          {/* ---------- Encart pratique ---------- */}
          <div className="lg:col-span-5">
            <Reveal className="lg:sticky lg:top-28">
              <Card className="p-6">
                <PriceTag
                  pricing={activity.pricing}
                  locale={locale}
                  dict={dict}
                  size="lg"
                />

                <FormulaPriceList
                  formulas={activity.formulas}
                  locale={locale}
                  dict={dict}
                  className="mt-6 border-t border-line pt-6"
                />

                <dl className="mt-6 space-y-4 border-t border-line pt-6">
                  {duration ? (
                    <Fact label={dict.activity.durationLabel} value={duration} />
                  ) : null}
                  <Fact
                    label={dict.activity.meetingPoint}
                    value={
                      settings.addressLine ??
                      dict.booking.confirmation.locationPending
                    }
                  />
                </dl>

                <div className="mt-6">
                  <ButtonLink
                    href={localizedPath(routes.bookingForActivity(slug), locale)}
                    variant="action"
                    fullWidth
                    size="lg"
                  >
                    {dict.activity.bookCta}
                  </ButtonLink>
                </div>
              </Card>
            </Reveal>
          </div>
        </div>
      </Section>

      {/* ---------- Galerie ---------- */}
      <Section tone="sand" spacing="lg">
        <SectionHeading title={dict.activity.gallery} />
        <div className="mt-8">
          <Gallery items={activity.gallery} columns={3} />
        </div>
      </Section>

      {/* ---------- Disponibilités ---------- */}
      <Section id="disponibilites" spacing="lg">
        <SectionHeading
          title={dict.activity.availability}
          description={dict.booking.hints.date}
        />
        <div className="mt-8 max-w-3xl">
          <AvailabilityPreview activityId={activity.id} activitySlug={slug} />
        </div>
      </Section>

      {/* ---------- Avis ---------- */}
      <Section tone="lakeshore" spacing="lg">
        <SectionHeading title={dict.activity.reviews} />
        <div className="mt-8">
          {reviews.length === 0 ? (
            <EmptyState title={dict.reviews.empty} body={dict.reviews.emptyBody} />
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {reviews.slice(0, 6).map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  activityTitle={content.title}
                  dict={dict}
                  locale={locale}
                />
              ))}
            </div>
          )}
        </div>
      </Section>

      {/* ---------- FAQ ---------- */}
      <Section spacing="lg">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-4">
            <h2 className="text-h2">{dict.activity.faq}</h2>
          </div>
          <div className="lg:col-span-8">
            <FAQ items={content.faq} idPrefix={`faq-${slug}`} />
          </div>
        </div>
      </Section>

      {/* ---------- Autres activités ---------- */}
      {related.length > 0 ? (
        <Section tone="sand" spacing="lg">
          <SectionHeading title={dict.activity.related} />
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {related.map((item) => (
              <ActivityCard
                key={item.activity.id}
                view={item}
                dict={dict}
                locale={locale}
              />
            ))}
          </div>
        </Section>
      ) : null}

      {/* ---------- CTA final ---------- */}
      <Section id="reservation" tone="deep" spacing="xl">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-h1 text-shell">{dict.home.finalCta.title}</h2>
          <p className="mx-auto mt-4 max-w-lg text-body-lg text-shell/75">
            {dict.home.finalCta.description}
          </p>
          <div className="mt-9 flex justify-center">
            <ButtonLink
              href={localizedPath(routes.bookingForActivity(slug), locale)}
              variant="action"
              size="lg"
            >
              {dict.activity.bookCta}
            </ButtonLink>
          </div>
        </div>
      </Section>

      <StickyBookingBar
        activitySlug={slug}
        pricing={activity.pricing}
        title={content.title}
      />

      <JsonLd
        data={activityJsonLd({
          name: `${content.title} — ${siteConfig.name}`,
          description: content.seo.description,
          url: `${siteConfig.url}${localizedPath(routes.activity(slug), locale)}`,
          price: activity.pricing.amount,
          durationMinutes: activity.durationMinutes,
          image: activity.cover.src,
        })}
      />
      <JsonLd data={breadcrumbJsonLd(crumbs, locale)} />
      <JsonLd data={faqJsonLd(content.faq)} />
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-6">
      <dt className="text-caption text-ink-muted">{label}</dt>
      <dd className="max-w-[60%] text-right text-body font-medium text-deep-800">
        {value}
      </dd>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className="mt-1 size-4 shrink-0 text-status-confirmed">
      <path
        d="M4 10.5l3.5 3.5L16 5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DotIcon() {
  return (
    <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-clay-400" />
  );
}
