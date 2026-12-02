import "server-only";

import { getSlot } from "@/features/availability/service";
import { findFormula } from "@/config/activities";
import { findHomeZone } from "@/config/home-visit";
import { getPaymentProvider } from "@/features/payments";
import { findTransaction, isUnitechConfigured } from "@/features/payments/unitech";
import {
  NotificationService,
  customerChannels,
} from "@/features/notifications/service";
import { renderTemplate } from "@/features/notifications/templates";
import { overlappingSeats } from "@/features/availability/overlap";
import { amountDueOnline, computeDeposit } from "@/features/booking/deposit";
import {
  listActiveBookings,
  createBookingAtomic,
  findBookingByPaymentReference,
  savePaymentIntent,
  settlePayment,
  updateBooking,
} from "@/server/repositories/bookings.repository";
import { logAdminAction } from "@/server/repositories/audit.repository";
import { findActivityById } from "@/server/repositories/activities.repository";
import { listCapacityOverrides } from "@/server/repositories/schedule.repository";
import { getDictionary } from "@/i18n";
import { siteConfig } from "@/config/site";
import { getSettings } from "@/server/repositories/settings.repository";
import { routes } from "@/config/routes";
import type {
  AdminBookingCreateInput,
  CreateBookingInput,
} from "@/features/booking/schema";
import type { Activity, ActivityFormula, Booking, Locale } from "@/types";

export type CreateBookingOutcome =
  | {
      ok: true;
      booking: Booking;
      /**
       * Le client doit-il être envoyé vers la page de règlement ?
       *
       * Faux pour un paiement sur place : la réservation est déjà confirmée,
       * il n'y a rien à payer en ligne.
       */
      paymentRequired: boolean;
    }
  | {
      ok: false;
      reason:
        | "activity_not_found"
        | "formula_not_found"
        /** Zone de déplacement inconnue. */
        | "zone_not_found"
        | "slot_unavailable"
        | "participants_out_of_range"
        | "payment_method_unavailable"
        /** Numéro non sénégalais sur un moyen qui l'exige (Wave). */
        | "payment_phone_not_eligible"
        /** Tarif absent : on ne peut pas encaisser un montant indéfini. */
        | "payment_amount_not_configured"
        /** Le fournisseur n'a pas pu créer la transaction. */
        | "payment_provider_error";
    };

/**
 * Total de la réservation.
 *
 * Le montant est TOUJOURS recalculé ici, à partir de la formule stockée côté
 * serveur. Le prix envoyé par le navigateur n'est jamais utilisé : c'est la
 * règle de base d'un tunnel de paiement.
 */
export function computeTotal(
  formula: ActivityFormula,
  participants: number,
): number {
  switch (formula.unit) {
    case "per_person":
      return formula.price * participants;
    case "per_group":
    case "per_vehicle":
    case "per_boat":
      return formula.price;
  }
}

/**
 * Création d'une réservation.
 *
 * Ordre volontaire des opérations :
 *   1. revalidation serveur du créneau (le client n'est jamais cru sur parole),
 *   2. insertion atomique avec contrôle de capacité,
 *   3. paiement,
 *   4. notifications — après coup, et sans pouvoir invalider la réservation.
 */
