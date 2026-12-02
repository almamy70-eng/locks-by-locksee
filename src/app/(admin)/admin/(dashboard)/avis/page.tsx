import { listAllReviews } from "@/server/repositories/reviews.repository";
import { findBookingById } from "@/server/repositories/bookings.repository";
import { activityTitleMap } from "@/features/admin/data";
import { AdminPageHeader, AdminSection } from "@/features/admin/components/AdminUI";
import {
  ReviewsModeration,
  type ReviewRow,
} from "@/features/admin/components/ReviewsModeration";

export const dynamic = "force-dynamic";

/**
 * Modération des avis.
 *
 * La référence de réservation est jointe à chaque avis : elle permet au
 * propriétaire de retrouver la sortie concernée avant de décider de publier.
 */
export default async function AdminReviewsPage() {
  const [reviews, titles] = await Promise.all([
    listAllReviews(),
    activityTitleMap(),
  ]);

  const rows: ReviewRow[] = await Promise.all(
    reviews.map(async (review) => {
      const booking = await findBookingById(review.bookingId);
      return {
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        authorFirstName: review.authorFirstName,
        createdAt: review.createdAt,
        published: review.published,
        activityTitle: titles.get(review.activityId) ?? review.activityId,
        bookingReference: booking?.reference ?? null,
      };
    }),
  );

  const waiting = rows.filter((row) => !row.published).length;

  return (
    <>
      <AdminPageHeader
        title="Avis"
        subtitle={
          waiting > 0
            ? `${waiting} avis en attente de votre validation`
            : "Tous les avis reçus ont été traités"
        }
      />

      <AdminSection>
        <ReviewsModeration reviews={rows} />
      </AdminSection>
    </>
  );
}
