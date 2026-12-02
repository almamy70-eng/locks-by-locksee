import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  listBookings,
  markFeedbackSent,
  markReminderSent,
  updateBooking,
} from "@/server/repositories/bookings.repository";
import {
  findActivityById,
  listActivities,
} from "@/server/repositories/activities.repository";
import { findReviewByBooking } from "@/server/repositories/reviews.repository";
import { logAdminAction } from "@/server/repositories/audit.repository";
import { findFormula } from "@/config/activities";
import {
  reconcilePayment,
  requestFeedback,
  sendReminder,
} from "@/features/booking/service";
import {
  RETWIST_MAX_LATE_DAYS,
  dueDayBefore,
  dueRetwist,
} from "@/features/reminders/select";
import { addDaysISO, todayISO } from "@/lib/date";
import type { Booking } from "@/types";

/**
 * =============================================================================
 * TÂCHE PLANIFIÉE HORAIRE — avis et rappels
 * =============================================================================
 *
 * À appeler une fois par heure :
 *   curl -H "Authorization: Bearer $CRON_SECRET" https://…/api/cron/feedback
 *
 * Cinq choses à chaque passage :
 *   1. les rendez-vous terminés passent en « Terminée » ;
 *   2. les clients qui viennent de passer reçoivent une demande d'avis ;
 *   3. ceux qui n'ont pas répondu reçoivent UNE relance, puis plus rien ;
 *   4. les rendez-vous de demain reçoivent un rappel (dès 9 h la veille) ;
 *   5. les clientes qui l'ont accepté sont relancées quand leur resserrage
 *      arrive à échéance (features/reminders/select.ts).
 *
 * Les e-mails partent par Resend (EMAIL_API_KEY, EMAIL_FROM).
 *
 * Quatre garde-fous, chacun pour une raison vécue :
 *   - un envoi déjà effectué est horodaté : la tâche peut se rejouer sans
 *     jamais renvoyer le même message ;
 *   - rien n'est envoyé pour une sortie de plus de MAX_AGE_DAYS. Sans cela,
 *     la toute première exécution en production écrirait à des mois de
 *     clients d'un coup — c'est la meilleure façon d'être classé indésirable ;
 *   - un plafond par passage évite la même rafale ;
 *   - un client qui a déjà laissé son avis n'est plus sollicité.
 * =============================================================================
 */

export const dynamic = "force-dynamic";

/** Délai après la fin de la sortie. Le temps de rentrer. */
const DELAY_HOURS = 3;

/** Unique relance, si aucun avis n'est arrivé entre-temps. */
const REMINDER_DAYS = 3;

/** Au-delà, la sortie est trop ancienne pour qu'un message soit pertinent. */
const MAX_AGE_DAYS = 14;

/** Plafond d'envois par passage. */
const MAX_PER_RUN = 40;

