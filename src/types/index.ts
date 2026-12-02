/**
 * Types metier partages entre le front, l'admin et l'API.
 * Ces types miroitent volontairement le schema Prisma (prisma/schema.prisma).
 */

export type Locale = "fr" | "en";

/**
 * Provenance d'une donnee. Permet de distinguer sans ambiguite ce qui est
 * reel, ce qui reste a fournir par le client, et ce qui est une demonstration.
 */
export type DataStatus = "REAL" | "TO_CONFIGURE" | "DEMO";

export type Role = "OWNER" | "STAFF";

export type BookingStatus =
  | "PENDING"
  | "CONFIRMED"
  | "CANCELLED"
  | "COMPLETED";

export type PaymentStatus = "UNPAID" | "PENDING" | "PAID" | "REFUNDED" | "FAILED";

export type PaymentMethodId = "on_site" | "wave" | "orange_money";

export type ActivityStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export type NotificationChannel = "email" | "sms" | "whatsapp" | "log";

export type NotificationStatus = "QUEUED" | "SENT" | "FAILED" | "SKIPPED";

/** Un media du site. `src` est null tant que le client n'a pas fourni le fichier. */
export interface MediaAsset {
  id: string;
  /** Chemin public (ex: /media/quad/quad-01.webp) ou null si non fourni. */
  src: string | null;
  /** Texte alternatif — obligatoire des qu'une image reelle est fournie. */
  alt: string;
  width?: number;
  height?: number;
  /** Teinte du placeholder genere quand `src` est null. */
  tone?: "rose" | "sand" | "clay" | "deep";
  caption?: string;
  kind?: "image" | "video";
  status: DataStatus;
}

/** Source du visualiseur 360. Trois modes, degradation progressive garantie. */
export type Experience360Source =
  | { mode: "frames"; frames: string[]; alt: string }
  | { mode: "video"; src: string; poster?: string; alt: string }
  | { mode: "fallback"; image: MediaAsset };

export interface ActivityPricing {
  /** Montant en plus petite unite (XOF n'a pas de centimes : 1 = 1 FCFA). */
  amount: number | null;
  currency: "XOF";
  /** Unite de facturation. */
  unit: "per_person" | "per_group" | "per_vehicle" | "per_boat";
  status: DataStatus;
  /** Precision affichee sous le prix (ex: "par personne, equipement inclus"). */
  note?: string;
}

/**
 * Formule tarifaire d'une activité.
 *
 * Les Roses du Lac ne vend pas un prix unique par activité, mais des paliers de
 * durée : 30 min de quad, 1 h, 1 h 30, 2 h 10. Le prix ET la durée du créneau
 * dépendent donc de la formule choisie. Modéliser cela est indispensable :
 * sans formule, la réservation porterait sur autre chose que ce que le client
 * achète réellement.
 */
export interface ActivityFormula {
  id: string;
  durationMinutes: number;
  /** Prix en FCFA (le XOF n'a pas de sous-unité). */
  price: number;
  unit: "per_person" | "per_group" | "per_vehicle" | "per_boat";
  /** Précision affichée à côté de la durée (ex. « cheval », « + pirogue »). */
  label?: string;
  status: DataStatus;
}

/**
 * Modifications d'un pack apportées depuis l'administration.
 *
 * Seuls les champs commerciaux sont modifiables : prix, mise en avant,
 * contenu, condition d'accès, publication. La photo et l'identifiant restent
 * sous contrôle de version — changer un visuel demande de déposer un fichier,
 * ce qui n'est pas une opération de gestion quotidienne.
 */
export interface PackOverride {
  price?: number;
  unit?: "per_person" | "per_couple";
  badge?: string | null;
  includes?: string[];
  condition?: string | null;
  published?: boolean;
  updatedAt?: string;
}

export interface ActivityFaqItem {
  question: string;
  answer: string;
}

