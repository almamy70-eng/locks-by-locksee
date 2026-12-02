import { NextResponse } from "next/server";
import { feedbackSchema } from "@/features/booking/schema";
import { findBookingByFeedbackToken } from "@/server/repositories/bookings.repository";
import {
  createReview,
  findReviewByBooking,
} from "@/server/repositories/reviews.repository";
import { rateLimit, clientKey } from "@/server/rate-limit";
import { BodyTooLargeError, readJson } from "@/server/body";
import { rejectCrossSite } from "@/server/origin";

/**
 * POST /api/feedback/[token] — dépôt d'un retour d'expérience.
 *
 * Le jeton est opaque, propre à une réservation, et ne permet ni de lister ni
 * de modifier quoi que ce soit d'autre. Un seul avis par réservation.
 *
 * L'avis n'est jamais publié automatiquement : il attend une validation
 * explicite du propriétaire (voir reviews.repository.createReview).
 */
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const crossSite = rejectCrossSite(request);
  if (crossSite) return crossSite;

  const limit = rateLimit(clientKey(request, "feedback"), 10, 600);
  if (!limit.ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const { token } = await params;
  const booking = await findBookingByFeedbackToken(token);
  if (!booking) {
    return NextResponse.json({ error: "invalid_token" }, { status: 404 });
  }

  const existing = await findReviewByBooking(booking.id);
  if (existing) {
    return NextResponse.json({ error: "already_submitted" }, { status: 409 });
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

  const parsed = feedbackSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 422 });
  }

  await createReview({
    bookingId: booking.id,
    activityId: booking.activityId,
    rating: parsed.data.rating,
    comment: parsed.data.comment,
    authorFirstName: booking.customer.firstName,
    consentToPublish: parsed.data.consentToPublish,
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
