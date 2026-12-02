import "server-only";

import { randomUUID, randomBytes } from "node:crypto";
import { mutateDatabase, readDatabase } from "@/server/db/store";
import { bookingMinutes, overlappingSeats, travelMinutes } from "@/features/availability/overlap";
import type {
  Booking,
  BookingStatus,
  PaymentInstructions,
  PaymentStatus,
} from "@/types";

/** Référence lisible communiquée au client : LBL-A7K3P9. */
export function generateReference(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans I, O, 0, 1
  const bytes = randomBytes(6);
  let out = "";
  for (const byte of bytes) out += alphabet[byte % alphabet.length];
  return `LBL-${out}`;
}

export function generateFeedbackToken(): string {
  return randomBytes(24).toString("base64url");
}

export async function listBookings(filter?: {
  status?: BookingStatus;
  activityId?: string;
  fromDate?: string;
  toDate?: string;
}): Promise<Booking[]> {
  const db = await readDatabase();
  return db.bookings
    .filter((b) => (filter?.status ? b.status === filter.status : true))
    .filter((b) => (filter?.activityId ? b.activityId === filter.activityId : true))
    .filter((b) => (filter?.fromDate ? b.date >= filter.fromDate : true))
    .filter((b) => (filter?.toDate ? b.date <= filter.toDate : true))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

export async function findBookingByReference(
  reference: string,
): Promise<Booking | null> {
  const db = await readDatabase();
  return db.bookings.find((b) => b.reference === reference) ?? null;
}

export async function findBookingById(id: string): Promise<Booking | null> {
  const db = await readDatabase();
  return db.bookings.find((b) => b.id === id) ?? null;
}

/**
 * Recherche par référence de transaction du fournisseur de paiement.
 *
 * C'est l'unique point d'entrée du webhook : Wave génère sa propre référence
 * et n'accepte pas la nôtre, le rapprochement ne peut donc pas se faire sur la
 * référence de réservation.
 *
 * Le repli sur la référence de réservation couvre Orange Money, à qui nous
 * fournissons la nôtre : si l'enregistrement de la référence fournisseur a
 * échoué entre la création et le webhook, le paiement reste rattachable.
 */
export async function findBookingByPaymentReference(
  reference: string,
): Promise<Booking | null> {
  const db = await readDatabase();
  return (
    db.bookings.find((b) => b.payment.reference === reference) ??
    db.bookings.find((b) => b.reference === reference) ??
    null
  );
}

export async function findBookingByFeedbackToken(
  token: string,
): Promise<Booking | null> {
  const db = await readDatabase();
  return db.bookings.find((b) => b.feedbackToken === token) ?? null;
}

/**
 * Rendez-vous non annulés d'une plage, TOUTES prestations confondues : l'agenda
 * est celui d'une seule locticienne (voir features/availability/overlap.ts).
 */
export async function listActiveBookings(
  fromDate: string,
  toDate: string,
): Promise<Booking[]> {
  const db = await readDatabase();
  return db.bookings.filter(
    (b) => b.status !== "CANCELLED" && b.date >= fromDate && b.date <= toDate,
  );
}

export type NewBookingInput = Omit<
  Booking,
  "id" | "reference" | "feedbackToken" | "createdAt" | "updatedAt"
>;

/**
 * Insère la réservation en vérifiant l'agenda DANS la même mutation atomique :
 * deux requêtes simultanées ne peuvent pas obtenir des créneaux qui se
 * chevauchent, même pour deux prestations différentes.
 */
export async function createBookingAtomic(
  input: NewBookingInput,
  capacityForSlot: number,
): Promise<{ ok: true; booking: Booking } | { ok: false; reason: "slot_full" }> {
  return mutateDatabase((db) => {
    const taken = overlappingSeats(
      db.bookings,
      input.date,
      input.time,
      bookingMinutes(input),
      travelMinutes(input),
    );

    if (taken + input.participants > capacityForSlot) {
      return { ok: false as const, reason: "slot_full" as const };
    }

    const now = new Date().toISOString();
    const booking: Booking = {
      ...input,
      id: randomUUID(),
      reference: generateReference(),
      feedbackToken: generateFeedbackToken(),
      createdAt: now,
      updatedAt: now,
    };
    db.bookings.push(booking);
    return { ok: true as const, booking };
  });
}

export async function updateBooking(
  id: string,
  patch: Partial<Pick<Booking, "status" | "date" | "time" | "participants">> & {
    paymentStatus?: Booking["payment"]["status"];
  },
): Promise<Booking | null> {
  return mutateDatabase((db) => {
    const booking = db.bookings.find((b) => b.id === id);
    if (!booking) return null;
    if (patch.status) booking.status = patch.status;
    if (patch.date) booking.date = patch.date;
    if (patch.time) booking.time = patch.time;
    if (patch.participants) booking.participants = patch.participants;
    if (patch.paymentStatus) booking.payment.status = patch.paymentStatus;
    booking.updatedAt = new Date().toISOString();
    return booking;
  });
}

/**
 * Marque une demande d'avis comme envoyée.
 *
 * Écrit dans la même mutation atomique que la lecture : deux exécutions
 * simultanées de la tâche planifiée ne peuvent pas envoyer deux fois le même
 * message. C'est la seule garantie qui protège le client du harcèlement.
 */
/** Horodate un rappel : e-mail de la veille, e-mail de resserrage, ou relance WhatsApp manuelle. */
export async function markReminderSent(
  id: string,
  kind: "day_before" | "retwist" | "whatsapp",
): Promise<boolean> {
  return mutateDatabase((db) => {
    const booking = db.bookings.find((b) => b.id === id);
    if (!booking) return false;
    const now = new Date().toISOString();
    if (kind === "day_before") booking.reminderSentAt = now;
    else if (kind === "retwist") booking.retwistReminderAt = now;
    else booking.whatsappRelanceAt = now;
    booking.updatedAt = now;
    return true;
  });
}

export async function markFeedbackSent(
  id: string,
  kind: "request" | "reminder",
): Promise<boolean> {
  return mutateDatabase((db) => {
    const booking = db.bookings.find((b) => b.id === id);
    if (!booking) return false;

    const now = new Date().toISOString();
    if (kind === "request") booking.feedbackRequestedAt = now;
    else booking.feedbackReminderAt = now;

    booking.updatedAt = now;
    return true;
  });
}

/* ========================================================================== */
/*  PAIEMENT                                                                   */
/* ========================================================================== */

export interface PaymentIntentRecord {
  status: PaymentStatus;
  reference?: string;
  providerTransactionId?: string;
  instructions?: PaymentInstructions;
}

/**
 * Enregistre la transaction créée chez le fournisseur.
 *
 * Écriture indispensable, et pas un simple confort : sans la référence
 * fournisseur persistée, le webhook de confirmation arriverait sans pouvoir
 * désigner la réservation qu'il règle.
 *
 * Un paiement déjà réglé n'est jamais écrasé : si le webhook de confirmation
 * est plus rapide que notre propre écriture — cela arrive —, c'est lui qui a
 * raison.
 */
export async function savePaymentIntent(
  bookingId: string,
  record: PaymentIntentRecord,
): Promise<Booking | null> {
  return mutateDatabase((db) => {
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) return null;
    if (booking.payment.status === "PAID") return booking;

    booking.payment.status = record.status;
    if (record.reference) booking.payment.reference = record.reference;
    if (record.providerTransactionId) {
      booking.payment.providerTransactionId = record.providerTransactionId;
    }
    booking.payment.instructions = record.instructions;
    booking.updatedAt = new Date().toISOString();
    return booking;
  });
}

