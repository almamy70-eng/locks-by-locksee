import type { DataStatus, Locale } from "@/types";

/**
 * =============================================================================
 * CONDITIONS DE RÉSERVATION — LOCKS BY LOCKSEE
 * =============================================================================
 *
 * RÈGLE ABSOLUE, identique à src/config/site.ts : rien n'est inventé ici.
 *
 * Une clause n'est écrite que si elle décrit un fait VÉRIFIABLE DANS LE CODE
 * de ce site — ce que le tunnel demande, ce que le serveur calcule, ce qui est
 * envoyé, ce qui est conservé. Ces clauses décrivent le fonctionnement du
 * service ; elles n'engagent aucune politique commerciale.
 *
 * Tout ce qui relève d'un ARBITRAGE de l'exploitant — délai d'annulation,
 * remboursement, âge minimum, assurance, responsabilité, durée de conservation
 * des données — reste `body: null`. Ces sections portent la liste exacte des
 * décisions à arrêter, dans `decisions` : ce champ est INTERNE, jamais rendu
 * au visiteur. Il alimente docs/CONDITIONS-A-VALIDER.md.
 *
 * Conséquence volontaire : tant qu'une seule section reste incomplète, la page
 * /conditions est désindexée et affiche un avertissement. L'indexation n'est
 * pas un drapeau que l'on oublie de lever — elle est DÉDUITE de l'état réel
 * des clauses (voir `termsAreComplete`).
 *
 * POURQUOI CE FICHIER EST VERSIONNÉ, ET NON SAISI DANS L'ADMINISTRATION
 * Tout le reste du contenu client est modifiable sans développeur, et c'est un
 * principe de ce projet. Les conditions font exception pour deux raisons :
 *   1. elles doivent être relues avant publication, jamais publiées au fil de
 *      la frappe ;
 *   2. en cas de litige, il faut pouvoir établir quelles conditions étaient en
 *      vigueur le jour de la réservation. L'historique Git le prouve, un champ
 *      de formulaire écrasé ne le prouve pas.
 * C'est pourquoi `termsRevision` existe : elle est citée au visiteur.
 * =============================================================================
 */

export interface TermsSection {
  /** Identifiant stable : sert d'ancre et de clé de suivi. */
  id: string;
  heading: Record<Locale, string>;
  /**
   * Corps de la clause, un élément par paragraphe.
   * `null` = à rédiger par l'exploitant. Jamais de texte d'attente ici : la
   * page affiche sa propre formulation honnête.
   */
  body: Record<Locale, string[]> | null;
  status: DataStatus;
  /**
   * Décisions que l'exploitant doit arrêter pour que la section soit complète.
   * INTERNE — jamais affiché au visiteur.
   */
  decisions: string[];
}

/**
 * Révision des conditions. Reste `null` tant qu'elles sont incomplètes : citer
 * une date de version sur un texte partiel donnerait l'illusion d'un document
 * arrêté. À renseigner le jour de la validation par l'exploitant.
 */
export const termsRevision: { label: string; date: string } | null = null;

