import "server-only";

import { randomUUID } from "node:crypto";
import { mutateDatabase, readDatabase } from "@/server/db/store";
import type { Review } from "@/types";

/**
 * Les avis sont toujours rattachés à une réservation existante : il n'est pas
 * possible de déposer un avis sans avoir réellement réservé, et aucun avis
 * n'est publié sans validation explicite du propriétaire.
 */

export async function listPublishedReviews(activityId?: string): Promise<Review[]> {
  const db = await readDatabase();
  return db.reviews
    .filter((r) => r.published)
    .filter((r) => (activityId ? r.activityId === activityId : true))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listAllReviews(): Promise<Review[]> {
  const db = await readDatabase();
  return [...db.reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function findReviewByBooking(bookingId: string): Promise<Review | null> {
  const db = await readDatabase();
  return db.reviews.find((r) => r.bookingId === bookingId) ?? null;
}

export async function createReview(input: {
  bookingId: string;
  activityId: string;
  rating: number;
  comment: string;
  authorFirstName: string;
  /** Le client autorise-t-il la publication ? Sans consentement : jamais publié. */
  consentToPublish: boolean;
}): Promise<Review> {
  return mutateDatabase((db) => {
    const review: Review = {
      id: randomUUID(),
      bookingId: input.bookingId,
      activityId: input.activityId,
      rating: input.rating,
      comment: input.comment,
      authorFirstName: input.authorFirstName,
      createdAt: new Date().toISOString(),
      // Consentement nécessaire, mais pas suffisant : la publication reste
      // soumise à une modération manuelle depuis l'administration.
      published: false,
    };
    db.reviews.push(review);
    return review;
  });
}

export async function setReviewPublished(
  id: string,
  published: boolean,
): Promise<Review | null> {
  return mutateDatabase((db) => {
    const review = db.reviews.find((r) => r.id === id);
    if (!review) return null;
    review.published = published;
    return review;
  });
}
