import type { Booking, Locale } from "@/types";
import { siteConfig } from "@/config/site";
import { routes } from "@/config/routes";
import { localizedPath } from "@/i18n/config";
import { formatDateLong } from "@/lib/date";
import { formatPrice } from "@/lib/format";
import { remainingAtSalon } from "@/features/booking/deposit";
import { renderEmailHtml, type EmailContact, type EmailRow } from "./email-layout";
import { EMAIL_LOGO_BASE64, EMAIL_LOGO_CID } from "./logo-data";
import type { NotificationMessage, NotificationTemplate } from "./types";

/**
 * Gabarits de messages.
 *
 * Chaque cas décrit le message UNE seule fois, sous forme structurée (titre,
 * paragraphes, tableau de détails, bouton). Le texte brut et le HTML en sont
 * ensuite dérivés tous les deux.
 *
 * C'est le point important : maintenir deux rédactions parallèles, l'une pour
 * le SMS et l'autre pour l'e-mail, garantit qu'elles divergeront au premier
 * changement de tarif ou de formulation. Ici, corriger une phrase la corrige
 * partout.
 *
 * Aucun contenu inventé : l'adresse du point de rendez-vous n'apparaît que si
 * elle a été renseignée.
 */

interface MessageParts {
  title: string;
  intro: string[];
  rows?: EmailRow[];
  cta?: { label: string; url: string };
  secondary?: { label: string; url: string; note?: string };
  footnote?: string;
}

function meetingPointLine(locale: Locale, address: string | null): string {
  if (address) return address;
  return locale === "fr"
    ? "L'adresse précise vous sera communiquée par Locksee."
    : "The exact address will be sent to you by Locksee.";
}

/** Acompte en ligne : ce qui est (ou sera) réglé, et le reste dû au salon. */
function depositRows(booking: Booking, locale: Locale): EmailRow[] {
  const deposit = booking.payment.deposit;
  if (!deposit) return [];
  const fr = locale === "fr";
  const paid = booking.payment.status === "PAID";
  const rest = formatPrice(remainingAtSalon(booking.payment), locale);
  return [
    {
      label: fr ? (paid ? "Acompte réglé" : "Acompte à régler") : paid ? "Deposit paid" : "Deposit due",
      value: formatPrice(deposit, locale) ?? String(deposit),
    },
    ...(rest ? [{ label: fr ? "Reste à régler au salon" : "Balance due at the salon", value: rest }] : []),
  ];
}

function bookingRows(
  booking: Booking,
  activityTitle: string,
  locale: Locale,
  address: string | null,
): EmailRow[] {
  const fr = locale === "fr";
  const price = formatPrice(booking.payment.amount, locale);
  const priceLine =
    price ??
    (fr ? "Tarif communiqué à la confirmation" : "Price confirmed at booking");

  return [
    { label: fr ? "Référence" : "Reference", value: booking.reference, strong: true },
    { label: fr ? "Prestation" : "Service", value: activityTitle },
    { label: "Date", value: formatDateLong(booking.date, locale) },
    { label: fr ? "Horaire" : "Time", value: booking.time },
    { label: fr ? "Montant" : "Amount", value: priceLine },
    ...depositRows(booking, locale),
    ...(booking.homeVisit
      ? [
          {
            label: fr ? "Lieu" : "Place",
            value: `${fr ? "À domicile" : "At home"} : ${booking.homeVisit.address} (${booking.homeVisit.zoneLabel})`,
          },
          {
            label: fr ? "Dont déplacement" : "Incl. travel",
            value: formatPrice(booking.homeVisit.fee, locale) ?? String(booking.homeVisit.fee),
          },
        ]
      : [{ label: fr ? "Lieu" : "Place", value: meetingPointLine(locale, address) }]),
  ];
}

