/**
 * Acompte demandé en ligne.
 *
 * Le paiement Wave / Orange Money n'encaisse que l'acompte : il bloque le
 * créneau (une pose peut immobiliser la journée de Locksee) sans faire payer
 * d'avance une prestation dont la durée exacte dépend des cheveux. Le reste se
 * règle au salon. Le paiement sur place n'a pas d'acompte.
 *
 * Taux et plancher sont des valeurs de travail, à valider avec Locksee
 * (docs/CONDITIONS-A-VALIDER.md). Fonctions pures, testées (`npm test`).
 */
export const DEPOSIT_RATE = 0.3;
export const DEPOSIT_MIN = 3_000;

/** 30 % du total, arrondi aux 500 FCFA supérieurs, au moins 3 000, jamais plus que le total. */
export function computeDeposit(total: number): number {
  if (total <= 0) return 0;
  const deposit = Math.max(DEPOSIT_MIN, Math.ceil((total * DEPOSIT_RATE) / 500) * 500);
  return Math.min(deposit, total);
}

/** Montant réellement demandé au fournisseur de paiement. */
export function amountDueOnline(payment: {
  amount: number | null;
  deposit?: number | null;
}): number | null {
  return payment.deposit ?? payment.amount;
}

/** Reste à régler au salon, une fois l'acompte versé. */
export function remainingAtSalon(payment: {
  amount: number | null;
  deposit?: number | null;
}): number | null {
  if (payment.amount === null) return null;
  return payment.amount - (payment.deposit ?? 0);
}