export interface Activity {
  id: string;
  slug: string;
  /** Cle i18n de la categorie (quad, dromadaire, pirogue, ...). */
  category: string;
  /**
   * Formules vendues, par durée croissante. C'est la source de vérité des
   * tarifs ; `pricing` en est dérivé (« à partir de »).
   */
  formulas: ActivityFormula[];
  /** Duree en minutes. Dérivée de la formule la plus courte. */
  durationMinutes: number | null;
  /** Nombre maximum de participants par creneau. */
  capacityPerSlot: number;
  minParticipants: number;
  maxParticipantsPerBooking: number;
  pricing: ActivityPricing;
  status: ActivityStatus;
  /** Ordre d'affichage sur la page /activites. */
  order: number;
  cover: MediaAsset;
  gallery: MediaAsset[];
  viewer360?: Experience360Source;
  /** Horaires de depart proposes, format "HH:mm", heure locale Dakar. */
  slotTimes: string[];
  /** Jours de la semaine ouverts : 0 = dimanche ... 6 = samedi. */
  openWeekdays: number[];
  /**
   * Délai avant le prochain resserrage, en jours (pose, resserrage).
   * Absent = la prestation n'appelle pas de relance (conseil, soin).
   */
  retwistAfterDays?: number;
  highlightIcons: string[];
  dataStatus: DataStatus;
}

/** Contenu traduit d'une activite (separe des donnees structurelles). */
export interface ActivityContent {
  title: string;
  tagline: string;
  shortDescription: string;
  longDescription: string[];
  included: string[];
  toBring: string[];
  goodToKnow: string[];
  faq: ActivityFaqItem[];
  seo: { title: string; description: string };
}

export interface TimeSlot {
  time: string;
  capacity: number;
  booked: number;
  available: boolean;
  /** Raison d'indisponibilite, pour l'affichage et l'accessibilite. */
  reason?: "full" | "closed" | "past" | "blocked";
}

export interface DayAvailability {
  /** Date ISO locale : YYYY-MM-DD. */
  date: string;
  open: boolean;
  slots: TimeSlot[];
}

export interface Customer {
  firstName: string;
  lastName: string;
  /**
   * `null` quand la reservation a ete prise par telephone : beaucoup de
   * clients n'ont pas d'e-mail, ou ne le donnent pas au telephone. Le type
   * oblige chaque appelant a traiter ce cas plutot que d'envoyer un message
   * dans le vide.
   */
  email: string | null;
  phone: string;
  country: string;
  locale: Locale;
  notes?: string;
  /**
   * Accord donné en réservant pour recevoir la relance de resserrage.
   * Absent = pas d'accord : une réservation téléphonique ne le recueille pas.
   */
  reminderOptIn?: boolean;
}

export interface BookingOptionSelection {
  id: string;
  quantity: number;
  unitPrice: number | null;
}

/**
 * Consignes de paiement renvoyees par le fournisseur.
 *
 * Elles ne sont PAS interchangeables : Wave renvoie une page de paiement
 * hebergee, Orange Money un QR code double d'un lien d'application. Les
 * stocker separement plutot que de les reduire a une seule URL evite d'avoir a
 * deviner, cote interface, ce que le fournisseur a reellement envoye.
 *
 * Elles sont conservees sur la reservation pour une raison concrete : le client
 * ferme souvent l'onglet puis revient par le lien de son e-mail. Sans elles, il
 * faudrait recreer une transaction a chaque retour.
 */
export interface PaymentInstructions {
  /** Page de paiement hebergee par le fournisseur (Wave). */
  checkoutUrl?: string;
  /** QR code pret a afficher, au format `data:image/png;base64,...`. */
  qrCode?: string;
  /** Liens d'ouverture directe d'application, par application (MAXIT, OM). */
  deepLinks?: Record<string, string>;
  /** Consigne a suivre sur le telephone, telle que renvoyee par l'operateur. */
  message?: string;
  /** Fin de validite ISO. Un QR Orange Money expire en 5 minutes. */
  expiresAt?: string;
}

