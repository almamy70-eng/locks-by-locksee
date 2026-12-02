"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { clientIp, rateLimit } from "@/server/rate-limit";
import {
  clearMfa,
  createSession,
  destroySession,
  pendingMfaRole,
  requireRole,
  startMfa,
  totpSecretFor,
  verifyPassword,
} from "@/server/auth";
import { verifyTotp } from "@/server/totp";
import { logAdminAction } from "@/server/repositories/audit.repository";
import {
  findBookingById,
  listBookings,
  markReminderSent,
  updateBooking,
} from "@/server/repositories/bookings.repository";
import { findActivityById, updateActivity } from "@/server/repositories/activities.repository";
import { blockSlot, setSlotCapacity, unblockSlot } from "@/server/repositories/schedule.repository";
import { setReviewPublished } from "@/server/repositories/reviews.repository";
import { updateSettings } from "@/server/repositories/settings.repository";
import { settingsUpdateSchema } from "@/features/admin/settings-schema";
import {
  createAdminBooking,
  notifyStatusChange,
  requestFeedback,
} from "@/features/booking/service";
import {
  adminActivityUpdateSchema,
  adminBookingCreateSchema,
  adminBookingUpdateSchema,
  blockSlotSchema,
  capacitySchema,
} from "@/features/booking/schema";
import { adminRoutes } from "@/config/routes";

/**
 * =============================================================================
 * ACTIONS D'ADMINISTRATION
 * =============================================================================
 *
 * Chaque action applique le même protocole, sans exception :
 *   1. contrôle de rôle (RBAC) — une action non autorisée ne fait rien ;
 *   2. validation Zod des entrées ;
 *   3. écriture ;
 *   4. journalisation dans l'audit (qui, quoi, quand) ;
 *   5. invalidation du cache des pages concernées.
 * =============================================================================
 */

type ActionResult = { ok: true } | { ok: false; error: string };

/**
 * Invalide le site public.
 *
 * Les pages publiques sont générées statiquement sous `/[locale]/…`, et servies
 * sur des URL sans préfixe grâce au proxy de langue. Leur clé de cache est donc
 * `/fr/activites/quad`, jamais `/activites/quad`.
 *
 * `revalidatePath("/", "layout")` seul ne les atteint pas : il faut viser le
 * segment dynamique par son motif de route. Sans cela, un tarif modifié dans
 * l'administration reste invisible sur le site — le pire des bugs, puisqu'il
 * est silencieux.
 */
function revalidatePublicSite() {
  revalidatePath("/[locale]", "layout");
  revalidatePath("/", "layout");
}

/* ------------------------------------------------------------------ session */

export async function loginAction(
  _prev: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; step?: "code" }> {
  const password = String(formData.get("password") ?? "");

  if (!process.env.AUTH_SECRET || !process.env.ADMIN_PASSWORD) {
    return { error: "L'administration n'est pas configurée (voir .env.example)." };
  }

  /* Anti force brute, à deux étages :
     - par adresse : 8 essais par quart d'heure, largement assez pour un
       propriétaire qui se trompe de touche ;
     - global : 40 essais par quart d'heure, toutes adresses confondues. C'est
       le plafond qui tient face à un attaquant disposant de nombreuses IP
       (au plus ~4 000 essais par jour, sans espoir contre un mot de passe
       de 12 caractères aléatoires).
     Les connexions réussies comptent aussi : le compteur reste simple, et
     huit connexions en un quart d'heure n'arrivent jamais en usage normal. */
  const ip = clientIp(await headers());
  const perIp = rateLimit(`login:${ip}`, 8, 900);
  const global = rateLimit("login:global", 40, 900);
  if (!perIp.ok || !global.ok) {
    // Une seule trace par adresse et par quart d'heure : le journal ne doit
    // pas devenir lui-même la cible de l'attaque.
    if (rateLimit(`login-alert:${ip}`, 1, 900).ok) {
      await logAdminAction({
        actor: "système",
        action: "login.blocked",
        target: perIp.ok ? "plafond global" : "trop d'essais depuis une adresse",
      });
    }
    const minutes = Math.ceil(
      Math.max(perIp.retryAfterSeconds, global.retryAfterSeconds) / 60,
    );
    return { error: `Trop de tentatives. Réessayez dans ${minutes} min.` };
  }

  const role = verifyPassword(password);
  if (!role) {
    // Message volontairement générique : aucune information sur ce qui a échoué.
    return { error: "Identifiants incorrects." };
  }

  /* Double authentification : si le rôle a un secret TOTP, le mot de passe
     seul n'ouvre rien. Il donne droit, pendant 5 minutes, à l'écran du code. */
  if (totpSecretFor(role)) {
    await startMfa(role);
    return { step: "code" };
  }

  await createSession(role);
  await logAdminAction({ actor: role, action: "login", target: "admin" });
  redirect(adminRoutes.root);
}

