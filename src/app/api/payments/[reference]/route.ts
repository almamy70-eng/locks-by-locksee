import { NextResponse } from "next/server";
import { clientKey, rateLimit } from "@/server/rate-limit";
import { rejectCrossSite } from "@/server/origin";
import { findBookingByReference } from "@/server/repositories/bookings.repository";
import { findActivityById } from "@/server/repositories/activities.repository";
import { getPaymentProvider } from "@/features/payments";
import { checkoutQrDataUrl } from "@/features/payments/checkout-qr";
import { reconcilePayment, startPayment } from "@/features/booking/service";

/**
 * =============================================================================
 * /api/payments/:reference
 * =============================================================================
 *
 * GET  — état du règlement, interrogé par la page de paiement.
 * POST — relance : crée une nouvelle transaction pour la même réservation.
 *
 * Pourquoi une interrogation plutôt qu'une attente passive : le paiement se
 * termine sur le téléphone du client, dans Wave ou Orange Money, pas dans
 * l'onglet du site. Rien dans la page ne peut savoir que c'est fait. L'état
 * lu ici est celui écrit par le webhook — jamais déduit du retour du client.
 *
 * Pourquoi une relance : un QR Orange Money expire en cinq minutes. Sans
 * relance, un client parti chercher son téléphone devrait refaire toute sa
 * réservation.
 *
 * La référence de réservation suffit à lire cet état : c'est déjà le cas de la
 * page de confirmation, et rien de plus que son propre statut n'est exposé.
 * Aucune donnée personnelle ne sort d'ici.
 * =============================================================================
 */
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ reference: string }> };

export async function GET(request: Request, { params }: Params) {
  /* Généreux mais borné : la page interroge toutes les cinq secondes pendant
     que le client paie sur son téléphone. Trop strict, elle cesserait de voir
     arriver la confirmation. */
  const limit = rateLimit(clientKey(request, "payment-status"), 120, 300);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const { reference } = await params;
  let booking = await findBookingByReference(reference);
  if (!booking) return NextResponse.json({ error: "not_found" }, { status: 404 });

  /* Filet de sécurité du webhook : tant que le paiement n'est pas constaté,
     on demande directement au fournisseur. Bornée à un appel toutes les
     8 secondes par réservation, quel que soit le nombre d'onglets ouverts. */
  if (booking.payment.status !== "PAID") {
    const reconciled = await reconcilePayment(booking).catch(() => null);
    if (reconciled?.checked) booking = reconciled.booking;
  }

  return NextResponse.json(
    {
      payment: booking.payment.status,
      booking: booking.status,
      expiresAt: booking.payment.instructions?.expiresAt ?? null,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request, { params }: Params) {
  const crossSite = rejectCrossSite(request);
  if (crossSite) return crossSite;

  const limit = rateLimit(clientKey(request, "payment-retry"), 6, 600);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const { reference } = await params;
  const booking = await findBookingByReference(reference);
  if (!booking) return NextResponse.json({ error: "not_found" }, { status: 404 });

  if (booking.payment.status === "PAID") {
    // Déjà réglé : la page n'a plus qu'à emmener le client vers sa confirmation.
    return NextResponse.json({ error: "already_paid" }, { status: 409 });
  }

  /* Réservation annulée — typiquement par expiration du paiement : la place a
     été remise à la vente et peut avoir été reprise. Relancer le règlement
     vendrait un créneau qui n'est peut-être plus libre ; le client doit repasser
     par le tunnel, qui revérifie la disponibilité. */
  if (booking.status === "CANCELLED" || booking.status === "COMPLETED") {
    return NextResponse.json({ error: "booking_closed" }, { status: 409 });
  }

  const provider = getPaymentProvider(booking.payment.method);
  if (!provider?.requiresCheckout) {
    return NextResponse.json({ error: "no_online_payment" }, { status: 400 });
  }

  const activity = await findActivityById(booking.activityId);
  if (!activity) {
    return NextResponse.json({ error: "activity_not_found" }, { status: 409 });
  }

  const started = await startPayment(booking, activity);
  if (!started.ok) {
    return NextResponse.json({ error: "provider_error" }, { status: 502 });
  }

  return NextResponse.json(
    {
      payment: started.booking.payment.status,
      instructions: started.booking.payment.instructions ?? null,
      checkoutQr: await checkoutQrDataUrl(
        started.booking.payment.instructions?.checkoutUrl,
      ),
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
