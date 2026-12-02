import { z } from "zod";

/**
 * Validation des paramètres de l'établissement.
 *
 * Principe de saisie : une chaîne vide signifie « pas encore communiqué » et
 * devient `null`. Le propriétaire peut donc effacer un champ sans que le site
 * réaffiche une ancienne valeur.
 *
 * Rejouée côté serveur dans l'action d'administration — la validation du
 * navigateur ne compte jamais.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9][0-9\s().-]{6,19}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Chaîne facultative : vide -> null, sinon nettoyée. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === "" ? null : value))
    .nullable();

const optionalMatching = (pattern: RegExp, max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .refine((value) => value === null || pattern.test(value), { message });

const optionalUrl = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .refine(
      (value) => value === null || /^https?:\/\/.+/.test(value),
      { message: "L'adresse doit commencer par https://" },
    );

export const openingHoursDaySchema = z.object({
  weekday: z.number().int().min(0).max(6),
  closed: z.boolean(),
  open: z.string().regex(TIME_RE),
  close: z.string().regex(TIME_RE),
});

export const settingsUpdateSchema = z.object({
  phone: optionalMatching(PHONE_RE, 30, "Numéro de téléphone incorrect."),
  whatsapp: optionalMatching(PHONE_RE, 30, "Numéro WhatsApp incorrect."),
  email: optionalMatching(EMAIL_RE, 160, "Adresse e-mail incorrecte."),

  addressLine: optionalText(200),
  city: optionalText(120),
  // Coordonnées : les deux ou aucune. Une latitude seule n'a pas de sens.
  coordinates: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
    })
    .nullable(),
  googleMapsUrl: optionalUrl(400),
  distanceFromDakar: optionalText(120),

  openingHours: z.array(openingHoursDaySchema).length(7).nullable(),

  googleReviewUrl: optionalUrl(400),
  googlePlaceId: optionalText(120),

  companyName: optionalText(160),
  registration: optionalText(80),
  foundedYear: z
    .number()
    .int()
    .min(1900)
    .max(new Date().getFullYear())
    .nullable(),
});

export type SettingsUpdateInput = z.infer<typeof settingsUpdateSchema>;
