import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale, localizedPath } from "@/i18n/config";
import { routes } from "@/config/routes";
import { whatsappLink } from "@/lib/contact-links";
import { getSettings } from "@/server/repositories/settings.repository";
import { findBookingByReference } from "@/server/repositories/bookings.repository";
import { findActivityById } from "@/server/repositories/activities.repository";
import { toActivityView } from "@/features/activities/view";
import { formatDateLong } from "@/lib/date";
import { formatPrice } from "@/lib/format";
import { remainingAtSalon } from "@/features/booking/deposit";
import { Section } from "@/components/ui/Section";
import { Card } from "@/components/ui/Card";
import { ButtonLink } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { CopyReference } from "@/features/booking/components/CopyReference";
import type { Locale } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function ConfirmationPage({
  params,
}: {
  params: Promise<{ locale: string; reference: string }>;
}) {
  const { locale, reference } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);
  const booking = await findBookingByReference(reference);

  /* Référence inconnue : on l'annonce clairement plutôt que de renvoyer une 404
     sèche, car l'utilisateur arrive souvent d'un lien collé à la main. */
  if (!booking) {
    return (
      <Section spacing="xl" className="pt-28 md:pt-36">
        <div className="mx-auto max-w-lg text-center">
          <h1 className="text-h2">{dict.booking.confirmation.notFoundTitle}</h1>
          <p className="mt-3 text-body-lg text-ink-muted">
            {dict.booking.confirmation.notFoundBody}
          </p>
          <div className="mt-8 flex justify-center">
            <ButtonLink href={localizedPath(routes.home, locale)} variant="primary">
              {dict.booking.confirmation.backHome}
            </ButtonLink>
          </div>
        </div>
      </Section>
    );
  }

  const [activity, settings] = await Promise.all([
    findActivityById(booking.activityId),
    getSettings(),
  ]);
  const view = activity ? toActivityView(activity, dict) : null;
  const price = formatPrice(booking.payment.amount, locale as Locale);
  // À domicile, c'est Locksee qui vient : l'adresse est celle de la cliente.
  const home = booking.homeVisit;
  const address = home
    ? `${dict.booking.place.home} : ${home.address} (${home.zoneLabel})`
    : settings.addressLine;
  const mapsUrl = home ? null : settings.googleMapsUrl;
  const whatsapp = whatsappLink(
    settings.whatsapp,
    `Bonjour, ma réservation : ${booking.reference}`,
  );

  return (
    <Section spacing="lg" className="pt-28 md:pt-36">
      <div className="mx-auto max-w-2xl">
        <div className="text-center">
          <SuccessMark />
          {/* « À valider » tant que Locksee n'a pas confirmé : ne jamais
              annoncer une confirmation qui n'a pas eu lieu. */}
          <h1 className="mt-6 text-h1">
            {booking.status === "PENDING"
              ? dict.booking.confirmation.pendingTitle
              : dict.booking.confirmation.title}
          </h1>
          <p className="mt-3 text-body-lg text-ink-muted">
            {booking.status === "PENDING"
              ? dict.booking.confirmation.pendingSubtitle
              : dict.booking.confirmation.subtitle}
          </p>
        </div>

        <Card className="mt-10 p-6 md:p-8">
          <div className="flex flex-col gap-1 border-b border-line pb-6">
            <p className="text-label text-clay-600 uppercase">
              {dict.booking.confirmation.reference}
            </p>
            <CopyReference
              reference={booking.reference}
              copyLabel={dict.common.copy}
              copiedLabel={dict.common.copied}
            />
            <p className="mt-1 text-caption text-ink-muted">
              {dict.booking.confirmation.keepReference}
            </p>
          </div>

          <dl className="mt-6 space-y-4">
            <Row
              label={dict.booking.summary.activity}
              value={view?.content.title ?? booking.activityId}
            />
            <Row
              label={dict.booking.summary.date}
              value={formatDateLong(booking.date, locale as Locale)}
              capitalize
            />
            <Row label={dict.booking.summary.time} value={booking.time} />
            <Row
              label={dict.booking.summary.total}
              value={price ?? dict.common.priceToConfirm}
            />
            {booking.payment.deposit ? (
              <>
                <Row
                  label={
                    booking.payment.status === "PAID"
                      ? dict.booking.summary.depositPaid
                      : dict.booking.summary.depositDue
                  }
                  value={formatPrice(booking.payment.deposit, locale as Locale) ?? ""}
                />
                <Row
                  label={dict.booking.summary.remaining}
                  value={formatPrice(remainingAtSalon(booking.payment), locale as Locale) ?? ""}
                />
              </>
            ) : null}
          </dl>

          {!price ? (
            <Alert tone="info" className="mt-5">
              {dict.booking.summary.totalPending}
            </Alert>
          ) : null}
        </Card>

        <Card className="mt-6 p-6 md:p-8">
          <h2 className="text-h3">{dict.booking.confirmation.whatNext}</h2>
          <ol className="mt-4 space-y-3">
            {dict.booking.confirmation.instructions.map((instruction, index) => (
              <li key={instruction} className="flex gap-3 text-body text-ink-muted">
                <span
                  aria-hidden
                  className="grid size-6 shrink-0 place-items-center rounded-full bg-clay-100 text-caption font-bold text-clay-700"
                >
                  {index + 1}
                </span>
                {instruction}
              </li>
            ))}
          </ol>

          <div className="mt-6 border-t border-line pt-6">
            <h3 className="text-caption font-semibold text-deep-700">
              {dict.booking.confirmation.locationTitle}
            </h3>
            {address ? (
              <p className="mt-1.5 text-body text-ink-muted">{address}</p>
            ) : (
              <p className="mt-1.5 text-body text-ink-muted">
                {dict.booking.confirmation.locationPending}
              </p>
            )}
            {mapsUrl ? (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-body font-semibold text-action-600 underline-offset-4 hover:underline"
              >
                Google Maps
              </a>
            ) : null}
          </div>
        </Card>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <ButtonLink href={localizedPath(routes.home, locale)} variant="outline">
            {dict.booking.confirmation.backHome}
          </ButtonLink>
          {whatsapp ? (
            <ButtonLink href={whatsapp} target="_blank" rel="noopener noreferrer" variant="primary">
              {dict.common.whatsapp}
            </ButtonLink>
          ) : null}
        </div>
      </div>
    </Section>
  );
}

function Row({
  label,
  value,
  capitalize,
}: {
  label: string;
  value: string;
  capitalize?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-6">
      <dt className="text-caption text-ink-muted">{label}</dt>
      <dd
        className={`max-w-[62%] text-right text-body font-medium text-deep-800 ${
          capitalize ? "first-letter:uppercase" : ""
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

/** Coche animée : discrète, et immobile si l'utilisateur préfère moins d'animation. */
function SuccessMark() {
  return (
    <span className="relative mx-auto grid size-16 place-items-center">
      <span
        aria-hidden
        className="absolute inset-0 rounded-full bg-status-confirmed/20 motion-safe:animate-[lrdl-pulse-ring_2.2s_ease-out_infinite]"
      />
      <span className="relative grid size-16 place-items-center rounded-full bg-status-confirmed-bg text-status-confirmed">
        <svg viewBox="0 0 24 24" className="size-8" aria-hidden>
          <path
            d="M5 12.5l4.5 4.5L19 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="48"
            className="motion-safe:animate-[lrdl-draw-check_600ms_ease-out]"
          />
        </svg>
      </span>
    </span>
  );
}
