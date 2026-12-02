import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale, localizedPath } from "@/i18n/config";
import { routes } from "@/config/routes";
import { whatsappLink } from "@/lib/contact-links";
import { formatDateLong } from "@/lib/date";
import { formatPrice } from "@/lib/format";
import { amountDueOnline } from "@/features/booking/deposit";
import { getSettings } from "@/server/repositories/settings.repository";
import { findBookingByReference } from "@/server/repositories/bookings.repository";
import { reconcilePayment } from "@/features/booking/service";
import { findActivityById } from "@/server/repositories/activities.repository";
import { toActivityView } from "@/features/activities/view";
import { getPaymentProvider } from "@/features/payments";
import { PaymentCheckout } from "@/features/payments/components/PaymentCheckout";
import { checkoutQrDataUrl } from "@/features/payments/checkout-qr";
import { Section } from "@/components/ui/Section";
import { Card } from "@/components/ui/Card";
import { ButtonLink } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import type { Locale } from "@/types";

/**
 * =============================================================================
 * ÉTAPE DE RÈGLEMENT
 * =============================================================================
 *
 * Page distincte du tunnel, et non une sixième étape, pour une raison
 * pratique : le client ferme souvent l'onglet pendant qu'il paie sur son
 * téléphone. Une adresse stable, reprise dans l'e-mail, lui permet de revenir
 * exactement là où il s'était arrêté.
 *
 * Elle ne décide JAMAIS d'un statut de paiement. Le paramètre `?retour=` posé
 * par le fournisseur sert uniquement à adapter le message affiché : l'état réel
 * est lu en base, où seul le webhook l'écrit.
 * =============================================================================
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function PaymentPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; reference: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale, reference }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);
  let booking = await findBookingByReference(reference);

  /* Retour de Wave ou d'Orange Money : avant d'afficher quoi que ce soit, on
     demande au fournisseur où en est le paiement. Un client qui vient de payer
     part ainsi directement vers sa confirmation, sans attendre le webhook. */
  if (booking && booking.payment.status !== "PAID") {
    const reconciled = await reconcilePayment(booking).catch(() => null);
    if (reconciled?.checked) booking = reconciled.booking;
  }

  /* Référence inconnue : on l'annonce clairement plutôt qu'une 404 sèche, car
     l'adresse arrive souvent d'un lien collé à la main. */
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

  /* Rien à régler en ligne : paiement déjà encaissé, ou règlement sur place.
     Dans les deux cas la confirmation est la bonne page — y laisser un écran
     de paiement inviterait à payer deux fois. */
  const provider = getPaymentProvider(booking.payment.method);
  if (booking.payment.status === "PAID" || !provider?.requiresCheckout) {
    redirect(localizedPath(routes.bookingConfirmation(booking.reference), locale));
  }

  const [activity, settings] = await Promise.all([
    findActivityById(booking.activityId),
    getSettings(),
  ]);
  const view = activity ? toActivityView(activity, dict) : null;
  const whatsapp = whatsappLink(
    settings.whatsapp,
    `Bonjour, paiement de ma réservation : ${booking.reference}`,
  );

  /* Réservation annulée : le règlement a expiré et la place est repartie à la
     vente. On le dit, plutôt que d'afficher un paiement qui ne garantirait
     plus le créneau. */
  if (booking.status === "CANCELLED") {
    return (
      <Section spacing="lg" className="pt-28 md:pt-36">
        <div className="mx-auto max-w-xl">
          <h1 className="text-h1">{dict.payment.closedTitle}</h1>
          <p className="mt-3 text-body-lg text-ink-muted">{dict.payment.closedBody}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href={localizedPath(routes.booking, locale)} variant="action">
              {dict.payment.bookAgain}
            </ButtonLink>
            {whatsapp ? (
              <ButtonLink
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                variant="outline"
              >
                {dict.common.whatsapp}
              </ButtonLink>
            ) : null}
          </div>
        </div>
      </Section>
    );
  }

  const returned = typeof query.retour === "string" ? query.retour : null;

  /* Wave ne fournit pas de QR code : on en dessine un, pour l'ordinateur. */
  const checkoutQr = await checkoutQrDataUrl(booking.payment.instructions?.checkoutUrl);

  return (
    <Section spacing="lg" className="pt-28 md:pt-36">
      <div className="mx-auto max-w-2xl">
        <header className="mb-8">
          <p className="text-label text-clay-600 uppercase">{dict.booking.steps.payment}</p>
          <h1 className="mt-3 text-h1">{dict.payment.title}</h1>
          <p className="mt-3 text-body-lg text-ink-muted">{dict.payment.subtitle}</p>
        </header>

        <Card className="mb-6 p-6">
          <dl className="space-y-3">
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
              label={dict.booking.summary.participants}
              value={String(booking.participants)}
            />
          </dl>
        </Card>

        {/* Dit explicitement que la place n'est pas encore acquise : c'est la
            seule information qui justifie de payer maintenant plutôt que plus
            tard. */}
        <Alert tone="info" className="mb-6">
          {dict.payment.holdNotice}
        </Alert>

        <PaymentCheckout
          reference={booking.reference}
          method={booking.payment.method}
          formattedAmount={formatPrice(amountDueOnline(booking.payment), locale as Locale)}
          initialStatus={booking.payment.status}
          initialInstructions={booking.payment.instructions ?? null}
          initialCheckoutQr={checkoutQr}
          returnedCancelled={returned === "annule"}
          whatsappUrl={whatsapp}
        />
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
