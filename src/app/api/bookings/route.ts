import { NextResponse } from "next/server";
import { createBookingSchema } from "@/features/booking/schema";
import { createBooking } from "@/features/booking/service";
import { rateLimit, clientKey } from "@/server/rate-limit";
import { BodyTooLargeError, readJson } from "@/server/body";
import { rejectCrossSite } from "@/server/origin";
import { defaultLocale, isLocale } from "@/i18n/config";
import type { Locale } from "@/types";

/**
 * POST /api/bookings — création d'une réservation.
 *
 * Chaîne de contrôle, dans cet ordre :
 *   1. limitation de débit (anti-abus),
 *   2. piège à robots (champ « website » qui doit rester vide),
 *   3. validation Zod intégrale — la validation du navigateur ne compte pas,
 *   4. revérification serveur du créneau et insertion atomique.
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const crossSite = rejectCrossSite(request);
  if (crossSite) return crossSite;

  const limit = rateLimit(clientKey(request, "booking"), 8, 300);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  let payload: unknown;
  try {
    payload = await readJson(request, 16_384);
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return NextResponse.json({ error: "payload_too_large" }, { status: 413 });
    }
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = createBookingSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_payload", issues: parsed.error.issues.map((i) => i.path.join(".")) },
      { status: 422 },
    );
  }

  // Champ leurre rempli : requête automatisée, on répond comme à une erreur
  // de validation ordinaire, sans indiquer la raison réelle.
  if (parsed.data.website) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 422 });
  }

  const headerLocale = request.headers.get("x-lrdl-locale") ?? defaultLocale;
  const locale: Locale = isLocale(headerLocale) ? headerLocale : defaultLocale;

  const result = await createBooking(parsed.data, locale);

  if (!result.ok) {
    return NextResponse.json({ error: result.reason }, { status: errorStatus(result.reason) });
  }

  return NextResponse.json(
    {
      reference: result.booking.reference,
      status: result.booking.status,
      /* Le client doit-il passer par la page de règlement ? L'URL n'est pas
         renvoyée ici : elle dépend de la langue, que le tunnel connaît déjà. */
      paymentRequired: result.paymentRequired,
    },
    { status: 201 },
  );
}

/**
 * Le code HTTP porte du sens pour l'interface : 409 signale un conflit à
 * reprendre en amont (créneau pris), 502 une panne côté fournisseur de
 * paiement, 400 une saisie à corriger. Les confondre priverait le tunnel de
 * la seule information qui lui dit à quelle étape renvoyer le client.
 */
function errorStatus(reason: string): number {
  switch (reason) {
    case "slot_unavailable":
      return 409;
    case "payment_provider_error":
      return 502;
    default:
      return 400;
  }
}