/**
 * Second facteur : le code à six chiffres de l'application d'authentification.
 *
 * Même double plafond que le mot de passe, sur des compteurs à part : un code
 * a un million de valeurs, et chaque code ne vit que 90 secondes. À 8 essais
 * par quart d'heure, les chances d'en deviner un sont nulles en pratique.
 */
export async function verifyCodeAction(
  _prev: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; expired?: boolean }> {
  const code = String(formData.get("code") ?? "").replace(/\s/g, "");

  const role = await pendingMfaRole();
  const secret = role ? totpSecretFor(role) : null;
  if (!role || !secret) {
    await clearMfa();
    return { error: "Délai dépassé. Saisissez de nouveau le mot de passe.", expired: true };
  }

  const ip = clientIp(await headers());
  const perIp = rateLimit(`mfa:${ip}`, 8, 900);
  const global = rateLimit("mfa:global", 40, 900);
  if (!perIp.ok || !global.ok) {
    if (rateLimit(`mfa-alert:${ip}`, 1, 900).ok) {
      await logAdminAction({
        actor: "système",
        action: "login.mfa_blocked",
        target: perIp.ok ? "plafond global" : "trop de codes faux depuis une adresse",
      });
    }
    const minutes = Math.ceil(
      Math.max(perIp.retryAfterSeconds, global.retryAfterSeconds) / 60,
    );
    return { error: `Trop de tentatives. Réessayez dans ${minutes} min.` };
  }

  if (!verifyTotp(secret, code)) {
    return { error: "Code incorrect ou expiré." };
  }

  await clearMfa();
  await createSession(role);
  await logAdminAction({
    actor: role,
    action: "login",
    target: "admin",
    details: { doubleAuthentification: true },
  });
  redirect(adminRoutes.root);
}

/** Abandon du second écran : retour au mot de passe. */
export async function cancelMfaAction(): Promise<void> {
  await clearMfa();
  redirect(adminRoutes.login);
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect(adminRoutes.login);
}

/* --------------------------------------------------------------- réservations */

export async function updateBookingAction(
  bookingId: string,
  patch: unknown,
): Promise<ActionResult> {
  const session = await requireRole("STAFF");
  if (!session) return { ok: false, error: "unauthorized" };

  const parsed = adminBookingUpdateSchema.safeParse(patch);
  if (!parsed.success) return { ok: false, error: "invalid_payload" };

  /* Copie : le dépôt renvoie l'objet du cache, que updateBooking modifie en
     place. Sans elle, « avant » vaudrait déjà « après » (journal faux, et
     aucune confirmation envoyée à la cliente). */
  const found = await findBookingById(bookingId);
  if (!found) return { ok: false, error: "not_found" };
  const before = structuredClone(found);

  const updated = await updateBooking(bookingId, parsed.data);
  if (!updated) return { ok: false, error: "not_found" };

  await logAdminAction({
    actor: session.role,
    action: "booking.update",
    target: updated.reference,
    details: { from: before.status, to: updated.status, patch: parsed.data },
  });

  // Confirmation ou annulation : la cliente est prévenue par e-mail.
  await notifyStatusChange(before, updated);

  revalidatePath(adminRoutes.bookings);
  revalidatePath(adminRoutes.calendar);
  revalidatePath(adminRoutes.root);
  return { ok: true };
}

