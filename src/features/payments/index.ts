import "server-only";

import { siteConfig } from "@/config/site";
import { routes } from "@/config/routes";
import { localizedPath } from "@/i18n/config";
import {
  ORANGE_QR_VALIDITY_SECONDS,
  createOrangeQrPayment,
  createWavePayment,
  isUnitechConfigured,
} from "@/features/payments/unitech";
import { senegalLocalNumber } from "@/lib/phone";
import type { PaymentInstructions, PaymentMethodId } from "@/types";
import type {
  PaymentEligibility,
  PaymentIntent,
  PaymentMethodDescriptor,
  PaymentProvider,
  PaymentResult,
} from "@/features/payments/types";

/**
 * =============================================================================
 * PAIEMENTS — abstraction fournisseur
 * =============================================================================
 *
 * Aucun secret n'existe côté client : les clés sont lues exclusivement ici,
 * dans du code serveur, depuis les variables d'environnement.
 *
 * Wave et Orange Money passent tous deux par Unitech Pay
 * (https://pay.unitech.sn/documentation/), agrégateur sénégalais qui encaisse
 * les deux sur un seul compte marchand. Conséquence directe : une seule clé
 * d'API — `UNITECH_PAY_API_KEY` — active les deux moyens de paiement.
 *
 * Tant que cette clé est absente, les deux fournisseurs se déclarent non
 * configurés et l'interface ne propose pas l'option. C'est volontaire : mieux
 * vaut une option absente qu'un paiement qui échoue après la saisie.
 * =============================================================================
 */

/* -------------------------------------------------------------------------- */
/*  URL DE RETOUR                                                              */
/* -------------------------------------------------------------------------- */

/**
 * URL de retour transmises au fournisseur.
 *
 * Elles ne servent QU'À ramener le client sur le site : elles ne prouvent
 * aucun paiement et ne déclenchent aucune écriture de statut. Seul le webhook
 * fait foi. C'est la raison pour laquelle les deux pointent vers la même page
 * de paiement, qui interroge le statut réel plutôt que de croire l'URL.
 */
function callbackUrls(reference: string, locale: PaymentIntent["locale"]) {
  const path = localizedPath(routes.bookingPayment(reference), locale);
  return {
    success: `${siteConfig.url}${path}?retour=succes`,
    cancel: `${siteConfig.url}${path}?retour=annule`,
  };
}

/* -------------------------------------------------------------------------- */
/*  PAIEMENT SUR PLACE                                                         */
/* -------------------------------------------------------------------------- */

const onSiteProvider: PaymentProvider = {
  id: "on_site",
  isConfigured: () => true,
  requiresCheckout: false,
  checkEligibility: () => ({ ok: true }),
  async createPayment(): Promise<PaymentResult> {
    // Le règlement a lieu à l'accueil : la réservation est enregistrée
    // immédiatement, le paiement reste dû.
    return { status: "UNPAID" };
  },
};

/* -------------------------------------------------------------------------- */
/*  WAVE                                                                       */
/* -------------------------------------------------------------------------- */

/** Contrôles communs aux deux moyens en ligne. */
function baseEligibility(
  intent: Omit<PaymentIntent, "bookingReference">,
): PaymentEligibility {
  if (!isUnitechConfigured()) return { ok: false, reason: "not_configured" };
  if (intent.amount === null || intent.amount <= 0) {
    return { ok: false, reason: "amount_not_configured" };
  }
  return { ok: true };
}

/**
 * Wave (Sénégal), via Unitech Pay.
 *
 * L'API exige un numéro de mobile sénégalais : c'est lui qui reçoit la demande
 * de paiement. Un visiteur étranger ne peut donc pas payer par ce moyen, et
 * l'éligibilité est vérifiée AVANT d'enregistrer la réservation.
 */