export async function createBooking(
  input: CreateBookingInput,
  requestLocale: Locale,
): Promise<CreateBookingOutcome> {
  const zone = input.homeVisit ? findHomeZone(input.homeVisit.zoneId) : null;
  if (input.homeVisit && !zone) return { ok: false, reason: "zone_not_found" };

  const found = await getSlot(
    input.activityId,
    input.date,
    input.time,
    input.formulaId,
    zone?.id ?? null,
  );
  if (!found) return { ok: false, reason: "activity_not_found" };

  const { activity, slot } = found;

  // La formule est revalidee cote serveur : le navigateur ne choisit qu un
  // identifiant, jamais un prix ni une duree.
  const formula = findFormula(activity, input.formulaId);
  if (!formula) return { ok: false, reason: "formula_not_found" };

  if (!slot.available) return { ok: false, reason: "slot_unavailable" };

  if (
    input.participants < activity.minParticipants ||
    input.participants > activity.maxParticipantsPerBooking
  ) {
    return { ok: false, reason: "participants_out_of_range" };
  }

  const provider = getPaymentProvider(input.paymentMethod);
  if (!provider || !provider.isConfigured()) {
    return { ok: false, reason: "payment_method_unavailable" };
  }

  // Frais de déplacement : ceux de la zone, jamais un montant du navigateur.
  const total = computeTotal(formula, input.participants) + (zone?.fee ?? 0);
  // En ligne, seul l'acompte est encaissé ; le reste se règle au salon.
  const deposit = provider.requiresCheckout ? computeDeposit(total) : null;
  const locale = input.customer.locale ?? requestLocale;

  /* Éligibilité du moyen de paiement vérifiée AVANT toute écriture.
     Wave exige un numéro mobile sénégalais : contrôler après l'insertion
     laisserait derrière soi une réservation en attente d'un paiement
     impossible, qui bloquerait une place sans jamais aboutir. */
  const eligibility = provider.checkEligibility({
    amount: deposit ?? total,
    currency: "XOF",
    customerPhone: input.customer.phone,
    customerEmail: input.customer.email,
    description: "",
    locale,
  });

  if (!eligibility.ok) {
    return { ok: false, reason: eligibilityReason(eligibility.reason) };
  }

  const created = await createBookingAtomic(
    {
      activityId: activity.id,
      formulaId: formula.id,
      date: input.date,
      time: input.time,
      // Figée à la réservation : changer la grille ne déplace pas un rendez-vous pris.
      durationMinutes: formula.durationMinutes,
      homeVisit:
        zone && input.homeVisit
          ? {
              zoneId: zone.id,
              zoneLabel: zone.label,
              address: input.homeVisit.address,
              fee: zone.fee,
              travelMinutes: zone.travelMinutes,
            }
          : null,
      participants: input.participants,
      options: input.options.map((o) => ({
        id: o.id,
        quantity: o.quantity,
        unitPrice: null, // les options n'ont pas de tarif tant qu'il n'est pas fourni
      })),
      customer: { ...input.customer, locale },
      /* Toujours « à valider » : c'est Locksee qui confirme chaque rendez-vous
         depuis l'administration (une pose dépend des cheveux de la cliente).
         Le créneau est bloqué dès maintenant. */
      status: "PENDING",
      payment: {
        method: input.paymentMethod,
        status: "UNPAID",
        amount: total,
        deposit,
      },
      source: "web",
    },
    slot.capacity,
  );

  if (!created.ok) return { ok: false, reason: "slot_unavailable" };

  let booking = created.booking;

  if (provider.requiresCheckout) {
    const started = await startPayment(booking, activity);

    /* Transaction impossible à créer : la réservation est annulée sur-le-champ
       plutôt que laissée en attente. Elle bloquerait une place pour un
       paiement qui ne viendra jamais, et le client ignorerait pourquoi rien
       ne se passe. Il revient au choix du moyen de paiement, formulaire
       intact. */
    if (!started.ok) {
      await updateBooking(booking.id, { status: "CANCELLED" });
      return { ok: false, reason: "payment_provider_error" };
    }

    booking = started.booking;
  }

  /* Jamais « confirmé » à ce stade : c'est Locksee qui confirme. Paiement en
     ligne : la cliente reçoit le lien pour régler son acompte, puis un
     « demande reçue » quand le webhook le constate. Paiement au salon :
     « demande reçue » tout de suite. Locksee est prévenue dans tous les cas. */
  await sendBookingNotifications(booking, activity, {
    customerTemplate: provider.requiresCheckout
      ? "booking_payment_pending"
      : "booking_received",
  });

  return { ok: true, booking, paymentRequired: provider.requiresCheckout };
}

function eligibilityReason(
  reason: "not_configured" | "amount_not_configured" | "phone_not_eligible",
): Extract<CreateBookingOutcome, { ok: false }>["reason"] {
  switch (reason) {
    case "phone_not_eligible":
      return "payment_phone_not_eligible";
    case "amount_not_configured":
      return "payment_amount_not_configured";
    case "not_configured":
      return "payment_method_unavailable";
  }
}

/* ========================================================================== */
/*  PAIEMENT EN LIGNE                                                          */
/* ========================================================================== */

