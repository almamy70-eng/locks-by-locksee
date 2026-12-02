import Link from "next/link";
import { notFound } from "next/navigation";
import { findBookingById } from "@/server/repositories/bookings.repository";
import { findReviewByBooking } from "@/server/repositories/reviews.repository";
import { activityTitleMap } from "@/features/admin/data";
import { adminRoutes, routes } from "@/config/routes";
import { siteConfig } from "@/config/site";
import { formatDateLong } from "@/lib/date";
import { formatPrice } from "@/lib/format";
import { remainingAtSalon } from "@/features/booking/deposit";
import { whatsappLink } from "@/lib/contact-links";
import { AdminPageHeader, AdminSection } from "@/features/admin/components/AdminUI";
import { StatusBadge } from "@/components/ui/Badge";
import { RatingDisplay } from "@/components/ui/Rating";
import { Alert } from "@/components/ui/Feedback";
import { clientKey } from "@/features/admin/clients";
import { BookingActions } from "@/features/admin/components/BookingActions";

export const dynamic = "force-dynamic";

/**
 * Fiche d'une réservation.
 *
 * Écran d'appoint : le propriétaire traite l'essentiel depuis la liste. On ne
 * vient ici que pour un cas particulier — rappeler un client, lire son message,
 * vérifier le lien de retour d'expérience.
 */
