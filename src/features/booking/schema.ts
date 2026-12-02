import { z } from "zod";

/**
 * Schéma partagé client / serveur.
 *
 * Côté client il alimente la validation du formulaire ; côté serveur il est
 * REJOUÉ intégralement avant toute écriture. La validation client est un
 * confort d'interface, jamais une garantie.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9][0-9\s().-]{6,19}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export const customerSchema = z.object({
  firstName: z.string().trim().min(2).max(60),
  lastName: z.string().trim().min(2).max(60),
  email: z.string().trim().max(160).regex(EMAIL_RE),
  phone: z.string().trim().max(30).regex(PHONE_RE),
  country: z.string().trim().min(2).max(60),
  locale: z.enum(["fr", "en"]),
  notes: z.string().trim().max(500).optional(),
  /** Case non cochée par défaut : l'accord doit être un geste de la cliente. */
  reminderOptIn: z.boolean().optional(),
});

export const bookingOptionSchema = z.object({
  id: z.string().trim().min(1).max(40),
  quantity: z.number().int().min(1).max(20),
});

export const createBookingSchema = z.object({
  activityId: z.string().trim().min(1).max(60),
  /** Formule choisie : determine la duree et le prix reellement vendus. */
  formulaId: z.string().trim().min(1).max(60),
  date: z.string().regex(ISO_DATE_RE),
  time: z.string().regex(TIME_RE),
  participants: z.number().int().min(1).max(50),
  options: z.array(bookingOptionSchema).max(10).default([]),
  customer: customerSchema,
  paymentMethod: z.enum(["on_site", "wave", "orange_money"]),
  /** Absent = au salon. Frais et trajet viennent de la zone, côté serveur. */
  homeVisit: z
    .object({
      zoneId: z.string().trim().min(1).max(40),
      address: z.string().trim().min(5).max(200),
    })
    .optional(),
  /** Anti-spam passif : champ invisible qui doit rester vide. */
  website: z.string().max(0).optional(),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type CustomerInput = z.infer<typeof customerSchema>;

export const feedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1500).default(""),
  consentToPublish: z.boolean().default(false),
});

export type FeedbackInput = z.infer<typeof feedbackSchema>;

/**
 * Reservation saisie depuis l'administration (telephone, WhatsApp, visite).
 *
 * Trois differences assumees avec le tunnel public :
 *   - l'e-mail est facultatif : au telephone, on ne l'obtient pas toujours ;
 *   - aucun moyen de paiement en ligne n'est impose ;
 *   - la capacite peut etre depassee, mais seulement sur decision explicite.
 */
export const adminBookingCreateSchema = z.object({
  activityId: z.string().trim().min(1).max(60),
  formulaId: z.string().trim().min(1).max(60),
  date: z.string().regex(ISO_DATE_RE),
  time: z.string().regex(TIME_RE),
  participants: z.number().int().min(1).max(50),
  firstName: z.string().trim().min(2).max(60),
  lastName: z.string().trim().min(2).max(60),
  phone: z.string().trim().max(30).regex(PHONE_RE),
  email: z
    .string()
    .trim()
    .max(160)
    .regex(EMAIL_RE)
    .nullable()
    .catch(null)
    .default(null),
  country: z.string().trim().min(2).max(60).default("Sénégal"),
  locale: z.enum(["fr", "en"]).default("fr"),
  notes: z.string().trim().max(500).default(""),
  status: z.enum(["PENDING", "CONFIRMED"]).default("CONFIRMED"),
  paymentMethod: z.enum(["on_site", "wave", "orange_money"]).default("on_site"),
  paymentStatus: z.enum(["UNPAID", "PENDING", "PAID"]).default("UNPAID"),
  /**
   * Le proprietaire connait son parc mieux que la base : un quad revenu de
   * reparation n'y figure pas. Le depassement reste donc possible, mais il
   * doit etre coche sciemment — jamais silencieux.
   */
  allowOverbooking: z.boolean().default(false),
  /** N'envoyer une confirmation que si l'e-mail existe ET que l'admin le demande. */
  notifyCustomer: z.boolean().default(false),
});

export type AdminBookingCreateInput = z.infer<typeof adminBookingCreateSchema>;

export const adminBookingUpdateSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"]).optional(),
  date: z.string().regex(ISO_DATE_RE).optional(),
  time: z.string().regex(TIME_RE).optional(),
  participants: z.number().int().min(1).max(50).optional(),
  paymentStatus: z
    .enum(["UNPAID", "PENDING", "PAID", "REFUNDED", "FAILED"])
    .optional(),
});

/** Une formule vendue : une durée, un prix, une éventuelle précision. */
export const activityFormulaSchema = z.object({
  id: z.string().trim().min(1).max(60),
  durationMinutes: z.number().int().min(5).max(1440),
  price: z.number().int().min(0).max(100_000_000),
  unit: z.enum(["per_person", "per_group", "per_vehicle", "per_boat"]),
  label: z.string().trim().max(80).optional(),
  status: z.enum(["REAL", "TO_CONFIGURE", "DEMO"]),
});

export const adminActivityUpdateSchema = z.object({
  /**
   * Les formules remplacent l'ancien prix unique : ce sont elles qui portent
   * durée ET tarif. Une liste vide est acceptée — c'est ainsi que le
   * propriétaire retire temporairement une activité de la vente sans la
   * dépublier.
   */
  formulas: z.array(activityFormulaSchema).max(12).optional(),
  capacityPerSlot: z.number().int().min(1).max(200).optional(),
  minParticipants: z.number().int().min(1).max(50).optional(),
  maxParticipantsPerBooking: z.number().int().min(1).max(50).optional(),
  priceNote: z.string().trim().max(160).optional(),
  slotTimes: z.array(z.string().regex(TIME_RE)).max(24).optional(),
  openWeekdays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
});

/** Champs commerciaux d'un pack, modifiables depuis l'administration. */
export const adminPackUpdateSchema = z.object({
  price: z.number().int().min(0).max(100_000_000),
  unit: z.enum(["per_person", "per_couple"]),
  badge: z.string().trim().max(40).nullable(),
  includes: z.array(z.string().trim().min(1).max(160)).max(12),
  condition: z.string().trim().max(160).nullable(),
  published: z.boolean(),
});

export const blockSlotSchema = z.object({
  activityId: z.string().min(1),
  date: z.string().regex(ISO_DATE_RE),
  time: z.string().regex(TIME_RE).nullable(),
  reason: z.string().trim().max(160).default(""),
});

export const capacitySchema = z.object({
  activityId: z.string().min(1),
  date: z.string().regex(ISO_DATE_RE),
  time: z.string().regex(TIME_RE),
  capacity: z.number().int().min(0).max(200),
});