export type StartPaymentOutcome =
  | { ok: true; booking: Booking }
  | { ok: false; error: string };

/**
 * Crée la transaction chez le fournisseur et la rattache à la réservation.
 *
 * Partagé entre la création de réservation et la relance depuis la page de
 * paiement : un QR Orange Money expire en cinq minutes, et le client qui
 * revient doit pouvoir en demander un nouveau sans recommencer sa réservation.
 *
 * L'enregistrement de la référence fournisseur n'est pas accessoire : c'est la
 * seule clé qui permettra au webhook de désigner cette réservation.
 */
export async function startPayment(
  booking: Booking,
  activity: Activity,
): Promise<StartPaymentOutcome> {
  const provider = getPaymentProvider(booking.payment.method);
  if (!provider || !provider.isConfigured()) {
    return { ok: false, error: "payment_method_unavailable" };
  }

  const payment = await provider.createPayment({
    bookingReference: booking.reference,
    amount: amountDueOnline(booking.payment),
    currency: "XOF",
    customerPhone: booking.customer.phone,
    customerEmail: booking.customer.email,
    description: `${siteConfig.name} — ${activity.slug} ${booking.date} ${booking.time}`,
    locale: booking.customer.locale,
  });

  if (payment.status === "FAILED") {
    /* Tracé dans le journal : un échec répété signale une clé révoquée ou un
       compte marchand suspendu, que seul le propriétaire peut débloquer. */
    await logAdminAction({
      actor: "système",
      action: "payment.start_failed",
      target: booking.reference,
      details: {
        method: booking.payment.method,
        error: payment.error ?? "unknown",
        ...(payment.detail ? { detail: payment.detail } : {}),
      },
    });
    return { ok: false, error: payment.error ?? "payment_failed" };
  }

  const saved = await savePaymentIntent(booking.id, {
    status: payment.status,
    ...(payment.providerReference ? { reference: payment.providerReference } : {}),
    ...(payment.providerTransactionId
      ? { providerTransactionId: payment.providerTransactionId }
      : {}),
    ...(payment.instructions ? { instructions: payment.instructions } : {}),
  });

  return saved ? { ok: true, booking: saved } : { ok: false, error: "booking_not_found" };
}

/** Les trois événements de paiement qui concernent une réservation. */
export type PaymentEventKind = "completed" | "failed" | "expired";

export type PaymentEventOutcome =
  | { ok: false; reason: "booking_not_found" | "amount_mismatch" }
  /** `applied: false` = événement rejoué ou dépassé, aucune écriture. */
  | { ok: true; applied: boolean; booking: Booking };

/**
 * Applique un événement de paiement annoncé par le fournisseur.
 *
 * Appelé exclusivement depuis le webhook, après vérification de la signature.
 * C'est le SEUL chemin qui fait passer un paiement à « réglé » : une page de
 * retour client ne prouve rien, elle peut être ouverte à la main.
 *
 * Correspondance des événements, et pourquoi :
 *
 *   completed -> paiement PAID, réservation CONFIRMED, confirmation envoyée ;
 *   failed    -> paiement FAILED, réservation laissée EN ATTENTE. Le client
 *                peut relancer, et le propriétaire voit une demande à rappeler
 *                plutôt qu'une réservation disparue ;
 *   expired   -> paiement FAILED et réservation ANNULÉE. Personne n'est venu
 *                au bout : la place doit retourner à la vente, sinon un
 *                abandon suffirait à bloquer un départ.
 */
