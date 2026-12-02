import "server-only";

import { findFormula } from "@/config/activities";
import { formatDuration } from "@/lib/date";
import type { Activity, Booking } from "@/types";

/**
 * Export CSV des réservations.
 *
 * Deux pièges, tous deux traités ici plutôt que laissés au hasard du tableur.
 *
 * 1. L'ENCODAGE. Le fichier est destiné à Excel sur un poste francophone.
 *    Sans marque d'ordre des octets (BOM), Excel lit l'UTF-8 comme de l'ANSI
 *    et « Lefèvre » devient « LefÃ¨vre ». Et le séparateur attendu par Excel
 *    en configuration française est le point-virgule, pas la virgule : avec
 *    une virgule, tout atterrit dans une seule colonne.
 *
 * 2. L'INJECTION DE FORMULES. Le champ « notes » est saisi librement, et une
 *    partie vient du formulaire public. Une note commençant par « = » est
 *    interprétée par Excel comme une formule — c'est un vecteur d'attaque
 *    connu, pas une hypothèse d'école. Ces valeurs sont neutralisées.
 */

/** Séparateur attendu par Excel en configuration française. */
const SEPARATOR = ";";

/** Marque d'ordre des octets : sans elle, Excel casse les accents. */
const BOM = "﻿";

/**
 * Neutralise une cellule susceptible d'être lue comme une formule.
 *
 * Excel, LibreOffice et Google Sheets évaluent toute cellule commençant par
 * `=`, `+`, `-` ou `@`. Préfixer d'une apostrophe force le texte.
 *
 * `=`, `@`, tabulation et retour chariot sont toujours neutralisés : ce sont
 * les amorces réelles des attaques connues (`=cmd|…`, `@SUM`, DDE).
 *
 * `+` et `-` demandent plus de finesse. Tous les téléphones d'ici commencent
 * par « +221 » : les préfixer d'une apostrophe abîmerait chaque ligne de
 * l'export sans rien protéger. Une valeur faite uniquement de chiffres,
 * d'espaces et de ponctuation d'appel ne peut construire aucune formule — cet
 * alphabet ne contient ni lettre, ni `!`, ni référence de cellule. Elle passe
 * donc telle quelle ; au moindre autre caractère, la neutralisation revient.
 */
const PHONE_SHAPED = /^[+-][0-9 ().+-]*$/;

function neutralize(value: string): string {
  if (/^[=@\t\r]/.test(value)) return `'${value}`;
  if (/^[+-]/.test(value) && !PHONE_SHAPED.test(value)) return `'${value}`;
  return value;
}

/** Échappement CSV : guillemets doublés, cellule toujours encadrée. */
function cell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '""';
  const text = neutralize(String(value).replace(/\r?\n/g, " ").trim());
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return BOM + rows.map((row) => row.map(cell).join(SEPARATOR)).join("\r\n");
}

const STATUS_LABELS: Record<Booking["status"], string> = {
  PENDING: "En attente",
  CONFIRMED: "Confirmée",
  COMPLETED: "Terminée",
  CANCELLED: "Annulée",
};

const PAYMENT_STATUS_LABELS: Record<Booking["payment"]["status"], string> = {
  UNPAID: "Non réglé",
  PENDING: "En cours",
  PAID: "Réglé",
  REFUNDED: "Remboursé",
  FAILED: "Échec",
};

const PAYMENT_METHOD_LABELS: Record<Booking["payment"]["method"], string> = {
  on_site: "Sur place",
  wave: "Wave",
  orange_money: "Orange Money",
};

const DURATION_LABELS = { minutes: "min", hours: "h" };

const HEADERS = [
  "Référence",
  "Date",
  "Heure",
  "Activité",
  "Formule",
  "Participants",
  "Prénom",
  "Nom",
  "Téléphone",
  "E-mail",
  "Pays",
  "Langue",
  "Notes",
  "Statut",
  "Paiement",
  "Règlement",
  "Montant (FCFA)",
  "Origine",
  "Enregistrée le",
];

/**
 * Le montant sort en nombre brut, sans espace ni « F CFA ».
 *
 * `formatPrice` produit « 150 000 F CFA » avec une espace insécable étroite :
 * lisible à l'écran, inutilisable dans un tableur, qui n'y verrait que du
 * texte impossible à additionner. Un total de chiffre d'affaires est
 * précisément ce qu'on vient chercher dans un export.
 */
export function bookingsToCsv(
  bookings: Booking[],
  activities: Activity[],
  titleById: Map<string, string>,
): string {
  const activityById = new Map(activities.map((a) => [a.id, a]));

  const rows: (string | number | null)[][] = [HEADERS];

  for (const booking of bookings) {
    const activity = activityById.get(booking.activityId);
    const formula = activity ? findFormula(activity, booking.formulaId) : null;

    const formulaLabel = formula
      ? (formula.label ??
        formatDuration(formula.durationMinutes, DURATION_LABELS) ??
        formula.id)
      : "";

    rows.push([
      booking.reference,
      booking.date,
      booking.time,
      titleById.get(booking.activityId) ?? booking.activityId,
      formulaLabel,
      booking.participants,
      booking.customer.firstName,
      booking.customer.lastName,
      booking.customer.phone,
      /* Réservation téléphonique sans e-mail : cellule vide, pas « null ». */
      booking.customer.email ?? "",
      booking.customer.country,
      booking.customer.locale === "fr" ? "Français" : "Anglais",
      booking.customer.notes ?? "",
      STATUS_LABELS[booking.status],
      PAYMENT_METHOD_LABELS[booking.payment.method],
      PAYMENT_STATUS_LABELS[booking.payment.status],
      booking.payment.amount ?? "",
      booking.source === "admin" ? "Saisie interne" : "Site web",
      booking.createdAt.slice(0, 10),
    ]);
  }

  return toCsv(rows);
}

/** Nom de fichier daté : plusieurs exports ne s'écrasent pas dans Téléchargements. */
export function csvFilename(from?: string, to?: string): string {
  const suffix = from && to ? `_${from}_${to}` : from ? `_depuis-${from}` : "";
  const stamp = new Date().toISOString().slice(0, 10);
  return `reservations_${stamp}${suffix}.csv`;
}