const waveProvider: PaymentProvider = {
  id: "wave",
  isConfigured: isUnitechConfigured,
  requiresCheckout: true,

  checkEligibility(intent) {
    const base = baseEligibility(intent);
    if (!base.ok) return base;
    if (!senegalLocalNumber(intent.customerPhone)) {
      return { ok: false, reason: "phone_not_eligible" };
    }
    return { ok: true };
  },

  async createPayment(intent: PaymentIntent): Promise<PaymentResult> {
    const eligibility = waveProvider.checkEligibility(intent);
    if (!eligibility.ok) return { status: "FAILED", error: `wave_${eligibility.reason}` };

    const customerNumber = senegalLocalNumber(intent.customerPhone);
    // Déjà garanti par `checkEligibility` ; la garde satisfait le typage sans
    // supposer l'ordre des appels.
    if (!customerNumber || intent.amount === null) {
      return { status: "FAILED", error: "wave_phone_not_eligible" };
    }

    const callbacks = callbackUrls(intent.bookingReference, intent.locale);
    const result = await createWavePayment({
      amount: intent.amount,
      customerNumber,
      description: intent.description,
      callbackSuccess: callbacks.success,
      callbackCancel: callbacks.cancel,
    });

    if (!result.ok) {
      return { status: "FAILED", error: result.error, detail: result.detail };
    }

    const { checkoutUrl, reference, transactionId } = result.data;

    /* Sans page de paiement ET sans référence, il n'y a rien à présenter au
       client ni rien à rapprocher du webhook : on échoue franchement plutôt
       que d'afficher une page vide. */
    if (!checkoutUrl) {
      return { status: "FAILED", error: "wave_missing_checkout_url" };
    }

    return {
      status: "PENDING",
      instructions: { checkoutUrl },
      ...(reference ? { providerReference: reference } : {}),
      ...(transactionId ? { providerTransactionId: transactionId } : {}),
    };
  },
};

/* -------------------------------------------------------------------------- */
/*  ORANGE MONEY                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Orange Money (Sénégal), via Unitech Pay, en mode QR code.
 *
 * Mode retenu parmi les trois disponibles : il n'exige pas de numéro de
 * téléphone — donc reste ouvert aux visiteurs étrangers détenteurs d'un compte
 * Orange Money — et fonctionne sur ordinateur (QR scanné) comme sur mobile
 * (liens d'ouverture de Max It et d'Orange Money).
 *
 * Contrepartie assumée : le QR expire en 5 minutes. La page de paiement
 * affiche ce délai et permet de régénérer la transaction.
 */
const orangeMoneyProvider: PaymentProvider = {
  id: "orange_money",
  isConfigured: isUnitechConfigured,
  requiresCheckout: true,

  checkEligibility: baseEligibility,

  async createPayment(intent: PaymentIntent): Promise<PaymentResult> {
    const eligibility = orangeMoneyProvider.checkEligibility(intent);
    if (!eligibility.ok) {
      return { status: "FAILED", error: `orange_money_${eligibility.reason}` };
    }
    if (intent.amount === null) {
      return { status: "FAILED", error: "orange_money_amount_not_configured" };
    }

    const callbacks = callbackUrls(intent.bookingReference, intent.locale);
    const result = await createOrangeQrPayment({
      amount: intent.amount,
      reference: intent.bookingReference,
      description: intent.description,
      callbackSuccess: callbacks.success,
      callbackCancel: callbacks.cancel,
    });

    if (!result.ok) {
      return { status: "FAILED", error: result.error, detail: result.detail };
    }

    const { qrCode, deepLinks, message, reference, transactionId, validitySeconds } =
      result.data;

    if (!qrCode && !deepLinks && !message) {
      return { status: "FAILED", error: "orange_money_empty_instructions" };
    }

    const validity = validitySeconds ?? ORANGE_QR_VALIDITY_SECONDS;
    const instructions: PaymentInstructions = {
      ...(qrCode ? { qrCode } : {}),
      ...(deepLinks ? { deepLinks } : {}),
      ...(message ? { message } : {}),
      expiresAt: new Date(Date.now() + validity * 1000).toISOString(),
    };

    return {
      status: "PENDING",
      instructions,
      // L'API renvoie notre propre référence ; on garde la sienne si elle diffère.
      providerReference: reference ?? intent.bookingReference,
      ...(transactionId ? { providerTransactionId: transactionId } : {}),
    };
  },
};

/* -------------------------------------------------------------------------- */
/*  REGISTRE                                                                   */
/* -------------------------------------------------------------------------- */

const providers: Record<PaymentMethodId, PaymentProvider> = {
  on_site: onSiteProvider,
  wave: waveProvider,
  orange_money: orangeMoneyProvider,
};

export function getPaymentProvider(id: PaymentMethodId): PaymentProvider {
  return providers[id];
}

/** Moyens de paiement exposés au tunnel de réservation. */
export function paymentMethodDescriptors(): PaymentMethodDescriptor[] {
  return (Object.keys(providers) as PaymentMethodId[]).map((id) => ({
    id,
    available: providers[id].isConfigured(),
    requiresCheckout: providers[id].requiresCheckout,
    requiresSenegalPhone: id === "wave",
  }));
}

export function isPaymentMethodAvailable(id: PaymentMethodId): boolean {
  return providers[id]?.isConfigured() ?? false;
}