export async function applyPaymentEvent(input: {
  /** Référence de la transaction chez le fournisseur. */
  reference: string;
  kind: PaymentEventKind;
  eventAt: string;
  providerTransactionId?: string;
  /** Montant annoncé par le fournisseur, en FCFA, s'il est fourni. */
  amount?: number | null;
}): Promise<PaymentEventOutcome> {
  const booking = await findBookingByPaymentReference(input.reference);
  if (!booking) return { ok: false, reason: "booking_not_found" };

  /* Contrôle du montant sur les seuls encaissements. Un webhook authentique
     annonçant une somme différente de celle attendue n'est pas un paiement
     valide : on refuse de confirmer, et on le signale au propriétaire plutôt
     que de choisir à sa place. */
  const expected = amountDueOnline(booking.payment);
  if (
    input.kind === "completed" &&
    typeof input.amount === "number" &&
    expected !== null &&
    input.amount !== expected
  ) {
    await logAdminAction({
      actor: "système",
      action: "payment.amount_mismatch",
      target: booking.reference,
      details: { expected, received: input.amount },
    });
    return { ok: false, reason: "amount_mismatch" };
  }

  /* Acompte reçu : le rendez-vous reste « à valider », c'est Locksee qui le
     confirme. Seule l'expiration change le statut : le créneau est libéré. */
  const settlement = await settlePayment(booking.id, {
    paymentStatus: input.kind === "completed" ? "PAID" : "FAILED",
    ...(input.kind === "expired" ? { bookingStatus: "CANCELLED" as const } : {}),
    eventAt: input.eventAt,
    ...(input.providerTransactionId
      ? { providerTransactionId: input.providerTransactionId }
      : {}),
    clearInstructions: true,
  });

  if (!settlement.ok) return { ok: false, reason: "booking_not_found" };

  if (settlement.applied) {
    await logAdminAction({
      actor: "système",
      action: `payment.${input.kind}`,
      target: booking.reference,
      details: {
        method: booking.payment.method,
        amount: booking.payment.amount,
        ...(input.providerTransactionId
          ? { transaction: input.providerTransactionId }
          : {}),
      },
    });
  }

  /* Paiement encaissé sur une réservation déjà annulée (expiration, ou
     annulation manuelle) : l'argent est là, mais la place a pu être revendue.
     Rien n'est décidé automatiquement ; le propriétaire doit le voir. */
  if (
    settlement.applied &&
    input.kind === "completed" &&
    settlement.booking.status === "CANCELLED"
  ) {
    await logAdminAction({
      actor: "système",
      action: "payment.paid_after_cancel",
      target: booking.reference,
      details: { method: booking.payment.method, amount: booking.payment.amount },
    });
    return { ok: true, applied: true, booking: settlement.booking };
  }

  /* La confirmation ne part qu'à la PREMIÈRE application de l'événement.
     C'est ce qui garantit qu'un webhook livré trois fois — cela arrive —
     n'envoie pas trois confirmations au client. */
  if (settlement.applied && input.kind === "completed") {
    const activity = await findActivityById(settlement.booking.activityId);
    if (activity) {
      /* Le propriétaire reçoit aussi un « Paiement reçu » : c'est la seule
         nouvelle qui change quelque chose pour lui depuis la demande. */
      await sendBookingNotifications(settlement.booking, activity, {
        notifyCustomer: true,
        notifyOwner: true,
        customerTemplate: "booking_received",
      });
    }
  }

  return { ok: true, applied: settlement.applied, booking: settlement.booking };
}

/* ========================================================================== */
/*  RAPPROCHEMENT — filet de sécurité du webhook                               */
/* ========================================================================== */

/** Statuts Unitech qui valent encaissement, échec ou expiration. */
const PROVIDER_STATUS: Record<string, PaymentEventKind> = {
  completed: "completed",
  success: "completed",
  successful: "completed",
  paid: "completed",
  failed: "failed",
  cancelled: "failed",
  canceled: "failed",
  expired: "expired",
};

/** Dernière interrogation par réservation : borne les appels au fournisseur. */
const lastReconcile = new Map<string, number>();
const RECONCILE_MIN_INTERVAL_MS = 8_000;

export type ReconcileOutcome =
  | { checked: false; reason: "not_needed" | "throttled" | "no_reference" }
  | { checked: true; providerStatus: string | null; booking: Booking };

/**
 * Interroge directement le fournisseur sur l'état d'un paiement en attente.
 *
 * Le webhook reste la voie normale. Mais s'il n'arrive pas — abonnement perdu,
 * livraison ratée, hébergeur en redémarrage —, le client qui a payé resterait
 * bloqué sur « en attente », sans confirmation ni e-mail. C'est exactement ce
 * qui s'est produit lors de la recette du 11 novembre 2026.
 *
 * Appelée par la page de paiement (pendant que le client attend) et par la
 * tâche planifiée horaire (quand il a fermé l'onglet). Le statut appliqué vient
 * de l'API du fournisseur, lue par notre serveur avec notre clé : le
 * navigateur ne fait que déclencher la vérification, il n'en fournit aucun
 * élément. Le montant est recoupé comme pour le webhook, et l'écriture passe
 * par `applyPaymentEvent` : mêmes garanties d'idempotence — un webhook arrivé
 * entre-temps n'entraîne pas une seconde confirmation.
 */
