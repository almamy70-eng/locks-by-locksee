import { Card } from "@/components/ui/Card";
import { RatingDisplay } from "@/components/ui/Rating";
import { formatDateShort } from "@/lib/date";
import type { Dictionary } from "@/i18n/types";
import type { Locale, Review } from "@/types";

/**
 * Carte d'avis.
 *
 * Seul le prénom est affiché — jamais le nom complet, ni l'e-mail.
 * La mention « réservation vérifiée » n'est pas décorative : un avis ne peut
 * exister qu'attaché à une réservation réelle (voir reviews.repository).
 */
export function ReviewCard({
  review,
  activityTitle,
  dict,
  locale,
}: {
  review: Review;
  activityTitle?: string;
  dict: Dictionary;
  locale: Locale;
}) {
  return (
    <Card as="article" className="flex h-full flex-col p-5 md:p-6">
      <RatingDisplay value={review.rating} outOfLabel={dict.reviews.ratingOf} />

      <blockquote className="mt-4 flex-1 text-body text-deep-700">
        <p>{review.comment}</p>
      </blockquote>

      <footer className="mt-5 flex items-center gap-3 border-t border-line pt-4">
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-full bg-clay-100 text-caption font-bold text-clay-700"
        >
          {review.authorFirstName.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-caption font-semibold text-deep-800">
            {review.authorFirstName}
          </p>
          <p className="truncate text-caption text-ink-muted">
            {activityTitle ? `${activityTitle} · ` : ""}
            {formatDateShort(review.createdAt.slice(0, 10), locale)}
          </p>
        </div>
        <span className="ml-auto shrink-0 rounded-full bg-status-confirmed-bg px-2.5 py-1 text-[0.6875rem] font-semibold text-status-confirmed">
          {dict.reviews.verified}
        </span>
      </footer>
    </Card>
  );
}