export default async function AdminBookingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const booking = await findBookingById(id);
  if (!booking) notFound();

  const [titles, review] = await Promise.all([
    activityTitleMap(),
    findReviewByBooking(booking.id),
  ]);

  const activityTitle = titles.get(booking.activityId) ?? booking.activityId;
  const price = formatPrice(booking.payment.amount, "fr");
  const feedbackUrl = `${siteConfig.url}${routes.feedback(booking.feedbackToken)}`;

  const paymentLabels: Record<string, string> = {
    on_site: "Sur place",
    wave: "Wave",
    orange_money: "Orange Money",
  };

  const paymentStatusLabels: Record<string, string> = {
    UNPAID: "Non réglé",
    PENDING: "En cours",
    PAID: "Réglé",
    REFUNDED: "Remboursé",
    FAILED: "Échec",
  };

  return (
    <>
      <AdminPageHeader
        title={booking.reference}
        subtitle={`${activityTitle} · ${formatDateLong(booking.date, "fr")} · ${booking.time}`}
        action={
          <Link
            href={adminRoutes.bookings}
            className="inline-flex h-10 items-center rounded-full border border-line-strong px-4 text-caption font-semibold transition-colors hover:bg-deep-800/[0.06]"
          >
            Retour à la liste
          </Link>
        }
      />

      <AdminSection>
        <div className="grid gap-5 lg:grid-cols-3">
          {/* ---------- Réservation ---------- */}
          <section className="rounded-lg border border-line bg-surface p-5 lg:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-h3">Réservation</h2>
              <StatusBadge status={booking.status} />
            </div>

            <dl className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Row label="Activité" value={activityTitle} />
              <Row
                label="Date"
                value={formatDateLong(booking.date, "fr")}
                capitalize
              />
              <Row label="Horaire" value={booking.time} />
              <Row
                label="Lieu"
                value={
                  booking.homeVisit
                    ? `À domicile — ${booking.homeVisit.address} (${booking.homeVisit.zoneLabel}, déplacement ${formatPrice(booking.homeVisit.fee, "fr")}, trajet ${booking.homeVisit.travelMinutes} min bloqué avant et après)`
                    : "Au salon"
                }
              />
              <Row
                label="Montant"
                value={price ?? "Tarif non configuré"}
                muted={!price}
              />
              {booking.payment.deposit ? (
                <Row
                  label="Acompte en ligne"
                  value={`${formatPrice(booking.payment.deposit, "fr")} — ${
                    booking.payment.status === "PAID" ? "réglé" : "non réglé"
                  } · reste au salon ${formatPrice(remainingAtSalon(booking.payment), "fr")}`}
                />
              ) : null}
              <Row
                label="Paiement"
                value={`${paymentLabels[booking.payment.method] ?? booking.payment.method} — ${
                  paymentStatusLabels[booking.payment.status] ?? booking.payment.status
                }`}
              />
              <Row
                label="Réservé le"
                value={formatDateLong(booking.createdAt.slice(0, 10), "fr")}
                capitalize
              />
              <Row
                label="Origine"
                value={booking.source === "web" ? "Site web" : "Saisie interne"}
              />
            </dl>

            {booking.customer.notes ? (
              <div className="mt-6 rounded-md border border-line bg-sand-50 p-4">
                <p className="text-caption font-semibold text-deep-700">
                  Message du client
                </p>
                <p className="mt-1.5 text-body text-deep-700">
                  {booking.customer.notes}
                </p>
              </div>
            ) : null}

            <div className="mt-6 border-t border-line pt-5">
              <BookingActions
                bookingId={booking.id}
                reference={booking.reference}
                status={booking.status}
                customerName={`${booking.customer.firstName} ${booking.customer.lastName}`}
              />
            </div>
          </section>

          {/* ---------- Client ---------- */}
          <aside className="space-y-5">
            <section className="rounded-lg border border-line bg-surface p-5">
              <h2 className="text-h3">Client</h2>
              <p className="mt-3 text-body font-semibold">
                <Link
                  href={adminRoutes.client(clientKey(booking.customer.phone))}
                  className="underline-offset-4 hover:underline"
                >
                  {booking.customer.firstName} {booking.customer.lastName}
                </Link>
              </p>
              <p className="text-caption text-ink-muted">
                {booking.customer.country} ·{" "}
                {booking.customer.locale === "fr" ? "Français" : "Anglais"}
              </p>

              <div className="mt-4 space-y-2">
                <a
                  href={`tel:${booking.customer.phone.replace(/\s/g, "")}`}
                  className="flex h-11 items-center justify-center rounded-full bg-deep-800 px-4 text-caption font-semibold text-shell transition-colors hover:bg-deep-700"
                >
                  Appeler {booking.customer.phone}
                </a>
                <a
                  href={
                    whatsappLink(
                      booking.customer.phone,
                      `Bonjour ${booking.customer.firstName}, au sujet de votre rendez-vous ${booking.reference}.`,
                    ) ?? `tel:${booking.customer.phone.replace(/\s/g, "")}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-11 items-center justify-center rounded-full border border-line-strong px-4 text-caption font-semibold transition-colors hover:bg-deep-800/[0.06]"
                >
                  WhatsApp
                </a>

                {/* Une reservation prise par telephone n'a souvent pas
                    d'e-mail : ne pas proposer un bouton qui ouvrirait un
                    message vide. */}
                {booking.customer.email ? (
                  <a
                    href={`mailto:${booking.customer.email}?subject=${encodeURIComponent(
                      `Votre réservation ${booking.reference}`,
                    )}`}
                    className="flex h-11 items-center justify-center rounded-full border border-line-strong px-4 text-caption font-semibold transition-colors hover:bg-deep-800/[0.06]"
                  >
                    Écrire un e-mail
                  </a>
                ) : null}
              </div>

              <p className="mt-3 break-all text-caption text-ink-muted">
                {booking.customer.email ?? "Aucun e-mail communiqué"}
              </p>
            </section>

            {/* ---------- Retour d'expérience ---------- */}
            <section className="rounded-lg border border-line bg-surface p-5">
              <h2 className="text-h3">Retour d&apos;expérience</h2>

              {review ? (
                <div className="mt-3">
                  <RatingDisplay value={review.rating} outOfLabel="sur 5" />
                  {review.comment ? (
                    <blockquote className="mt-2 text-body text-deep-700">
                      {review.comment}
                    </blockquote>
                  ) : null}
                  <p className="mt-3 text-caption text-ink-muted">
                    {review.published
                      ? "Publié sur le site."
                      : "Non publié — à valider depuis la page Avis."}
                  </p>
                  <Link
                    href={adminRoutes.reviews}
                    className="mt-2 inline-block text-caption font-semibold text-action-600 underline-offset-4 hover:underline"
                  >
                    Ouvrir la modération
                  </Link>
                </div>
              ) : (
                <>
                  {/* Sans e-mail, l'envoi automatique n'existe pas : le dire,
                      plutôt que de promettre un message qui ne partira jamais. */}
                  <p className="mt-2 text-caption text-ink-muted">
                    {booking.customer.email ? (
                      <>
                        Aucun retour reçu. Le lien ci-dessous est personnel à
                        cette réservation ; il est envoyé automatiquement
                        lorsque vous marquez le rendez-vous comme terminé.
                      </>
                    ) : (
                      <>
                        Aucun retour reçu. Ce client n&apos;a pas donné
                        d&apos;e-mail : aucun message ne partira tout seul.
                        Copiez le lien ci-dessous et envoyez-le par WhatsApp
                        après le rendez-vous.
                      </>
                    )}
                  </p>
                  <p className="mt-3 rounded-md border border-line bg-sand-50 p-2.5 font-mono text-[0.6875rem] break-all text-ink-muted">
                    {feedbackUrl}
                  </p>
                </>
              )}
            </section>

            {booking.status === "CANCELLED" ? (
              <Alert tone="warning">
                Ce rendez-vous est annulé : son créneau est de nouveau libre.
                {booking.payment.status === "PAID" && booking.payment.deposit
                  ? ` L'acompte de ${formatPrice(booking.payment.deposit, "fr")} a été encaissé : remboursez-le selon vos conditions.`
                  : ""}
              </Alert>
            ) : booking.status === "PENDING" ? (
              <Alert tone="info">
                Rendez-vous à valider : le créneau est bloqué. En confirmant, la
                cliente reçoit sa confirmation par e-mail.
              </Alert>
            ) : null}
          </aside>
        </div>
      </AdminSection>
    </>
  );
}

function Row({
  label,
  value,
  capitalize,
  muted,
}: {
  label: string;
  value: string;
  capitalize?: boolean;
  muted?: boolean;
}) {
  return (
    <div>
      <dt className="text-caption text-ink-muted">{label}</dt>
      <dd
        className={[
          "mt-0.5 text-body font-medium",
          capitalize ? "first-letter:uppercase" : "",
          muted ? "text-status-pending" : "text-deep-800",
        ].join(" ")}
      >
        {value}
      </dd>
    </div>
  );
}
