import "server-only";

import { randomUUID } from "node:crypto";
import { mutateDatabase } from "@/server/db/store";
import type { NotificationChannel, NotificationRecord } from "@/types";
import type {
  NotificationChannelAdapter,
  NotificationMessage,
} from "./types";

/**
 * =============================================================================
 * NotificationService
 * =============================================================================
 *
 * Aucun fournisseur n'est codé en dur. Le service dispatche un message vers
 * les canaux configurés ; un canal non configuré est ignoré et tracé avec le
 * statut SKIPPED, sans jamais faire échouer la réservation qui l'a déclenché.
 *
 * Brancher un fournisseur = écrire un adaptateur de ~20 lignes et l'ajouter au
 * registre ci-dessous. Voir docs/NOTIFICATIONS.md.
 * =============================================================================
 */

/** Canal de secours : trace le message côté serveur. Toujours actif. */
const logAdapter: NotificationChannelAdapter = {
  channel: "log",
  isConfigured: () => true,
  async send(message) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[notification:${message.template}] -> ${message.to}\n${message.body}\n`,
      );
    }
    return { ok: true };
  },
};

/**
 * E-mail — Resend.
 *
 * L'appel est fait à la main plutôt qu'avec le SDK : une seule requête HTTP,
 * aucune dépendance supplémentaire à maintenir ni à auditer.
 *
 * Le corps est envoyé en texte brut. C'est délibéré : un message de
 * confirmation doit rester lisible partout, y compris sur un téléphone en
 * connexion faible, et le texte brut passe mieux les filtres anti-spam qu'un
 * HTML chargé. La mise en forme viendra si le client la demande.
 *
 * Aucune erreur n'est propagée : une confirmation qui ne part pas ne doit
 * jamais annuler une réservation déjà enregistrée. L'échec est tracé par le
 * service appelant, avec son motif.
 */
const emailAdapter: NotificationChannelAdapter = {
  channel: "email",
  isConfigured: () => Boolean(process.env.EMAIL_API_KEY && process.env.EMAIL_FROM),

  async send(message) {
    const apiKey = process.env.EMAIL_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!apiKey || !from) return { ok: false, error: "email_not_configured" };

    /* Un destinataire vide arrive quand une réservation téléphonique n'a pas
       d'e-mail. On le refuse ici plutôt que de laisser Resend répondre 422. */
    if (!message.to.includes("@")) {
      return { ok: false, error: "email_recipient_missing" };
    }

    try {
      /* Délai borné : sans lui, une API qui ne répond pas laisserait la requête
         de réservation ouverte jusqu'au timeout de l'hébergeur. */
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [message.to],
          subject: message.subject,
          text: message.body,
          ...(message.html ? { html: message.html } : {}),
          ...(message.attachments?.length
            ? {
                attachments: message.attachments.map((file) => ({
                  filename: file.filename,
                  content: file.content,
                  ...(file.contentId
                    ? { content_id: file.contentId, disposition: "inline" }
                    : {}),
                })),
              }
            : {}),
          ...(process.env.EMAIL_REPLY_TO
            ? { reply_to: [process.env.EMAIL_REPLY_TO] }
            : {}),
        }),
        signal: AbortSignal.timeout(10_000),
      });

      if (!response.ok) {
        /* Le message d'erreur de Resend est conservé : « domaine non vérifié »
           et « clé invalide » demandent deux corrections très différentes. */
        const detail = await response.text().catch(() => "");
        return {
          ok: false,
          error: `resend_${response.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`,
        };
      }

      return { ok: true };
    } catch (error) {
      const reason = error instanceof Error ? error.name : "unknown";
      return { ok: false, error: `resend_request_failed: ${reason}` };
    }
  },
};

/** SMS — fournisseur à choisir selon les tarifs locaux au Sénégal. */
const smsAdapter: NotificationChannelAdapter = {
  channel: "sms",
  isConfigured: () => Boolean(process.env.SMS_API_KEY),
  async send() {
    return { ok: false, error: "sms_provider_not_implemented" };
  },
};

/** WhatsApp — WhatsApp Business Cloud API ou agrégateur. */
const whatsappAdapter: NotificationChannelAdapter = {
  channel: "whatsapp",
  isConfigured: () =>
    Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID),
  async send() {
    return { ok: false, error: "whatsapp_provider_not_implemented" };
  },
};

const adapters: Record<NotificationChannel, NotificationChannelAdapter> = {
  log: logAdapter,
  email: emailAdapter,
  sms: smsAdapter,
  whatsapp: whatsappAdapter,
};

async function record(entry: Omit<NotificationRecord, "id" | "createdAt">) {
  await mutateDatabase((db) => {
    db.notifications.push({
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      ...entry,
    });
    if (db.notifications.length > 1000) {
      db.notifications.splice(0, db.notifications.length - 1000);
    }
  });
}

export interface DispatchOptions {
  /** Canaux souhaités, par ordre de préférence. */
  channels: NotificationChannel[];
}

export const NotificationService = {
  /**
   * Envoie un message sur les canaux demandés.
   * Ne lève jamais : une notification en échec ne doit pas annuler une
   * réservation déjà enregistrée.
   */
  /**
   * Renvoie `true` si AU MOINS UN canal a réellement délivré le message.
   *
   * La distinction n'est pas cosmétique. Un canal non configuré est tracé
   * SKIPPED et n'échoue pas — c'est voulu, une notification manquante ne doit
   * jamais annuler une réservation. Mais l'appelant, lui, doit pouvoir savoir
   * que rien n'est parti : sans cette réponse, la tâche planifiée noterait
   * « avis demandé » pour des clients qui n'ont rien reçu, et ne les
   * solliciterait plus jamais.
   */
  async dispatch(
    message: NotificationMessage,
    options: DispatchOptions,
  ): Promise<boolean> {
    const targets = options.channels.length > 0 ? options.channels : ["log"];
    let delivered = false;

    for (const channel of targets as NotificationChannel[]) {
      const adapter = adapters[channel];
      if (!adapter) continue;

      if (!adapter.isConfigured()) {
        await record({
          channel,
          template: message.template,
          to: message.to,
          status: "SKIPPED",
          error: "channel_not_configured",
          payload: message.data,
        });
        continue;
      }

      try {
        const result = await adapter.send(message);
        /* Le canal « log » trace mais ne délivre rien à personne : il ne doit
           pas compter comme une remise. */
        if (result.ok && channel !== "log") delivered = true;
        await record({
          channel,
          template: message.template,
          to: message.to,
          status: result.ok ? "SENT" : "FAILED",
          error: result.error,
          payload: message.data,
        });
      } catch (error) {
        await record({
          channel,
          template: message.template,
          to: message.to,
          status: "FAILED",
          error: error instanceof Error ? error.message : "unknown_error",
          payload: message.data,
        });
      }
    }

    return delivered;
  },

  /** Canaux actuellement exploitables — utile pour le tableau de bord admin. */
  configuredChannels(): NotificationChannel[] {
    return (Object.keys(adapters) as NotificationChannel[]).filter((c) =>
      adapters[c].isConfigured(),
    );
  },
};

/**
 * Canaux visés pour les messages clients. `log` est toujours inclus afin
 * qu'aucun message ne soit perdu tant que les fournisseurs réels ne sont pas
 * branchés.
 */
export function customerChannels(): NotificationChannel[] {
  const configured = NotificationService.configuredChannels().filter(
    (c) => c !== "log",
  );
  return configured.length > 0 ? configured : ["log"];
}
