import type {
  Locale,
  PaymentInstructions,
  PaymentMethodId,
  PaymentStatus,
} from "@/types";

export interface PaymentIntent {
  bookingReference: string;
  /** Montant en FCFA. null quand le tarif n'est pas encore configuré. */
  amount: number | null;
  currency: "XOF";
  customerPhone: string;
  /** null : reservation prise par telephone, sans e-mail connu. */
  customerEmail: string | null;
  description: string;
  /** Langue du client : les URL de retour sont préfixées en conséquence. */
  locale: Locale;
}

export interface PaymentResult {
  status: PaymentStatus;
  /**
   * Consignes à présenter au client (page Wave, QR Orange Money…).
   *
   * Remplace l'ancienne URL de redirection unique : un QR code n'est pas une
   * redirection, et rediriger vers un lien d'application depuis un ordinateur
   * aboutit à une page blanche.
   */
  instructions?: PaymentInstructions;
  providerReference?: string;
  providerTransactionId?: string;
  /** Message technique — jamais affiché tel quel au client. */
  error?: string;
  /** Message du fournisseur, conservé pour le journal d'exploitation. */
  detail?: string;
}

/**
 * Raison pour laquelle un moyen de paiement configuré reste inutilisable pour
 * CETTE réservation.
 *
 * La distinction compte : « non configuré » se règle par le propriétaire,
 * « numéro non éligible » se règle par le client en changeant de moyen. Les
 * confondre produirait un message d'erreur faux dans les deux cas.
 */
export type PaymentEligibility =
  | { ok: true }
  | { ok: false; reason: "not_configured" | "amount_not_configured" | "phone_not_eligible" };

export interface PaymentProvider {
  id: PaymentMethodId;
  /**
   * Un fournisseur non configuré n'est jamais proposé au client : le tunnel
   * masque l'option plutôt que de la laisser échouer au dernier moment.
   */
  isConfigured(): boolean;
  /**
   * Le paiement passe-t-il par une étape en ligne après la réservation ?
   *
   * Faux pour le règlement sur place, vrai sinon. C'est ce qui décide si le
   * client part vers la page de paiement ou directement vers la confirmation.
   */
  requiresCheckout: boolean;
  /** Vérifié AVANT d'écrire la réservation, pour ne pas créer d'orpheline. */
  checkEligibility(intent: Omit<PaymentIntent, "bookingReference">): PaymentEligibility;
  createPayment(intent: PaymentIntent): Promise<PaymentResult>;
}

/** Détail public d'un moyen de paiement, sérialisable vers le client. */
export interface PaymentMethodDescriptor {
  id: PaymentMethodId;
  available: boolean;
  requiresCheckout: boolean;
  /**
   * Le moyen exige un numéro mobile sénégalais. L'interface peut ainsi
   * prévenir avant la validation, au lieu de refuser après.
   */
  requiresSenegalPhone: boolean;
}