export async function reconcilePayment(
  booking: Booking,
  options: { force?: boolean } = {},
): Promise<ReconcileOutcome> {
  const provider = getPaymentProvider(booking.payment.method);
  if (
    !provider?.requiresCheckout ||
    !isUnitechConfigured() ||
    booking.payment.status === "PAID" ||
    booking.payment.status === "REFUNDED"
  ) {
    return { checked: false, reason: "not_needed" };
  }

  const reference = booking.payment.reference;
  if (!reference) return { checked: false, reason: "no_reference" };

  const now = Date.now();
  const last = lastReconcile.get(booking.id) ?? 0;
  if (!options.force && now - last < RECONCILE_MIN_INTERVAL_MS) {
    return { checked: false, reason: "throttled" };
  }
  lastReconcile.set(booking.id, now);
  if (lastReconcile.size > 500) {
    for (const [id, at] of lastReconcile) {
      if (now - at > 10 * 60_000) lastReconcile.delete(id);
    }
  }

  const found = await findTransaction(reference);
  if (!found.ok || !found.data) {
    return { checked: true, providerStatus: null, booking };
  }

  const kind = PROVIDER_STATUS[found.data.status];
  /* Seul l'encaissement est appliqué par cette voie. Un échec ou une
     expiration lus ici laisseraient le client relancer de toute façon ; les
     appliquer risquerait d'annuler une place sur un statut intermédiaire. */
  if (kind !== "completed") {
    return { checked: true, providerStatus: found.data.status, booking };
  }

  const applied = await applyPaymentEvent({
    reference,
    kind,
    eventAt: found.data.updatedAt ?? new Date().toISOString(),
    amount: found.data.amount,
  });

  if (applied.ok && applied.applied) {
    await logAdminAction({
      actor: "système",
      action: "payment.reconciled",
      target: booking.reference,
      details: {
        method: booking.payment.method,
        amount: found.data.amount,
        source: "lecture directe Unitech (webhook non reçu)",
      },
    });
  }

  return {
    checked: true,
    providerStatus: found.data.status,
    booking: applied.ok ? applied.booking : booking,
  };
}

/**
 * Notifications client + propriétaire. Les erreurs sont tracées, jamais
 * propagées : une confirmation qui ne part pas n'annule pas une réservation.
 *
 * Paiement en ligne : à la création, la cliente reçoit le lien pour régler son
 * acompte ; une fois l'acompte constaté, « demande reçue », et Locksee
 * « acompte reçu, à valider ». Au salon : « demande reçue » tout de suite.
 * « Confirmé » ne part que lorsque Locksee confirme dans l'administration
 * (notifyStatusChange).
 */
export async function sendBookingNotifications(
  booking: Booking,
  activity: Activity,
  options: {
    notifyCustomer?: boolean;
    notifyOwner?: boolean;
    customerTemplate?:
      | "booking_confirmed"
      | "booking_payment_pending"
      | "booking_received"
      | "booking_cancelled";
  } = {},
) {
  const notifyCustomer = options.notifyCustomer ?? true;
  const customerTemplate = options.customerTemplate ?? "booking_confirmed";
  const notifyOwner = options.notifyOwner ?? true;
  const locale = booking.customer.locale;
  const [dict, settings] = await Promise.all([getDictionary(locale), getSettings()]);
  const title =
    dict.activityContent[activity.slug as keyof typeof dict.activityContent]?.title ??
    activity.slug;

  /* Reservation telephonique sans e-mail : rien a envoyer au client. Le
     proprietaire, lui, est prevenu dans tous les cas. */
  if (notifyCustomer && booking.customer.email) {
    await NotificationService.dispatch(
      renderTemplate(customerTemplate, {
        booking,
        activityTitle: title,
        to: booking.customer.email,
        locale,
        address: settings.addressLine,
      phone: settings.phone,
      whatsapp: settings.whatsapp,
      contactEmail: settings.email,
        feedbackUrl: `${siteConfig.url}${routes.feedback(booking.feedbackToken)}`,
      }),
      { channels: customerChannels() },
    );
  }

  if (!notifyOwner) return;

  const ownerEmail = settings.email;
  await NotificationService.dispatch(
    renderTemplate("admin_new_booking", {
      booking,
      activityTitle: title,
      to: ownerEmail ?? "owner@local",
      locale: "fr",
      address: settings.addressLine,
      phone: settings.phone,
      whatsapp: settings.whatsapp,
      contactEmail: settings.email,
    }),
    { channels: customerChannels() },
  );
}