/**
 * Note qu'une cliente a été relancée sur WhatsApp pour son resserrage.
 *
 * Le message part du téléphone de Locksee (lien wa.me) : le site ne peut pas
 * savoir s'il a été envoyé. Il retient seulement que le bouton a été utilisé,
 * pour que la même cliente ne soit pas relancée deux fois par erreur.
 */
export async function markWhatsappRelanceAction(bookingId: string): Promise<ActionResult> {
  const session = await requireRole("STAFF");
  if (!session) return { ok: false, error: "unauthorized" };

  const booking = await findBookingById(bookingId);
  if (!booking) return { ok: false, error: "not_found" };
  if (booking.status !== "COMPLETED") return { ok: false, error: "not_completed" };

  await markReminderSent(bookingId, "whatsapp");
  await logAdminAction({
    actor: session.role,
    action: "booking.relance_whatsapp",
    target: booking.reference,
  });

  revalidatePath(adminRoutes.relances);
  return { ok: true };
}

/** Envoi manuel de la demande d'avis, une fois la sortie réellement terminée. */
export async function requestFeedbackAction(bookingId: string): Promise<ActionResult> {
  const session = await requireRole("STAFF");
  if (!session) return { ok: false, error: "unauthorized" };

  const booking = await findBookingById(bookingId);
  if (!booking) return { ok: false, error: "not_found" };
  if (booking.status !== "COMPLETED") return { ok: false, error: "not_completed" };

  const activity = await findActivityById(booking.activityId);
  if (!activity) return { ok: false, error: "activity_not_found" };

  /* Sans e-mail, il n'y a rien a envoyer : le dire franchement plutot que
     d'afficher un succes trompeur. */
  const sent = await requestFeedback(booking, activity);
  if (!sent) return { ok: false, error: "no_email" };

  await logAdminAction({
    actor: session.role,
    action: "booking.feedback_request",
    target: booking.reference,
  });

  return { ok: true };
}

/**
 * Enregistrer une réservation reçue au téléphone.
 *
 * C'est la contrepartie indispensable du tunnel public : tant que les appels
 * ne sont pas saisis, le site continue de vendre des places déjà prises.
 *
 * Le rôle STAFF suffit — c'est précisément la personne qui décroche.
 */
export async function createBookingAction(
  input: unknown,
): Promise<
  | { ok: true; id: string; reference: string; overbooked: boolean }
  | { ok: false; error: string; remaining?: number }
> {
  const session = await requireRole("STAFF");
  if (!session) return { ok: false, error: "unauthorized" };

  const parsed = adminBookingCreateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_payload" };

  const outcome = await createAdminBooking(parsed.data);
  if (!outcome.ok) {
    return { ok: false, error: outcome.reason, remaining: outcome.remaining };
  }

  await logAdminAction({
    actor: session.role,
    action: "booking.create",
    target: outcome.booking.reference,
    details: {
      activityId: parsed.data.activityId,
      date: parsed.data.date,
      time: parsed.data.time,
      participants: parsed.data.participants,
      /* Tracé explicitement : un dépassement de capacité doit rester
         explicable des semaines plus tard. */
      overbooked: outcome.overbooked,
    },
  });

  revalidatePath(adminRoutes.bookings);
  revalidatePath(adminRoutes.calendar);
  revalidatePath(adminRoutes.root);
  /* La disponibilité publique change : sans cela le site vendrait encore
     la place qui vient d'être attribuée. */
  revalidatePublicSite();

  return {
    ok: true,
    id: outcome.booking.id,
    reference: outcome.booking.reference,
    overbooked: outcome.overbooked,
  };
}

/* ------------------------------------------------------------------ planning */

export async function blockSlotAction(input: unknown): Promise<ActionResult> {
  const session = await requireRole("STAFF");
  if (!session) return { ok: false, error: "unauthorized" };

  const parsed = blockSlotSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_payload" };

  const block = await blockSlot(parsed.data);
  await logAdminAction({
    actor: session.role,
    action: "schedule.block",
    target: `${parsed.data.activityId} ${parsed.data.date} ${parsed.data.time ?? "jour"}`,
    details: { blockId: block.id, reason: parsed.data.reason },
  });

  revalidatePath(adminRoutes.calendar);
  return { ok: true };
}

