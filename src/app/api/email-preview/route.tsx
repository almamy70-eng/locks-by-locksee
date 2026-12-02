import { requireRole } from "@/server/auth";
import { renderTemplate } from "@/features/notifications/templates";
import { getSettings } from "@/server/repositories/settings.repository";
import { siteConfig } from "@/config/site";
import { routes } from "@/config/routes";
import type { NotificationTemplate } from "@/features/notifications/types";
import { EMAIL_LOGO_CID } from "@/features/notifications/logo-data";
import type { Booking } from "@/types";

/**
 * Aperçu des e-mails, sans en envoyer aucun.
 *
 * `/api/email-preview?modele=booking_confirmed&langue=fr`
 *
 * Réservé au propriétaire : l'aperçu affiche les coordonnées réelles de
 * l'établissement, et il n'y a aucune raison de l'exposer publiquement.
 *
 * Il existe pour une raison simple : un e-mail ne se vérifie pas en le lisant
 * dans le code. Modifier un gabarit sans pouvoir le regarder revient à
 * l'envoyer à un client pour découvrir le résultat.
 */
export const dynamic = "force-dynamic";

const TEMPLATES: NotificationTemplate[] = [
  "booking_confirmed",
  "booking_payment_pending",
  "booking_received",
  "booking_cancelled",
  "booking_reminder",
  "retwist_reminder",
  "feedback_request",
  "feedback_reminder",
  "admin_new_booking",
];

/** Réservation fictive, clairement identifiable comme telle. */
const SAMPLE: Booking = {
  id: "apercu",
  reference: "LBL-EXEMPLE",
  activityId: "act_resserrage",
  formulaId: "resserrage",
  date: "2026-10-15",
  time: "16:30",
  participants: 1,
  options: [],
  customer: {
    firstName: "Aminata",
    lastName: "Diallo",
    email: "exemple@exemple.sn",
    phone: "+221 77 000 00 00",
    country: "Sénégal",
    locale: "fr",
    notes: "Première visite, cheveux mi-longs.",
  },
  status: "CONFIRMED",
  payment: { method: "on_site", status: "UNPAID", amount: 15_000 },
  feedbackToken: "apercu-token",
  createdAt: "2026-10-01T09:00:00.000Z",
  updatedAt: "2026-10-01T09:00:00.000Z",
  source: "web",
};

export async function GET(request: Request) {
  const session = await requireRole("OWNER");
  if (!session) return new Response("Non autorisé", { status: 401 });

  const url = new URL(request.url);
  const requested = url.searchParams.get("modele") ?? "";
  const template = TEMPLATES.includes(requested as NotificationTemplate)
    ? (requested as NotificationTemplate)
    : "booking_confirmed";
  const locale = url.searchParams.get("langue") === "en" ? "en" : "fr";

  const settings = await getSettings();

  const message = renderTemplate(template, {
    booking: { ...SAMPLE, customer: { ...SAMPLE.customer, locale } },
    activityTitle: "Resserrage des locks",
    to: "exemple@exemple.sn",
    locale,
    address: settings.addressLine,
    phone: settings.phone,
    whatsapp: settings.whatsapp,
    contactEmail: settings.email,
    feedbackUrl: `${siteConfig.url}${routes.feedback(SAMPLE.feedbackToken)}`,
    googleReviewUrl: settings.googleReviewUrl,
  });

  /* Barre de navigation entre les gabarits, injectée avant le corps. */
  const nav = `
<div style="font:13px -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0e222d;color:#e0cfb2;padding:10px 16px;">
  <strong style="color:#fff;">Aperçu</strong> &nbsp;
  ${TEMPLATES.map(
    (name) =>
      `<a href="?modele=${name}&langue=${locale}" style="color:${name === template ? "#d55c1c" : "#e0cfb2"};text-decoration:none;margin-right:12px;">${name}</a>`,
  ).join("")}
  &nbsp;|&nbsp;
  <a href="?modele=${template}&langue=fr" style="color:${locale === "fr" ? "#d55c1c" : "#e0cfb2"};text-decoration:none;">FR</a>
  <a href="?modele=${template}&langue=en" style="color:${locale === "en" ? "#d55c1c" : "#e0cfb2"};text-decoration:none;margin-left:8px;">EN</a>
  &nbsp;|&nbsp; <span style="opacity:.8;">Objet : ${message.subject}</span>
</div>`;

  /* Le logo est joint au message sous forme d'image intégrée (`cid:`). Un
     navigateur ne sait pas résoudre ce schéma — seul un client e-mail le fait.
     Pour l'aperçu, on le remplace par la route qui produit la même image. */
  const html = (message.html ?? "")
    .replace(`cid:${EMAIL_LOGO_CID}`, "/api/email-logo")
    .replace("<body", `${nav}<body`);

  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
