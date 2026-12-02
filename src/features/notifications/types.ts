import type { NotificationChannel } from "@/types";

export type NotificationTemplate =
  | "booking_confirmed"
  | "booking_payment_pending"
  | "booking_received"
  | "booking_cancelled"
  | "booking_reminder"
  | "retwist_reminder"
  | "feedback_request"
  | "feedback_reminder"
  | "admin_new_booking";

export interface NotificationMessage {
  template: NotificationTemplate;
  /** Destinataire : e-mail, numéro de téléphone, ou identifiant interne. */
  to: string;
  subject: string;
  /** Corps en texte brut — adapté à tous les canaux (e-mail, SMS, WhatsApp). */
  body: string;
  /**
   * Version HTML, e-mail uniquement.
   *
   * Le texte brut reste la source : il part en parallèle du HTML dans le même
   * message, sert aux clients qui refusent le HTML, et alimente seul le SMS et
   * WhatsApp. Un e-mail sans version texte finit plus souvent en indésirable.
   */
  html?: string;
  /**
   * Pièces jointes, e-mail uniquement.
   *
   * `contentId` transforme la pièce jointe en image intégrée : le HTML la
   * référence par `cid:<contentId>` et le client l'affiche sans aller la
   * chercher sur le réseau. C'est ce qui permet au logo de s'afficher avant
   * même que le site soit en ligne.
   */
  attachments?: {
    filename: string;
    /** Contenu encodé en base64. */
    content: string;
    contentId?: string;
  }[];
  /** Données brutes conservées pour l'audit et le rejeu. */
  data: Record<string, unknown>;
}

export interface NotificationChannelAdapter {
  channel: NotificationChannel;
  /** Un canal non configuré est ignoré proprement, sans faire échouer l'action. */
  isConfigured(): boolean;
  send(message: NotificationMessage): Promise<{ ok: boolean; error?: string }>;
}