export type SettlementOutcome =
  | { ok: false; reason: "not_found" }
  /** Déjà dans cet état : webhook rejoué, aucune écriture, aucun message. */
  | { ok: true; booking: Booking; applied: false }
  | { ok: true; booking: Booking; applied: true };

/**
 * Applique le résultat d'un paiement annoncé par le fournisseur.
 *
 * Trois protections, toutes nécessaires parce qu'un webhook peut être livré
 * plusieurs fois, en retard, et dans le désordre :
 *
 *   1. un paiement déjà `PAID` n'est jamais rétrogradé ;
 *   2. un événement antérieur au dernier traité est ignoré ;
 *   3. un événement qui ne change rien renvoie `applied: false`, ce qui évite
 *      au service d'envoyer deux fois la confirmation au client.
 *
 * La lecture et l'écriture ont lieu dans la MÊME mutation atomique : deux
 * livraisons simultanées ne peuvent pas passer toutes les deux.
 */
export async function settlePayment(
  bookingId: string,
  outcome: {
    paymentStatus: PaymentStatus;
    bookingStatus?: BookingStatus;
    eventAt: string;
    providerTransactionId?: string;
    /** Les consignes de paiement n'ont plus d'objet une fois le sort scellé. */
    clearInstructions?: boolean;
  },
): Promise<SettlementOutcome> {
  return mutateDatabase((db) => {
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) return { ok: false as const, reason: "not_found" as const };

    const settledAt = booking.payment.settledAt;
    if (settledAt && settledAt > outcome.eventAt) {
      return { ok: true as const, booking, applied: false as const };
    }

    const alreadyPaid = booking.payment.status === "PAID";
    if (alreadyPaid && outcome.paymentStatus !== "REFUNDED") {
      return { ok: true as const, booking, applied: false as const };
    }

    if (booking.payment.status === outcome.paymentStatus && settledAt) {
      return { ok: true as const, booking, applied: false as const };
    }

    booking.payment.status = outcome.paymentStatus;
    booking.payment.settledAt = outcome.eventAt;
    if (outcome.providerTransactionId) {
      booking.payment.providerTransactionId = outcome.providerTransactionId;
    }
    if (outcome.clearInstructions) booking.payment.instructions = undefined;
    /* Le statut de la réservation ne bouge que depuis « en attente ». Une
       réservation déjà terminée ne redevient pas « confirmée », et une
       réservation annulée — place remise à la vente — n'est pas ressuscitée
       en silence : c'est au propriétaire de trancher (voir le journal). */
    if (outcome.bookingStatus && booking.status === "PENDING") {
      booking.status = outcome.bookingStatus;
    }
    booking.updatedAt = new Date().toISOString();

    return { ok: true as const, booking, applied: true as const };
  });
}
