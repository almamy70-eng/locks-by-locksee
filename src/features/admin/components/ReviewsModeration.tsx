"use client";

import { useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { RatingDisplay } from "@/components/ui/Rating";
import { EmptyState } from "@/components/ui/States";
import { Alert } from "@/components/ui/Feedback";
import { formatDateShort } from "@/lib/date";
import { setReviewPublishedAction } from "@/features/admin/actions";

/**
 * Modération des avis.
 *
 * Un avis reçu n'est JAMAIS publié automatiquement. Deux conditions cumulatives :
 * le client a consenti à la publication, et le propriétaire l'a validé ici.
 *
 * Le propriétaire ne peut pas modifier le texte d'un avis — seulement le
 * publier ou le retirer. Retoucher un avis client serait une falsification.
 */
export interface ReviewRow {
  id: string;
  rating: number;
  comment: string;
  authorFirstName: string;
  createdAt: string;
  published: boolean;
  activityTitle: string;
  bookingReference: string | null;
}

export function ReviewsModeration({ reviews }: { reviews: ReviewRow[] }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const toggle = (review: ReviewRow) => {
    setError(null);
    startTransition(async () => {
      const result = await setReviewPublishedAction(review.id, !review.published);
      if (!result.ok) {
        setError(
          result.error === "unauthorized"
            ? "Seul le propriétaire peut publier ou retirer un avis."
            : "L'opération a échoué. Réessayez.",
        );
      }
    });
  };

  if (reviews.length === 0) {
    return (
      <EmptyState
        title="Aucun avis"
        body="Les retours d'expérience apparaîtront ici dès que des clients auront répondu au lien envoyé après leur rendez-vous."
      />
    );
  }

  const waiting = reviews.filter((review) => !review.published);
  const published = reviews.filter((review) => review.published);

  return (
    <div className="space-y-8">
      {error ? (
        <p role="alert" className="text-caption font-medium text-status-cancelled">
          {error}
        </p>
      ) : null}

      <Alert tone="info">
        Un avis n&apos;apparaît sur le site que lorsque vous le publiez. Vous
        pouvez le retirer à tout moment. Le texte du client n&apos;est jamais
        modifiable.
      </Alert>

      <Group
        title={`À traiter (${waiting.length})`}
        reviews={waiting}
        pending={pending}
        onToggle={toggle}
        emptyLabel="Aucun avis en attente."
      />

      <Group
        title={`Publiés sur le site (${published.length})`}
        reviews={published}
        pending={pending}
        onToggle={toggle}
        emptyLabel="Aucun avis publié pour le moment."
      />
    </div>
  );
}

function Group({
  title,
  reviews,
  pending,
  onToggle,
  emptyLabel,
}: {
  title: string;
  reviews: ReviewRow[];
  pending: boolean;
  onToggle: (review: ReviewRow) => void;
  emptyLabel: string;
}) {
  return (
    <section>
      <h2 className="mb-3 text-h3">{title}</h2>

      {reviews.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-caption text-ink-muted">
          {emptyLabel}
        </p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {reviews.map((review) => (
            <li
              key={review.id}
              className="flex flex-col rounded-lg border border-line bg-surface p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <RatingDisplay value={review.rating} outOfLabel="sur 5" />
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-caption font-semibold",
                    review.published
                      ? "bg-status-confirmed-bg text-status-confirmed"
                      : "bg-status-pending-bg text-status-pending",
                  )}
                >
                  {review.published ? "Publié" : "En attente"}
                </span>
              </div>

              {review.comment ? (
                <blockquote className="mt-3 flex-1 text-body text-deep-700">
                  {review.comment}
                </blockquote>
              ) : (
                <p className="mt-3 flex-1 text-body text-ink-muted italic">
                  Note sans commentaire.
                </p>
              )}

              <p className="mt-4 text-caption text-ink-muted">
                {review.authorFirstName} · {review.activityTitle} ·{" "}
                {formatDateShort(review.createdAt.slice(0, 10), "fr")}
                {review.bookingReference ? (
                  <>
                    {" · "}
                    <span className="font-mono">{review.bookingReference}</span>
                  </>
                ) : null}
              </p>

              <div className="mt-4 border-t border-line pt-4">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => onToggle(review)}
                  className={cn(
                    "inline-flex h-10 items-center rounded-full border px-4 text-caption font-semibold transition-colors disabled:opacity-50",
                    review.published
                      ? "border-line-strong text-deep-700 hover:bg-deep-800/[0.06]"
                      : "border-status-confirmed/30 bg-status-confirmed-bg text-status-confirmed hover:bg-status-confirmed/15",
                  )}
                >
                  {review.published ? "Retirer du site" : "Publier sur le site"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