/** Version texte, dérivée des mêmes parties que le HTML. */
function toPlainText(parts: MessageParts): string {
  const blocks: string[] = [...parts.intro];

  if (parts.rows?.length) {
    blocks.push("");
    blocks.push(...parts.rows.map((row) => `${row.label} : ${row.value}`));
  }
  if (parts.cta) {
    blocks.push("");
    blocks.push(`${parts.cta.label} :`);
    blocks.push(parts.cta.url);
  }
  if (parts.secondary) {
    blocks.push("");
    if (parts.secondary.note) blocks.push(parts.secondary.note);
    blocks.push(`${parts.secondary.label} :`);
    blocks.push(parts.secondary.url);
  }
  if (parts.footnote) {
    blocks.push("");
    blocks.push(parts.footnote);
  }

  blocks.push("", `— ${siteConfig.name}`);
  return blocks.join("\n");
}

export function renderTemplate(
  template: NotificationTemplate,
  params: {
    booking: Booking;
    activityTitle: string;
    to: string;
    locale?: Locale;
    feedbackUrl?: string;
    /** Fiche Google de l'établissement, ou null tant qu'elle n'est pas renseignée. */
    googleReviewUrl?: string | null;
    /** Adresse du point de rendez-vous, ou null si non communiquée. */
    address?: string | null;
    /** Coordonnées affichées en pied d'e-mail. */
    phone?: string | null;
    whatsapp?: string | null;
    contactEmail?: string | null;
  },
): NotificationMessage {
  const locale = params.locale ?? params.booking.customer.locale;
  const { booking, activityTitle } = params;
  const fr = locale === "fr";
  const address = params.address ?? null;
  const rows = bookingRows(booking, activityTitle, locale, address);
  const firstName = booking.customer.firstName;

  /* Liens dans la langue du client : un visiteur anglophone ne doit pas
     atterrir sur la version française. */
  const confirmationUrl = `${siteConfig.url}${localizedPath(routes.bookingConfirmation(booking.reference), locale)}`;
  const paymentUrl = `${siteConfig.url}${localizedPath(routes.bookingPayment(booking.reference), locale)}`;

  const contact: EmailContact = {
    phone: params.phone ?? null,
    whatsapp: params.whatsapp ?? null,
    email: params.contactEmail ?? null,
    address,
  };

  const base = {
    template,
    to: params.to,
    data: {
      reference: booking.reference,
      bookingId: booking.id,
      activityTitle,
      date: booking.date,
      time: booking.time,
      participants: booking.participants,
    },
  };

  const parts = ((): { subject: string } & MessageParts => {
    switch (template) {
      case "booking_confirmed":
        return {
          subject: fr
            ? `Rendez-vous confirmé — ${booking.reference}`
            : `Appointment confirmed — ${booking.reference}`,
          title: fr
            ? "Votre rendez-vous est confirmé."
            : "Your appointment is confirmed.",
          intro: fr
            ? [
                `Bonjour ${firstName}, Locksee vous attend.`,
                "Venez les cheveux propres et sans produit, sauf consigne contraire : la durée de la prestation est réservée pour vous.",
              ]
            : [
                `Hello ${firstName}, Locksee looks forward to seeing you.`,
                "Please come with clean hair and no product, unless told otherwise: the full duration is reserved for you.",
              ],
          rows,
          cta: {
            label: fr ? "Voir ma réservation" : "View my booking",
            url: confirmationUrl,
          },
          footnote: fr
            ? "Un changement, un retard, une question ? Répondez à ce message ou appelez-nous, nous nous arrangeons."
            : "A change, a delay, a question? Reply to this email or call us, we will sort it out.",
        };

      /* Envoyé dès la création d'une réservation payable en ligne. Il ne dit
         PAS « confirmée » — ce serait faux tant que rien n'est encaissé —,
         mais il donne au client une trace écrite immédiate et le lien pour
         reprendre son paiement s'il a fermé la page. */
      case "booking_payment_pending": {
        const method =
          booking.payment.method === "wave"
            ? "Wave"
            : booking.payment.method === "orange_money"
              ? "Orange Money"
              : fr
                ? "paiement en ligne"
                : "online payment";
        return {
          subject: fr
            ? `Réglez votre acompte pour bloquer votre créneau (${booking.reference})`
            : `Pay your deposit to hold your slot (${booking.reference})`,
          title: fr
            ? "Plus qu'une étape : l'acompte."
            : "One last step: the deposit.",
          intro: fr
            ? [
                `Bonjour ${firstName}, merci pour votre demande.`,
                `Votre créneau est retenu le temps de régler l'acompte par ${method}. Dès réception, Locksee valide votre rendez-vous et vous le confirme par e-mail.`,
                "Si vous avez déjà payé, il n'y a rien d'autre à faire.",
              ]
            : [
                `Hello ${firstName}, thank you for your request.`,
                `Your slot is held while you pay the deposit by ${method}. Once it is received, Locksee reviews your appointment and confirms it by email.`,
                "If you have already paid, there is nothing else to do.",
              ],
          rows,
          cta: {
            label: fr ? "Régler mon acompte" : "Pay my deposit",
            url: paymentUrl,
          },
          footnote: fr
            ? "Un souci avec le paiement ? Répondez à ce message ou écrivez-nous sur WhatsApp, nous vous aidons."
            : "Trouble with the payment? Reply to this email or message us on WhatsApp, we will help.",
        };
      }

      /* Demande enregistrée (et acompte reçu s'il y en a un) : le créneau est
         bloqué, mais c'est Locksee qui confirme. Ne dit donc PAS « confirmé ». */
      case "booking_received":
        return {
          subject: fr
            ? `Demande reçue — ${booking.reference}`
            : `Request received — ${booking.reference}`,
          title: fr ? "Votre demande est bien reçue." : "We have received your request.",
          intro: fr
            ? [
                booking.payment.status === "PAID"
                  ? `Bonjour ${firstName}, votre acompte est bien reçu et votre créneau est bloqué.`
                  : `Bonjour ${firstName}, votre créneau est bloqué.`,
                "Locksee valide votre rendez-vous et vous le confirme par e-mail. Si un détail doit être précisé (longueur de vos cheveux, durée de la pose), elle vous contacte.",
              ]
            : [
                booking.payment.status === "PAID"
                  ? `Hello ${firstName}, your deposit has been received and your slot is held.`
                  : `Hello ${firstName}, your slot is held.`,
                "Locksee reviews your appointment and confirms it by email. If a detail needs checking (hair length, duration), she will contact you.",
              ],
          rows,
          cta: {
            label: fr ? "Voir ma demande" : "View my request",
            url: confirmationUrl,
          },
        };

      case "booking_cancelled":
        return {
          subject: fr
            ? `Rendez-vous annulé — ${booking.reference}`
            : `Appointment cancelled — ${booking.reference}`,
          title: fr ? "Votre rendez-vous est annulé." : "Your appointment is cancelled.",
          intro: fr
            ? [
                `Bonjour ${firstName}, votre rendez-vous ${booking.reference} a bien été annulé.`,
                "Choisissez une autre date quand vous le souhaitez : le calendrier montre les créneaux libres.",
              ]
            : [
                `Hello ${firstName}, your appointment ${booking.reference} has been cancelled.`,
                "Pick another date whenever you like: the calendar shows the free slots.",
              ],
          rows: rows.slice(0, 4),
          cta: {
            label: fr ? "Réserver une autre date" : "Book another date",
            url: `${siteConfig.url}${routes.booking}`,
          },
        };

      /* Envoyé la veille par la tâche planifiée (features/reminders). */
      case "booking_reminder":
        return {
          subject: fr ? `C'est demain — ${activityTitle}` : `Tomorrow — ${activityTitle}`,
          title: fr ? "Votre rendez-vous est demain." : "Your appointment is tomorrow.",
          intro: fr
            ? [
                `Bonjour ${firstName}, petit rappel : nous vous attendons demain à ${booking.time}.`,
                "Un empêchement ? Répondez à ce message ou écrivez-nous sur WhatsApp : nous trouverons un autre créneau.",
              ]
            : [
                `Hello ${firstName}, a quick reminder: we look forward to seeing you tomorrow at ${booking.time}.`,
                "Can't make it? Reply to this email or message us on WhatsApp and we will find another slot.",
              ],
          rows,
          cta: {
            label: fr ? "Voir ma réservation" : "View my booking",
            url: confirmationUrl,
          },
        };

      /* Une seule fois par prestation, et seulement avec l'accord donné en
         réservant (customer.reminderOptIn) — voir features/reminders/select.ts. */
      case "retwist_reminder": {
        const weeks = Math.max(
          1,
          Math.floor((Date.now() - Date.parse(booking.date)) / (7 * 86_400_000)),
        );
        return {
          subject: fr ? "C'est le moment de votre resserrage" : "Time for your retwist",
          title: fr ? "Vos locks vous remercieront." : "Your locks will thank you.",
          intro: fr
            ? [
                `Bonjour ${firstName}, votre dernier passage (${activityTitle}) remonte à ${weeks} semaines.`,
                "Un resserrage toutes les 4 à 6 semaines garde des racines nettes et des locks solides. Votre créneau se réserve en une minute.",
              ]
            : [
                `Hello ${firstName}, your last visit (${activityTitle}) was ${weeks} weeks ago.`,
                "A retwist every 4 to 6 weeks keeps roots neat and locks strong. Booking your slot takes a minute.",
              ],
          cta: {
            label: fr ? "Réserver mon resserrage" : "Book my retwist",
            url: `${siteConfig.url}${localizedPath(routes.booking, locale)}`,
          },
          footnote: fr
            ? "Vous recevez ce message une seule fois, parce que vous l'avez demandé en réservant."
            : "You receive this message only once, because you asked for it when booking.",
        };
      }

      /* Les deux messages ci-dessous proposent le même lien Google à TOUT LE
         MONDE, quelle que soit la note. Filtrer les clients satisfaits vers
         Google et les mécontents vers un formulaire privé s'appelle du « review
         gating » : c'est contraire aux règles de Google, et ça se retourne
         contre l'entreprise le jour où ça se voit. Aucune contrepartie n'est
         offerte, aucun contenu n'est suggéré. */
      case "feedback_request":
        return {
          subject: fr
            ? "Merci pour votre visite — dites-nous tout"
            : "Thank you for your visit — tell us how it went",
          title: fr ? "Comment s'est passé votre rendez-vous ?" : "How was your appointment?",
          intro: fr
            ? [
                `Bonjour ${firstName}, merci pour votre confiance.`,
                "Votre retour aide Locksee à toujours mieux vous accueillir. Deux minutes suffisent.",
              ]
            : [
                `Hello ${firstName}, thank you for your trust.`,
                "Your feedback helps Locksee welcome you even better. Two minutes is all it takes.",
              ],
          ...(params.feedbackUrl
            ? {
                cta: {
                  label: fr ? "Donner mon avis" : "Share my feedback",
                  url: params.feedbackUrl,
                },
              }
            : {}),
          ...(params.googleReviewUrl
            ? {
                secondary: {
                  label: fr ? "Laisser un avis Google" : "Leave a Google review",
                  url: params.googleReviewUrl,
                  note: fr
                    ? "Un avis public sur notre fiche Google, c'est ce que regardent les clientes qui hésitent encore à réserver."
                    : "A public review on our Google listing is what undecided clients look at before booking.",
                },
              }
            : {}),
        };

      case "feedback_reminder":
        return {
          subject: fr
            ? "Un mot sur votre rendez-vous ?"
            : "A word about your appointment?",
          title: fr ? "Un mot sur votre rendez-vous ?" : "A word about your appointment?",
          intro: fr
            ? [
                `Bonjour ${firstName}, nous n'insisterons pas davantage : c'est notre dernier message.`,
                "Si vous avez deux minutes, votre avis aide beaucoup une équipe comme la nôtre.",
              ]
            : [
                `Hello ${firstName}, we will not pester you further: this is our last message.`,
                "If you have two minutes, your review helps a team like ours a great deal.",
              ],
          ...(params.googleReviewUrl
            ? {
                cta: {
                  label: fr ? "Laisser un avis Google" : "Leave a Google review",
                  url: params.googleReviewUrl,
                },
                ...(params.feedbackUrl
                  ? {
                      secondary: {
                        label: fr ? "Nous écrire directement" : "Write to us directly",
                        url: params.feedbackUrl,
                        note: fr
                          ? "Si vous préférez nous dire les choses en privé, ce formulaire nous parvient directement."
                          : "If you would rather tell us privately, this form reaches us directly.",
                      },
                    }
                  : {}),
              }
            : params.feedbackUrl
              ? {
                  cta: {
                    label: fr ? "Donner mon avis" : "Share my feedback",
                    url: params.feedbackUrl,
                  },
                }
              : {}),
        };

      case "admin_new_booking": {
        const client = `${booking.customer.firstName} ${booking.customer.lastName}`;
        const online = booking.payment.method !== "on_site";
        const methodLabel =
          booking.payment.method === "wave" ? "Wave" : "Orange Money";
        const paid = booking.payment.status === "PAID";
        return {
          subject: paid
            ? `Acompte reçu (${methodLabel}), rendez-vous à valider — ${booking.reference}`
            : online
              ? `Nouvelle demande, acompte ${methodLabel} en attente — ${booking.reference}`
              : `Nouvelle demande à valider — ${booking.reference}`,
          title: paid
            ? "Acompte reçu — à valider"
            : online
              ? "Nouvelle demande — acompte en attente"
              : "Nouvelle demande à valider",
          intro: paid
            ? [
                `${client} a réglé son acompte par ${methodLabel}. Le créneau est bloqué.`,
                "Confirmez le rendez-vous dans l'administration : la cliente reçoit alors sa confirmation par e-mail.",
              ]
            : online
              ? [
                  `${client} vient de réserver et doit régler son acompte par ${methodLabel}.`,
                  "Le créneau est retenu ; vous recevrez un second message dès que l'acompte sera encaissé.",
                ]
              : [
                  `${client} vient de réserver (paiement au salon). Le créneau est bloqué.`,
                  "Confirmez le rendez-vous dans l'administration : la cliente reçoit alors sa confirmation par e-mail.",
                ],
          rows: [
            ...rows,
            { label: "Client", value: `${booking.customer.firstName} ${booking.customer.lastName}` },
            { label: "Téléphone", value: booking.customer.phone },
            {
              label: "E-mail",
              value: booking.customer.email ?? "non communiqué (réservation téléphonique)",
            },
            ...(booking.customer.notes
              ? [{ label: "Message", value: booking.customer.notes }]
              : []),
          ],
          cta: {
            label: "Ouvrir dans l'administration",
            url: `${siteConfig.url}/admin/reservations/${booking.id}`,
          },
        };
      }
    }
  })();

  const { subject, ...content } = parts;

  return {
    ...base,
    subject,
    body: toPlainText(content),
    html: renderEmailHtml({
      locale: fr ? "fr" : "en",
      ...content,
      contact,
    }),
    /* Le logo voyage AVEC le message. Référencé par `cid:` dans le HTML, il
       s'affiche sans requête réseau — donc avant même que le site soit en
       ligne, et sans dépendre du blocage des images distantes. */
    attachments: [
      {
        filename: "locks-by-locksee.png",
        content: EMAIL_LOGO_BASE64,
        contentId: EMAIL_LOGO_CID,
      },
    ],
  };
}
