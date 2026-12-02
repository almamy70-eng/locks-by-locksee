import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale, localizedPath } from "@/i18n/config";
import { routes } from "@/config/routes";
import { getSettings } from "@/server/repositories/settings.repository";
import { findBookingByFeedbackToken } from "@/server/repositories/bookings.repository";
import { findActivityById } from "@/server/repositories/activities.repository";
import { findReviewByBooking } from "@/server/repositories/reviews.repository";
import { toActivityView } from "@/features/activities/view";
import { formatDateLong } from "@/lib/date";
import { Section } from "@/components/ui/Section";
import { Card } from "@/components/ui/Card";
import { ButtonLink } from "@/components/ui/Button";
import { FeedbackForm } from "@/features/reviews/components/FeedbackForm";
import type { Locale } from "@/types";

/** Jamais indexée : c'est une page privée, adressée à un client précis. */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function FeedbackPage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale, token } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);
  const booking = await findBookingByFeedbackToken(token);

  if (!booking) {
    return (
      <Section spacing="xl" className="pt-28 md:pt-36">
        <div className="mx-auto max-w-lg text-center">
          <h1 className="text-h2">{dict.feedback.invalidTitle}</h1>
          <p className="mt-3 text-body-lg text-ink-muted">
            {dict.feedback.invalidBody}
          </p>
          <div className="mt-8 flex justify-center">
            <ButtonLink href={localizedPath(routes.contact, locale)} variant="primary">
              {dict.common.contactUs}
            </ButtonLink>
          </div>
        </div>
      </Section>
    );
  }

  const [activity, existingReview, settings] = await Promise.all([
    findActivityById(booking.activityId),
    findReviewByBooking(booking.id),
    getSettings(),
  ]);
  const view = activity ? toActivityView(activity, dict) : null;
  const googleReviewUrl = settings.googleReviewUrl;

  return (
    <Section spacing="lg" className="pt-28 md:pt-36">
      <div className="mx-auto max-w-2xl">
        <p className="text-label text-clay-600 uppercase">{dict.feedback.eyebrow}</p>
        <h1 className="mt-3 text-h1">{dict.feedback.title}</h1>
        <p className="mt-4 text-body-lg text-ink-muted">{dict.feedback.description}</p>

        <Card tone="muted" className="mt-8 p-5">
          <p className="text-caption text-ink-muted">
            {dict.booking.confirmation.reference} · {booking.reference}
          </p>
          <p className="mt-1 text-body font-medium first-letter:uppercase">
            {view?.content.title ?? booking.activityId} —{" "}
            {formatDateLong(booking.date, locale as Locale)} · {booking.time}
          </p>
        </Card>

        <div className="mt-8">
          {existingReview ? (
            <Card className="p-6 md:p-8">
              <h2 className="text-h3">{dict.feedback.alreadyTitle}</h2>
              <p className="mt-2 text-body text-ink-muted">
                {dict.feedback.alreadyBody}
              </p>
              {googleReviewUrl ? (
                <a
                  href={googleReviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex h-12 items-center rounded-full bg-action-500 px-6 text-button font-semibold text-white transition-colors hover:bg-action-600"
                >
                  {dict.feedback.googleCta}
                </a>
              ) : null}
            </Card>
          ) : (
            <FeedbackForm token={token} googleReviewUrl={googleReviewUrl} />
          )}
        </div>
      </div>
    </Section>
  );
}