export const termsSections: TermsSection[] = [
  /* --------------------------------------------------------------------------
     ÉCRITE — décrit le tunnel réellement en place.
     Vérifié : src/features/booking/schema.ts (champs demandés),
     src/server/repositories/bookings.repository.ts (référence LBL-A7K3P9,
     insertion atomique), src/features/availability/overlap.ts (une prestation
     occupe toute sa durée dans l'agenda), montant recalculé côté serveur.
     -------------------------------------------------------------------------- */
  {
    id: "reservation",
    heading: {
      fr: "Réservation et confirmation",
      en: "Booking and confirmation",
    },
    status: "REAL",
    decisions: [],
    body: {
      fr: [
        "Un rendez-vous peut être pris en ligne sur ce site, par téléphone ou par WhatsApp. Il porte sur une prestation, une date et une heure de début.",
        "Chaque prestation occupe l'agenda pendant toute sa durée. Un rendez-vous n'est enregistré que si la prestation entière tient dans l'agenda au moment où vous le validez, sans chevaucher un autre rendez-vous ; sinon le créneau est refusé et aucune information n'est conservée.",
        "Chaque rendez-vous enregistré reçoit une référence de la forme LBL-A7K3P9 : conservez-la.",
        "Le montant dû est calculé par notre système à partir du tarif de la prestation choisie. Le montant affiché à l'étape de confirmation est celui qui vous sera demandé.",
        "Une demande en ligne bloque le créneau mais n'est pas encore un rendez-vous confirmé : Locksee valide chaque rendez-vous. Vous recevez un premier e-mail à l'enregistrement de la demande, puis un second quand Locksee confirme ou, le cas échéant, annule.",
        "Ces e-mails indiquent la prestation, la date, l'heure et le montant. Un rendez-vous pris par téléphone peut être enregistré sans adresse e-mail : la référence est alors communiquée de vive voix.",
        "Un rendez-vous pris par téléphone ou par WhatsApp est soumis aux mêmes conditions qu'un rendez-vous pris en ligne.",
      ],
      en: [
        "An appointment can be booked online on this website, by phone or on WhatsApp. It covers one service, one date and one start time.",
        "Each service blocks the calendar for its whole duration. An appointment is only recorded if the whole service fits in the calendar when you confirm it, without overlapping another appointment; otherwise the slot is declined and no information is kept.",
        "Every recorded appointment gets a reference in the form LBL-A7K3P9: please keep it.",
        "The amount due is calculated by our system from the price of the chosen service. The amount shown at the confirmation step is the amount you will be asked for.",
        "A confirmation is sent to your email address, stating the service, date, time and amount. An appointment taken by phone may be recorded without an email address, in which case the reference is given to you verbally.",
        "An appointment taken by phone or on WhatsApp is subject to the same conditions as one booked online.",
      ],
    },
  },

  /* --------------------------------------------------------------------------
     À RÉDIGER — politique commerciale de Locksee. Rien ici ne se déduit du code.
     -------------------------------------------------------------------------- */
  {
    id: "modification-annulation",
    heading: {
      fr: "Modification et annulation",
      en: "Changes and cancellation",
    },
    status: "TO_CONFIGURE",
    decisions: [
      "Délai avant lequel un rendez-vous peut être déplacé (24 h, 48 h…).",
      "Délai avant lequel une annulation est acceptée, et ce qui s'applique au-delà.",
      "L'acompte versé en ligne est-il remboursable en cas d'annulation par la cliente, et dans quel délai ? (Si Locksee refuse ou annule, il est à rembourser.)",
      "Une pose sur plusieurs séances : comment s'annule ou se déplace la seconde ?",
      "Par quel canal une demande d'annulation est-elle recevable (téléphone, WhatsApp, e-mail) ?",
      "ATTENTION — la FAQ de ce site annonce déjà que Locksee « déplace ou annule le rendez-vous selon les conditions en vigueur ». Ces conditions sont celles de cette section : tant qu'elles sont vides, la FAQ renvoie à un texte qui n'existe pas.",
    ],
    body: null,
  },

  {
    id: "retard-absence",
    heading: {
      fr: "Retard et absence",
      en: "Late arrival and no-show",
    },
    status: "TO_CONFIGURE",
    decisions: [
      "Tolérance de retard avant que le rendez-vous ne soit raccourci ou reporté.",
      "Un retard réduit-il la prestation, ou la décale-t-il si l'agenda le permet ?",
      "Ce qui s'applique en cas d'absence sans prévenir (acompte conservé ?).",
    ],
    body: null,
  },

  {
    id: "deplacement",
    heading: {
      fr: "Déplacement à domicile",
      en: "Home visits",
    },
    status: "TO_CONFIGURE",
    decisions: [
      "Zones desservies et frais de déplacement par zone (valeurs de démonstration : 3 000, 5 000 et 7 000 FCFA, src/config/home-visit.ts).",
      "Temps de trajet par zone (démonstration : 30, 45 et 60 min), bloqué dans l'agenda avant et après le rendez-vous.",
      "Conditions sur place (espace, lumière, point d'eau) et ce qui s'applique si elles ne sont pas réunies.",
    ],
    body: null,
  },

  {
    id: "soins-produits",
    heading: {
      fr: "Produits, allergies et résultat",
      en: "Products, allergies and results",
    },
    status: "TO_CONFIGURE",
    decisions: [
      "Produits utilisés, et comment signaler une allergie ou une sensibilité du cuir chevelu.",
      "Ce qui est garanti après une pose (reprise d'une lock qui se défait, et dans quel délai).",
      "Prestations sur mineures : âge minimum et présence d'un parent.",
      "Limites de responsabilité — à faire valider par un juriste.",
    ],
    body: null,
  },

  /* --------------------------------------------------------------------------
     RÉDIGÉE MAIS INCOMPLÈTE — le corps décrit exactement ce que le site fait ;
     le REMBOURSEMENT d'un paiement déjà encaissé est un arbitrage de Locksee.
     Vérifié : src/features/payments (Wave et Orange Money via Unitech Pay,
     aucune donnée bancaire sur ce site), computeTotal, webhook signé seul à
     marquer un paiement réglé, payment_expired libère le créneau.
     -------------------------------------------------------------------------- */
  {
    id: "paiement",
    heading: {
      fr: "Moyens de paiement",
      en: "Payment methods",
    },
    status: "TO_CONFIGURE",
    decisions: [
      "Paiement en ligne (Wave, Orange Money) : en pause tant que Locksee n'a pas de compte marchand. Les points ci-dessous seront à trancher à son ouverture.",
      "Remboursement d'un paiement en ligne déjà encaissé : dans quels cas, sous quel délai, et selon quelles modalités (les frais d'encaissement ne sont pas restitués par le prestataire).",
      "Taux et plancher de l'acompte : le site applique aujourd'hui 30 % du tarif, arrondi aux 500 FCFA supérieurs, au moins 3 000 FCFA (src/features/booking/deposit.ts).",
    ],
    body: {
      /* Paiement en ligne en pause. À son ouverture, rétablir les paragraphes
         acompte / Unitech Pay / Wave conservés dans docs/PAIEMENT-EN-LIGNE.md. */
      fr: [
        "Le règlement se fait au salon, le jour du rendez-vous. Aucun paiement n'est demandé sur ce site.",
        "Le montant indiqué à la réservation comprend, pour un rendez-vous à domicile, les frais de déplacement de votre zone.",
        "Les montants sont exprimés en francs CFA (XOF), en unités entières.",
      ],
      en: [
        "Payment is made at the salon, on the day of the appointment. No payment is requested on this website.",
        "For a home visit, the amount shown when booking includes the travel fee for your area.",
        "Amounts are shown in CFA francs (XOF), in whole units.",
      ],
    },
  },

  /* --------------------------------------------------------------------------
     RÉDIGÉE MAIS INCOMPLÈTE — décrit ce que le site collecte et envoie.
     Vérifié : customerSchema (champs demandés, reminderOptIn), tâche horaire
     /api/cron/feedback (avis 3 h après la fin puis une relance à 3 jours ;
     rappel la veille ; relance de resserrage une fois par prestation, avec
     accord), ReviewsModeration (publication manuelle), export CSV tracé.
     -------------------------------------------------------------------------- */
  {
    id: "donnees-personnelles",
    heading: {
      fr: "Données personnelles",
      en: "Personal data",
    },
    status: "TO_CONFIGURE",
    decisions: [
      "Durée de conservation des rendez-vous et des coordonnées des clientes.",
      "Responsable du traitement : dénomination exacte et adresse à citer.",
      "Déclaration auprès de la Commission de protection des données personnelles (CDP) : à vérifier, et numéro à citer si elle existe.",
      "Adresse à laquelle une demande d'accès, de correction ou de suppression doit être envoyée.",
      "Lien de désinscription des relances de resserrage (à ajouter au message).",
    ],
    body: {
      fr: [
        "Un rendez-vous demande vos nom et prénom, votre adresse e-mail, votre numéro de téléphone, votre pays, et le cas échéant une note libre. Ces informations servent à gérer votre rendez-vous et à vous envoyer les messages décrits ci-dessous.",
        "La veille d'un rendez-vous confirmé, un rappel vous est envoyé par e-mail.",
        "Si vous l'avez accepté en réservant, un e-mail vous prévient quand votre prochain resserrage approche. Il n'est envoyé qu'une fois par prestation, et jamais si un rendez-vous est déjà prévu.",
        "Trois heures après la fin de votre rendez-vous, une invitation à donner votre avis vous est envoyée, suivie d'une seule relance trois jours plus tard. Un avis déposé interrompt ces envois.",
        "Un avis n'est publié sur ce site qu'après vérification, et uniquement si vous avez autorisé sa publication.",
        "Vos informations sont consultables depuis notre outil de gestion et peuvent être exportées au format tableur ; chaque export est enregistré dans notre journal interne.",
        "Ce site ne vend ni ne loue vos informations à personne.",
      ],
      en: [
        "An appointment asks for your first and last name, email address, phone number, country, and optionally a free-text note. This information is used to manage your appointment and send the messages described below.",
        "The day before a confirmed appointment, a reminder is sent to you by email.",
        "If you agreed when booking, an email tells you when your next retwist is due. It is sent only once per service, and never if an appointment is already booked.",
        "Three hours after your appointment ends, an invitation to leave a review is sent, followed by a single reminder three days later. Leaving a review stops these messages.",
        "A review is only published on this site after it has been checked, and only if you allowed it.",
        "Your information can be consulted from our management tool and exported to a spreadsheet; every export is recorded in our internal log.",
        "This website neither sells nor rents your information to anyone.",
      ],
    },
  },

  {
    id: "mentions-legales",
    heading: {
      fr: "Mentions légales",
      en: "Legal information",
    },
    status: "TO_CONFIGURE",
    decisions: [
      "Dénomination exacte de l'exploitante.",
      "NINEA et RCCM.",
      "Adresse.",
      "Nom de la responsable de la publication.",
      "Hébergeur du site : nom et adresse, une fois l'hébergement choisi.",
    ],
    body: null,
  },
];

/** Une section est complète quand elle est rédigée ET qu'aucune décision ne reste ouverte. */
export function isSectionComplete(section: TermsSection): boolean {
  return section.body !== null && section.decisions.length === 0;
}

/**
 * Les conditions ne sont publiables que si TOUTES les sections sont complètes.
 * Volontairement strict : des conditions partielles sont pires que pas de
 * conditions, parce qu'elles ont l'air d'un document arrêté.
 */
export function termsAreComplete(): boolean {
  return termsSections.every(isSectionComplete);
}

/** Sections encore incomplètes — pour l'avertissement de la page et les docs. */
export function incompleteSections(): TermsSection[] {
  return termsSections.filter((section) => !isSectionComplete(section));
}

/** Nombre total de décisions encore à arrêter par l'exploitant. */
export function openDecisionsCount(): number {
  return termsSections.reduce((total, s) => total + s.decisions.length, 0);
}