/** Durée retenue quand la réservation ne porte pas de formule (ancienne saisie). */
const DEFAULT_DURATION_MINUTES = 120;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const header = request.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7) : header;

  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  // timingSafeEqual exige des longueurs égales : on la teste d'abord.
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Fin réelle de la sortie. Le Sénégal est à UTC+0 toute l'année. */
async function sessionEnd(booking: Booking): Promise<Date | null> {
  const start = new Date(`${booking.date}T${booking.time}:00.000Z`);
  if (Number.isNaN(start.getTime())) return null;

  const activity = await findActivityById(booking.activityId);
  const formula = activity ? findFormula(activity, booking.formulaId) : null;
  const minutes = formula?.durationMinutes ?? DEFAULT_DURATION_MINUTES;

  return new Date(start.getTime() + minutes * 60_000);
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  const today = todayISO();

  /* 0. Paiements en ligne restés « en attente » : on demande au fournisseur.
     C'est le filet du client qui a payé puis fermé son onglet alors que le
     webhook n'est jamais arrivé — sans lui, il ne recevrait jamais sa
     confirmation. Fenêtre de 48 h, plafond de 20 vérifications par passage. */
  const awaiting = (await listBookings({ status: "PENDING" }))
    .filter(
      (b) =>
        b.payment.method !== "on_site" &&
        b.payment.status !== "PAID" &&
        b.payment.reference &&
        now - new Date(b.createdAt).getTime() < 48 * 3_600_000,
    )
    .slice(0, 20);

  let reconciled = 0;
  for (const booking of awaiting) {
    const outcome = await reconcilePayment(booking, { force: true }).catch(() => null);
    if (outcome?.checked && outcome.booking.payment.status === "PAID") reconciled += 1;
  }

  /* On ne lit que la fenêtre utile plutôt que tout l'historique. */
  const bookings = await listBookings({
    fromDate: addDaysISO(today, -MAX_AGE_DAYS),
    toDate: today,
  });

  let completed = 0;
  let requests = 0;
  let reminders = 0;
  let sent = 0;

  for (const booking of bookings) {
    if (sent >= MAX_PER_RUN) break;
    if (booking.status === "CANCELLED") continue;

    const end = await sessionEnd(booking);
    if (!end) continue;

    const endedMsAgo = now - end.getTime();
    if (endedMsAgo < DELAY_HOURS * 3_600_000) continue;

    /* 1. La sortie a eu lieu : la réservation est close. */
    if (booking.status === "CONFIRMED") {
      await updateBooking(booking.id, { status: "COMPLETED" });
      completed += 1;
    } else if (booking.status !== "COMPLETED") {
      // PENDING jamais confirmée : on ne réclame pas d'avis pour une sortie
      // dont rien ne dit qu'elle a eu lieu.
      continue;
    }

    /* 2. Sollicitation — seulement si on peut écrire quelque part. */
    if (!booking.customer.email) continue;
    if (booking.feedbackRequestedAt && booking.feedbackReminderAt) continue;

    // Un avis déjà déposé clôt la conversation.
    const review = await findReviewByBooking(booking.id);
    if (review) continue;

    const activity = await findActivityById(booking.activityId);
    if (!activity) continue;

    if (!booking.feedbackRequestedAt) {
      const ok = await requestFeedback(booking, activity);
      if (ok) {
        await markFeedbackSent(booking.id, "request");
        requests += 1;
        sent += 1;
      }
      continue;
    }

    /* 3. Relance unique. */
    const requestedMsAgo = now - new Date(booking.feedbackRequestedAt).getTime();
    if (requestedMsAgo >= REMINDER_DAYS * 86_400_000) {
      const ok = await requestFeedback(booking, activity, { reminder: true });
      if (ok) {
        await markFeedbackSent(booking.id, "reminder");
        reminders += 1;
        sent += 1;
      }
    }
  }

  /* 4 et 5. Rappels. Lus APRÈS l'étape 1, pour que les rendez-vous qu'elle
     vient de clore comptent déjà comme terminés. Même plafond par passage. */
  const retwistDays = new Map(
    (await listActivities()).flatMap((a) =>
      a.retwistAfterDays ? [[a.id, a.retwistAfterDays] as const] : [],
    ),
  );
  const lookback = Math.max(0, ...retwistDays.values()) + RETWIST_MAX_LATE_DAYS;
  const recent = await listBookings({ fromDate: addDaysISO(today, -lookback) });
  const nowDate = new Date(now);

  let dayBefore = 0;
  let retwist = 0;
  const due = [
    ...dueDayBefore(recent, nowDate).map((b) => ["day_before", b] as const),
    ...dueRetwist(recent, retwistDays, nowDate).map((b) => ["retwist", b] as const),
  ];

  for (const [kind, booking] of due) {
    if (sent >= MAX_PER_RUN) break;
    const activity = await findActivityById(booking.activityId);
    if (!activity) continue;
    if (await sendReminder(kind, booking, activity)) {
      await markReminderSent(booking.id, kind);
      sent += 1;
      if (kind === "day_before") dayBefore += 1;
      else retwist += 1;
    }
  }

  /* Tracé dans le journal comme toute action qui écrit aux clients — mais
     seulement quand il s'est passé quelque chose : une exécution horaire à
     vide n'a pas à noyer le journal. */
  if (completed + requests + reminders + dayBefore + retwist > 0) {
    await logAdminAction({
      actor: "cron",
      action: "feedback.cron",
      target: `${requests} demande(s) d'avis, ${reminders} relance(s) d'avis, ${dayBefore} rappel(s) de la veille, ${retwist} relance(s) resserrage`,
      details: { completed, requests, reminders, dayBefore, retwist },
    });
  }

  return NextResponse.json({
    ok: true,
    reconciled,
    completed,
    requests,
    reminders,
    dayBefore,
    retwist,
  });
}