export interface Booking {
  id: string;
  /** Reference lisible communiquee au client : LRDL-XXXXXX. */
  reference: string;
  activityId: string;
  /** Formule choisie : détermine la durée et le prix réellement vendus. */
  formulaId: string | null;
  date: string;
  time: string;
  /**
   * Durée occupée dans l'agenda, figée à la réservation. Absente sur les
   * réservations plus anciennes : une heure par défaut (availability/overlap).
   */
  durationMinutes?: number;
  /**
   * Rendez-vous à domicile : zone, adresse, frais et trajet figés à la
   * réservation (config/home-visit.ts). Absent = au salon.
   */
  homeVisit?: {
    zoneId: string;
    zoneLabel: string;
    address: string;
    fee: number;
    travelMinutes: number;
  } | null;
  participants: number;
  options: BookingOptionSelection[];
  customer: Customer;
  status: BookingStatus;
  payment: {
    method: PaymentMethodId;
    status: PaymentStatus;
    /** Total en FCFA, null si le tarif n'est pas encore configure. */
    amount: number | null;
    /**
     * Acompte encaissé en ligne (Wave, Orange Money). C'est lui, et non le
     * total, que le fournisseur réclame ; le reste se règle au salon.
     * Absent pour un paiement sur place (features/booking/deposit.ts).
     */
    deposit?: number | null;
    /**
     * Reference de la transaction chez le fournisseur.
     *
     * C'est la seule cle de rapprochement avec le webhook : Wave genere
     * lui-meme sa reference et n'accepte pas la notre. Sans elle, un paiement
     * confirme serait impossible a rattacher a une reservation.
     */
    reference?: string;
    providerTransactionId?: string;
    instructions?: PaymentInstructions;
    /**
     * Horodatage de l'evenement fournisseur ayant fixe le statut.
     *
     * Il rend le traitement du webhook idempotent : un evenement rejoue, ou
     * arrive en retard apres un evenement plus recent, est ignore au lieu
     * d'ecraser un paiement deja regle.
     */
    settledAt?: string;
  };
  /** Jeton opaque servant l'URL /experience-feedback/:token. */
  feedbackToken: string;
  /**
   * Horodatage de la demande d'avis, et de l'unique relance.
   *
   * Ils existent pour une seule raison : garantir qu'un client ne reçoit JAMAIS
   * deux fois le même message. La tâche planifiée peut se rejouer sans risque —
   * un envoi déjà effectué est un envoi qui ne repart pas.
   *
   * `undefined` sur les réservations créées avant l'ajout du champ.
   */
  feedbackRequestedAt?: string | null;
  feedbackReminderAt?: string | null;
  /** Rappel de la veille, et relance de resserrage : même garantie d'envoi unique. */
  reminderSentAt?: string | null;
  retwistReminderAt?: string | null;
  /** Relance faite à la main sur WhatsApp, depuis l'écran Relances de l'admin. */
  whatsappRelanceAt?: string | null;
  createdAt: string;
  updatedAt: string;
  source: "web" | "admin";
}

export interface Review {
  id: string;
  bookingId: string;
  activityId: string;
  rating: number;
  comment: string;
  authorFirstName: string;
  createdAt: string;
  /** Une review n'est publiee sur le site qu'apres moderation explicite. */
  published: boolean;
}

export interface SlotBlock {
  id: string;
  activityId: string;
  date: string;
  /** null = journee entiere bloquee. */
  time: string | null;
  reason: string;
  createdAt: string;
}

export interface CapacityOverride {
  id: string;
  activityId: string;
  date: string;
  time: string;
  capacity: number;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  channel: NotificationChannel;
  template: string;
  to: string;
  status: NotificationStatus;
  error?: string;
  payload: Record<string, unknown>;
  createdAt: string;
}
