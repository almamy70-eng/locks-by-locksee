/**
 * Numéros de téléphone sénégalais.
 *
 * Volontairement hors de `features/payments` : la même règle doit s'appliquer
 * dans le navigateur, qui prévient le client avant la validation, et sur le
 * serveur, qui décide. Deux implémentations finiraient par diverger, et c'est
 * le client qui en paierait le prix — prévenu que son numéro convient, puis
 * refusé à l'étape suivante.
 */

/**
 * Ramène un numéro saisi librement au format local sénégalais à 9 chiffres,
 * seul format accepté par Unitech Pay (`771234567`).
 *
 * Retourne `null` pour tout numéro étranger. Ce cas n'est pas marginal : une
 * partie de la clientèle est étrangère, et un numéro français ne peut pas
 * porter un paiement Wave Sénégal. L'appelant doit alors proposer autre chose
 * plutôt que de laisser l'API refuser au dernier moment.
 */
export function senegalLocalNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");

  // +221 77 123 45 67 -> 771234567
  const local = digits.startsWith("221") ? digits.slice(3) : digits;

  if (local.length !== 9) return null;
  // Mobiles sénégalais : 70, 75, 76, 77, 78, 79.
  if (!/^7[05-9]\d{7}$/.test(local)) return null;

  return local;
}

export function isSenegalMobile(phone: string): boolean {
  return senegalLocalNumber(phone) !== null;
}