/**
 * Demande d'avis après l'activité.
 * Déclenchée par l'admin ou par une tâche planifiée (voir docs/NOTIFICATIONS.md) —
 * jamais avant la fin réelle de la sortie.
 */
export async function requestFeedback(
  booking: Booking,
  activity: Activity,
  options: { reminder?: boolean } = {},
): Promise<boolean> {
  if (!booking.customer.email) return false;

  const locale = booking.customer.locale;
  const [dict, settings] = await Promise.all([getDictionary(locale), getSettings()]);
  const title =
    dict.activityContent[activity.slug as keyof typeof dict.activityContent]?.title ??
    activity.slug;

  /* La valeur de retour compte : elle dit si un canal a VRAIMENT délivré.
     La tâche planifiée ne marque la demande comme envoyée que dans ce cas —
     sinon elle réessaiera au prochain passage, une fois l'e-mail configuré. */
  return NotificationService.dispatch(
    renderTemplate(options.reminder ? "feedback_reminder" : "feedback_request", {
      booking,
      activityTitle: title,
      to: booking.customer.email,
      locale,
      address: settings.addressLine,
      phone: settings.phone,
      whatsapp: settings.whatsapp,
      contactEmail: settings.email,
      feedbackUrl: `${siteConfig.url}${routes.feedback(booking.feedbackToken)}`,
      /* Renseigné depuis l'administration. Tant qu'il est vide, les messages
         partent sans lien Google plutôt qu'avec une URL devinée. */
      googleReviewUrl: settings.googleReviewUrl,
    }),
    { channels: customerChannels() },
  );
}

/**
 * Rappel de la veille, ou relance de resserrage — choisis par la tâche
 * planifiée (features/reminders/select.ts). Même contrat que requestFeedback :
 * vrai seulement si un canal a réellement délivré, pour ne marquer comme
 * envoyé que ce qui l'est.
 */
export async function sendReminder(
  kind: "day_before" | "retwist",
  booking: Booking,
  activity: Activity,
): Promise<boolean> {
  if (!booking.customer.email) return false;

  const locale = booking.customer.locale;
  const [dict, settings] = await Promise.all([getDictionary(locale), getSettings()]);
  const title =
    dict.activityContent[activity.slug as keyof typeof dict.activityContent]?.title ??
    activity.slug;

  return NotificationService.dispatch(
    renderTemplate(kind === "day_before" ? "booking_reminder" : "retwist_reminder", {
      booking,
      activityTitle: title,
      to: booking.customer.email,
      locale,
      address: settings.addressLine,
      phone: settings.phone,
      whatsapp: settings.whatsapp,
      contactEmail: settings.email,
    }),
    { channels: customerChannels() },
  );
}

/**
 * Prévient la cliente quand Locksee confirme ou annule depuis l'administration.
 * Seules ces deux transitions écrivent à la cliente ; « terminé » ou un retour
 * « à valider » sont des gestes internes.
 */
export async function notifyStatusChange(before: Booking, after: Booking): Promise<void> {
  const template =
    before.status === "PENDING" && after.status === "CONFIRMED"
      ? "booking_confirmed"
      : before.status !== "CANCELLED" && after.status === "CANCELLED"
        ? "booking_cancelled"
        : null;
  if (!template || !after.customer.email) return;

  const activity = await findActivityById(after.activityId);
  if (!activity) return;
  await sendBookingNotifications(after, activity, {
    notifyOwner: false,
    customerTemplate: template,
  });
}