export async function unblockSlotAction(blockId: string): Promise<ActionResult> {
  const session = await requireRole("STAFF");
  if (!session) return { ok: false, error: "unauthorized" };

  const removed = await unblockSlot(blockId);
  if (!removed) return { ok: false, error: "not_found" };

  await logAdminAction({
    actor: session.role,
    action: "schedule.unblock",
    target: blockId,
  });

  revalidatePath(adminRoutes.calendar);
  return { ok: true };
}

export async function setCapacityAction(input: unknown): Promise<ActionResult> {
  const session = await requireRole("STAFF");
  if (!session) return { ok: false, error: "unauthorized" };

  const parsed = capacitySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_payload" };

  await setSlotCapacity(parsed.data);
  await logAdminAction({
    actor: session.role,
    action: "schedule.capacity",
    target: `${parsed.data.activityId} ${parsed.data.date} ${parsed.data.time}`,
    details: { capacity: parsed.data.capacity },
  });

  revalidatePath(adminRoutes.calendar);
  return { ok: true };
}

/* ----------------------------------------------------------------- activités */

/** Modifier une activité (dont le tarif) est réservé au propriétaire. */
export async function updateActivityAction(
  activityId: string,
  patch: unknown,
): Promise<ActionResult> {
  const session = await requireRole("OWNER");
  if (!session) return { ok: false, error: "unauthorized" };

  const parsed = adminActivityUpdateSchema.safeParse(patch);
  if (!parsed.success) return { ok: false, error: "invalid_payload" };

  const updated = await updateActivity(activityId, parsed.data);
  if (!updated) return { ok: false, error: "not_found" };

  await logAdminAction({
    actor: session.role,
    action: "activity.update",
    target: updated.slug,
    details: parsed.data as Record<string, unknown>,
  });

  revalidatePath(adminRoutes.activities);
  revalidatePublicSite();
  return { ok: true };
}

/* --------------------------------------------------------------- paramètres */

/**
 * Coordonnées, adresse, horaires, fiche Google, mentions légales.
 *
 * Réservé au propriétaire : ces informations engagent l'entreprise et
 * alimentent les données structurées lues par Google.
 */
export async function updateSettingsAction(patch: unknown): Promise<ActionResult> {
  const session = await requireRole("OWNER");
  if (!session) return { ok: false, error: "unauthorized" };

  const parsed = settingsUpdateSchema.safeParse(patch);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Valeurs invalides.",
    };
  }

  await updateSettings(parsed.data);

  // On journalise les champs modifiés, jamais leur contenu : le journal d'audit
  // n'a pas à conserver de coordonnées personnelles en clair.
  await logAdminAction({
    actor: session.role,
    action: "settings.update",
    target: "etablissement",
    details: { champs: Object.keys(parsed.data) },
  });

  // Les coordonnées alimentent le pied de page et le schema.org de toutes les
  // pages : l'invalidation doit être globale.
  revalidatePublicSite();
  revalidatePath(adminRoutes.root);
  return { ok: true };
}

/* --------------------------------------------------------------------- avis */

export async function setReviewPublishedAction(
  reviewId: string,
  published: boolean,
): Promise<ActionResult> {
  const session = await requireRole("OWNER");
  if (!session) return { ok: false, error: "unauthorized" };

  const review = await setReviewPublished(reviewId, published);
  if (!review) return { ok: false, error: "not_found" };

  await logAdminAction({
    actor: session.role,
    action: published ? "review.publish" : "review.unpublish",
    target: reviewId,
  });

  revalidatePublicSite();
  return { ok: true };
}

/* ------------------------------------------------------------------ lectures */

export async function listBookingsForRange(fromDate: string, toDate: string) {
  const session = await requireRole("STAFF");
  if (!session) return [];
  return listBookings({ fromDate, toDate });
}