/* ========================================================================== */
/*  RÉSERVATION SAISIE PAR L'ADMINISTRATION                                    */
/* ========================================================================== */

export type AdminBookingOutcome =
  | { ok: true; booking: Booking; overbooked: boolean }
  | {
      ok: false;
      reason:
        | "activity_not_found"
        | "formula_not_found"
        | "unknown_slot_time"
        | "participants_out_of_range"
        | "slot_full";
      /** Places encore libres, pour proposer le dépassement en connaissance de cause. */
      remaining?: number;
    };

/**
 * Enregistre une réservation reçue par téléphone, WhatsApp ou sur place.
 *
 * Sans cette saisie, la disponibilité affichée en ligne serait fausse : la
 * majorité des demandes arrivent par téléphone, et un créneau déjà complet
 * continuerait d'être vendu sur le site.
 *
 * Deux règles conservées telles quelles depuis le tunnel public :
 *   - le montant est recalculé côté serveur à partir de la formule ;
 *   - l'insertion reste atomique, donc jamais en concurrence avec le web.
 *
 * Une seule règle assouplie : la capacité peut être dépassée, à condition que
 * ce soit demandé explicitement. Le propriétaire connaît son parc mieux que la
 * base de données ; l'interdire le renverrait à son carnet papier.
 */
export async function createAdminBooking(
  input: AdminBookingCreateInput,
): Promise<AdminBookingOutcome> {
  const activity = await findActivityById(input.activityId);
  if (!activity) return { ok: false, reason: "activity_not_found" };

  const formula = findFormula(activity, input.formulaId);
  if (!formula) return { ok: false, reason: "formula_not_found" };

  /* Les horaires de départ restent la seule source de vérité : un départ
     exceptionnel s'ajoute dans la fiche activité, pas ici. Sinon la
     réservation deviendrait invisible dans le calcul de disponibilité. */
  if (!activity.slotTimes.includes(input.time)) {
    return { ok: false, reason: "unknown_slot_time" };
  }

  /* `maxParticipantsPerBooking` borne les commandes EN LIGNE, pour qu'un
     inconnu ne bloque pas un depart entier depuis le site. Au telephone, cette
     limite n'a pas de sens : un groupe de dix qui appelle est un seul client.
     Seul le plancher operationnel (une pirogue ne part pas a une personne)
     reste applique ; le plafond reel, c'est la capacite du creneau, verifiee
     juste apres. */
  if (input.participants < activity.minParticipants) {
    return { ok: false, reason: "participants_out_of_range" };
  }

  const [overrides, sameDay] = await Promise.all([
    listCapacityOverrides(input.activityId, input.date, input.date),
    listActiveBookings(input.date, input.date),
  ]);
  const taken = overlappingSeats(sameDay, input.date, input.time, formula.durationMinutes);

  const override = overrides.find((o) => o.time === input.time);
  const capacity = override ? override.capacity : activity.capacityPerSlot;
  const remaining = Math.max(0, capacity - taken);
  const overbooked = input.participants > remaining;

  if (overbooked && !input.allowOverbooking) {
    return { ok: false, reason: "slot_full", remaining };
  }

  const total = computeTotal(formula, input.participants);

  const created = await createBookingAtomic(
    {
      activityId: activity.id,
      formulaId: formula.id,
      date: input.date,
      time: input.time,
      durationMinutes: formula.durationMinutes,
      participants: input.participants,
      options: [],
      customer: {
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone,
        country: input.country,
        locale: input.locale,
        notes: input.notes || undefined,
      },
      status: input.status,
      payment: {
        method: input.paymentMethod,
        status: input.paymentStatus,
        amount: total,
      },
      source: "admin",
    },
    /* Le dépassement validé lève le plafond pour CETTE insertion seulement :
       le contrôle atomique reste actif pour toutes les autres. */
    input.allowOverbooking ? taken + input.participants : capacity,
  );

  if (!created.ok) return { ok: false, reason: "slot_full", remaining };

  const booking = created.booking;

  if (input.notifyCustomer && booking.customer.email) {
    await sendBookingNotifications(booking, activity);
  }

  return { ok: true, booking, overbooked };
}
