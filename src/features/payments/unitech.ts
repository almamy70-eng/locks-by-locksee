import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/**
 * =============================================================================
 * UNITECH PAY — client API
 * =============================================================================
 *
 * Agrégateur sénégalais encaissant Wave et Orange Money sur un seul compte
 * marchand. Documentation : https://pay.unitech.sn/documentation/
 *
 * Particularités de cette API, qui expliquent la forme du code ci-dessous :
 *
 *   - une seule URL, l'opération passant par `?action=` et non par le chemin ;
 *   - la clé d'API sert DEUX usages : jeton `Bearer` des appels sortants ET
 *     secret HMAC de vérification des webhooks entrants ;
 *   - les réponses sont enveloppées dans `{ success, data | message }`, donc un
 *     HTTP 200 ne signifie pas que l'opération a réussi ;
 *   - aucun environnement de test n'est documenté. Il n'y a donc pas de mode
 *     bac à sable à simuler : tant que la clé est absente, le moyen de paiement
 *     n'est simplement pas proposé au client.
 *
 * Ce module ne fait QUE parler à l'API. Il ne connaît ni les réservations, ni
 * la base de données : c'est `src/features/payments/index.ts` qui fait le lien.
 * =============================================================================
 */

const DEFAULT_BASE_URL = "https://api.unitech.sn/api.php";

/** Au-delà, on rend la main : une réservation ne doit pas attendre l'API. */
const REQUEST_TIMEOUT_MS = 12_000;

/** Durée de validité d'un QR code Orange Money, en secondes (valeur API). */
export const ORANGE_QR_VALIDITY_SECONDS = 300;

function baseUrl(): string {
  return (process.env.UNITECH_PAY_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
}

function apiKey(): string | null {
  const value = process.env.UNITECH_PAY_API_KEY?.trim();
  return value ? value : null;
}

/**
 * Secret de vérification des webhooks.
 *
 * La documentation signe avec la clé d'API elle-même. La variable dédiée reste
 * acceptée au cas où le tableau de bord permettrait un jour de les séparer :
 * une rotation de clé d'API ne doit pas obliger à redéployer le webhook.
 */
function webhookSecret(): string | null {
  const dedicated = process.env.UNITECH_PAY_WEBHOOK_SECRET?.trim();
  if (dedicated) return dedicated;
  return apiKey();
}

export function isUnitechConfigured(): boolean {
  return apiKey() !== null;
}

/* ========================================================================== */
/*  ENVELOPPE ET TRANSPORT                                                     */
/* ========================================================================== */

export type UnitechAction =
  | "create_wave_payment"
  | "create_orange_qr"
  | "create_orange_maxit"
  | "create_orange_om"
  | "configure_webhook"
  | "transactions"
  | "balance";

export type UnitechCall<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      /** Code technique, jamais affiché tel quel au client. */
      error: string;
      /** Message du fournisseur, utile au propriétaire dans le journal. */
      detail?: string;
      httpStatus?: number;
    };

/**
 * `data` reste volontairement permissif.
 *
 * L'API renvoie des champs différents selon le moyen de paiement, et peut en
 * ajouter. Valider strictement ferait échouer un paiement réussi parce qu'un
 * champ inconnu est apparu — exactement le contraire de ce qu'on veut. La
 * forme utile est extraite champ par champ, plus bas, avec des garanties
 * explicites.
 */
const envelopeSchema = z.object({
  success: z.boolean().optional(),
  message: z.string().optional(),
  code: z.number().optional(),
  data: z.unknown().optional(),
});

async function call<T>(
  action: UnitechAction,
  init: {
    method: "GET" | "POST";
    body?: Record<string, unknown>;
    query?: Record<string, string>;
  },
): Promise<UnitechCall<T>> {
  const key = apiKey();
  if (!key) return { ok: false, error: "unitech_not_configured" };

  const params = new URLSearchParams({ action, ...(init.query ?? {}) });
  const url = `${baseUrl()}?${params.toString()}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      ...(init.body ? { body: JSON.stringify(init.body) } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    /* Le nom de l'erreur suffit (`TimeoutError`, `TypeError`) : son message
       pourrait contenir l'URL, donc indirectement des éléments de requête. */
    const reason = error instanceof Error ? error.name : "unknown";
    return { ok: false, error: `unitech_request_failed:${reason}` };
  }

  const raw = await response.text().catch(() => "");

  let parsed: z.infer<typeof envelopeSchema>;
  try {
    parsed = envelopeSchema.parse(JSON.parse(raw));
  } catch {
    /* Réponse non JSON : page d'erreur de l'hébergeur, portail captif, ou
       maintenance. On le distingue d'un refus métier, qui se corrige
       autrement. */
    return {
      ok: false,
      error: `unitech_invalid_response`,
      detail: raw.slice(0, 200),
      httpStatus: response.status,
    };
  }

  if (!response.ok || parsed.success !== true) {
    return {
      ok: false,
      error: `unitech_${response.status}`,
      detail: parsed.message?.slice(0, 200),
      httpStatus: response.status,
    };
  }

  return { ok: true, data: (parsed.data ?? {}) as T };
}

/* ========================================================================== */
/*  CRÉATION DE PAIEMENT                                                       */
/* ========================================================================== */

/** Forme normalisée des réponses de création, tous moyens confondus. */
export interface UnitechPaymentData {
  transactionId: string | null;
  reference: string | null;
  checkoutUrl: string | null;
  qrCode: string | null;
  deepLinks: Record<string, string> | null;
  message: string | null;
  /** Durée de validité en secondes, quand le fournisseur la précise. */
  validitySeconds: number | null;
}

function asString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number") return String(value);
  return null;
}

function asDeepLinks(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out: Record<string, string> = {};
  for (const [name, link] of Object.entries(value as Record<string, unknown>)) {
    /* Seuls `http(s)` sont retenus. Un lien renvoyé par une API tierce finit
       dans un attribut `href` : laisser passer `javascript:` serait une faille
       d'injection, pour un gain nul. */
    if (typeof link === "string" && /^https?:\/\//i.test(link)) out[name] = link;
  }
  return Object.keys(out).length ? out : null;
}

function asQrCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  // Le QR arrive déjà en data-URI PNG. Tout autre format est écarté.
  return /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=\s]+$/.test(value)
    ? value
    : null;
}

function normalizePayment(data: Record<string, unknown>): UnitechPaymentData {
  return {
    transactionId: asString(data.transaction_id),
    reference: asString(data.reference),
    /* Trois noms pour la même chose selon le moyen de paiement. On les essaie
       dans l'ordre documenté plutôt que d'en imposer un seul. */
    checkoutUrl: ((): string | null => {
      for (const key of ["payment_url", "link", "redirect_url"] as const) {
        const url = asString(data[key]);
        if (url && /^https?:\/\//i.test(url)) return url;
      }
      return null;
    })(),
    qrCode: asQrCode(data.qr_code),
    deepLinks: asDeepLinks(data.deep_links),
    message: asString(data.message),
    validitySeconds:
      typeof data.validity === "number" && data.validity > 0 ? data.validity : null,
  };
}

export interface WavePaymentRequest {
  amount: number;
  /** Numéro sénégalais au format local — voir `senegalLocalNumber` (lib/phone). */
  customerNumber: string;
  description: string;
  callbackSuccess: string;
  callbackCancel: string;
}

/**
 * Wave (Sénégal).
 *
 * L'API ne permet PAS de fournir sa propre référence : elle en génère une
 * (`wave_…`) qu'il faut conserver, car c'est la seule clé commune avec le
 * webhook de confirmation.
 */
export async function createWavePayment(
  request: WavePaymentRequest,
): Promise<UnitechCall<UnitechPaymentData>> {
  const result = await call<Record<string, unknown>>("create_wave_payment", {
    method: "POST",
    body: {
      amount: request.amount,
      customer_number: request.customerNumber,
      description: request.description,
      callback_success: request.callbackSuccess,
      callback_cancel: request.callbackCancel,
    },
  });

  return result.ok ? { ok: true, data: normalizePayment(result.data) } : result;
}

export interface OrangeQrRequest {
  amount: number;
  /** Notre référence de réservation : Orange Money, lui, l'accepte. */
  reference: string;
  description: string;
  callbackSuccess: string;
  callbackCancel: string;
}

/**
 * Orange Money (Sénégal), mode QR code.
 *
 * Mode retenu parmi les trois proposés par l'API, pour une raison précise :
 * c'est le seul qui ne réclame pas de numéro de téléphone et qui fonctionne
 * aussi bien sur ordinateur — le client scanne — que sur mobile, où les liens
 * `deep_links` ouvrent directement Max It ou Orange Money.
 *
 * Contrepartie : le QR expire en 5 minutes. L'interface doit donc afficher ce
 * délai et permettre de relancer le paiement.
 */
export async function createOrangeQrPayment(
  request: OrangeQrRequest,
): Promise<UnitechCall<UnitechPaymentData>> {
  const result = await call<Record<string, unknown>>("create_orange_qr", {
    method: "POST",
    body: {
      amount: request.amount,
      reference: request.reference,
      description: request.description,
      callback_success: request.callbackSuccess,
      callback_cancel: request.callbackCancel,
    },
  });

  return result.ok ? { ok: true, data: normalizePayment(result.data) } : result;
}

/* ========================================================================== */
/*  EXPLOITATION                                                               */
/* ========================================================================== */

export interface UnitechBalance {
  wave: number;
  orangeMoney: number;
  international: number;
  total: number;
  currency: string;
}

export async function getBalance(): Promise<UnitechCall<UnitechBalance>> {
  const result = await call<Record<string, unknown>>("balance", { method: "GET" });
  if (!result.ok) return result;

  const num = (value: unknown) => (typeof value === "number" ? value : 0);
  return {
    ok: true,
    data: {
      wave: num(result.data.sold_wave),
      orangeMoney: num(result.data.sold_om),
      international: num(result.data.sold_intl),
      total: num(result.data.total),
      currency: asString(result.data.currency) ?? "XOF",
    },
  };
}

/* ========================================================================== */
/*  RAPPROCHEMENT — lecture directe de l'état d'une transaction                */
/* ========================================================================== */

export interface UnitechTransaction {
  reference: string;
  amount: number | null;
  /** `pending`, `completed`, `failed`, `expired`… tel que renvoyé par l'API. */
  status: string;
  method: string | null;
  /** Dernière mise à jour chez le fournisseur, en ISO. */
  updatedAt: string | null;
}

/** Profondeur de recherche : les transactions arrivent des plus récentes aux plus anciennes. */
const TRANSACTION_PAGE_SIZE = 50;
const TRANSACTION_MAX_PAGES = 4;

/** `2026-11-11 19:35:02` (heure de Dakar = UTC) → ISO. */
function unitechDate(value: unknown): string | null {
  const raw = asString(value);
  if (!raw) return null;
  const parsed = Date.parse(raw.includes("T") ? raw : `${raw.replace(" ", "T")}Z`);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

/**
 * Retrouve une transaction par sa référence fournisseur.
 *
 * Pourquoi cette lecture existe alors que le webhook « fait foi » : le
 * 11 novembre 2026, un paiement Wave réel a abouti chez Unitech sans que le
 * webhook ne soit jamais appliqué. Le client a payé, et le site a continué
 * d'afficher « en attente » — pas de redirection, pas de confirmation.
 *
 * Cette lecture est aussi sûre que le webhook : elle est faite par NOTRE
 * serveur, authentifiée par NOTRE clé, auprès de l'API du fournisseur. Rien de
 * ce que le navigateur envoie n'entre dans la décision.
 *
 * L'API n'offre pas de filtre par référence (vérifié : le paramètre est
 * ignoré) ; on parcourt donc les pages les plus récentes.
 */
export async function findTransaction(
  reference: string,
): Promise<UnitechCall<UnitechTransaction | null>> {
  for (let page = 1; page <= TRANSACTION_MAX_PAGES; page += 1) {
    const result = await call<{ transactions?: unknown }>("transactions", {
      method: "GET",
      query: { limit: String(TRANSACTION_PAGE_SIZE), page: String(page) },
    });
    if (!result.ok) return result;

    const list = Array.isArray(result.data.transactions) ? result.data.transactions : [];
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      if (asString(row.reference) !== reference) continue;

      const amount = Number(asString(row.amount));
      return {
        ok: true,
        data: {
          reference,
          amount: Number.isFinite(amount) ? amount : null,
          status: (asString(row.status) ?? "unknown").toLowerCase(),
          method: asString(row.method),
          updatedAt: unitechDate(row.updated_at) ?? unitechDate(row.created_at),
        },
      };
    }

    if (list.length < TRANSACTION_PAGE_SIZE) break;
  }

  return { ok: true, data: null };
}

/** Événements auxquels le site s'abonne. Les retraits ne nous concernent pas. */
export const WEBHOOK_EVENTS = [
  "payment_completed",
  "payment_failed",
  "payment_expired",
] as const;

export async function configureWebhook(
  webhookUrl: string,
): Promise<UnitechCall<Record<string, unknown>>> {
  return call<Record<string, unknown>>("configure_webhook", {
    method: "POST",
    body: { webhook_url: webhookUrl, events: [...WEBHOOK_EVENTS] },
  });
}

/* ========================================================================== */
/*  WEBHOOK — VÉRIFICATION ET LECTURE                                          */
/* ========================================================================== */

export const webhookPayloadSchema = z.object({
  event: z.string().min(1).max(60),
  transaction_id: z.union([z.number(), z.string()]).optional(),
  reference: z.string().min(1).max(120),
  amount: z.union([z.number(), z.string()]).optional(),
  status: z.string().min(1).max(40),
  method: z.string().max(40).optional(),
  commission: z.union([z.number(), z.string()]).optional(),
  net_amount: z.union([z.number(), z.string()]).optional(),
  timestamp: z.union([z.number(), z.string()]).optional(),
  signed_at: z.union([z.number(), z.string()]).optional(),
  signature: z.string().max(200).optional(),
});

export type UnitechWebhookPayload = z.infer<typeof webhookPayloadSchema>;

/** Comparaison à temps constant, robuste aux longueurs différentes. */
function safeEqualHex(a: string, b: string): boolean {
  const left = Buffer.from(a.trim().toLowerCase(), "utf8");
  const right = Buffer.from(b.trim().toLowerCase(), "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function hmac(message: string, secret: string): string {
  return createHmac("sha256", secret).update(message, "utf8").digest("hex");
}

export type SignatureCheck =
  | { ok: true; method: "header" | "body" }
  | { ok: false; reason: "not_configured" | "missing" | "mismatch" };

/**
 * Vérification de la signature d'un webhook.
 *
 * La documentation en propose deux formes, et les deux sont acceptées ici
 * parce qu'elles ne couvrent pas les mêmes situations :
 *
 *   - en-tête `X-UnitechPay-Signature` : HMAC du corps brut, la plus stricte ;
 *   - champ `signature` du corps : HMAC de `event|reference|amount|status|
 *     signed_at`. C'est la forme recommandée derrière un CDN, qui peut
 *     réécrire le corps (espaces, ordre) et invalider la première.
 *
 * Le site étant hébergé derrière un CDN, refuser la seconde rendrait tout
 * paiement inconfirmable. Chacune prouve la connaissance du secret partagé :
 * accepter les deux ne diminue pas la garantie.
 *
 * Une absence de secret ne vaut JAMAIS acceptation : sans secret, on refuse.
 */
export function verifyWebhookSignature(
  rawBody: string,
  headerSignature: string | null,
  payload: UnitechWebhookPayload,
): SignatureCheck {
  const secret = webhookSecret();
  if (!secret) return { ok: false, reason: "not_configured" };

  if (headerSignature && safeEqualHex(hmac(rawBody, secret), headerSignature)) {
    return { ok: true, method: "header" };
  }

  if (payload.signature) {
    const canonical = [
      payload.event,
      payload.reference,
      payload.amount ?? "",
      payload.status,
      payload.signed_at ?? "",
    ].join("|");

    if (safeEqualHex(hmac(canonical, secret), payload.signature)) {
      return { ok: true, method: "body" };
    }
  }

  if (!headerSignature && !payload.signature) return { ok: false, reason: "missing" };
  return { ok: false, reason: "mismatch" };
}

/** Horodatage de l'événement, en ISO. Sert à ordonner les webhooks rejoués. */
export function webhookEventDate(payload: UnitechWebhookPayload): string {
  const seconds = Number(payload.signed_at ?? payload.timestamp);
  if (!Number.isFinite(seconds) || seconds <= 0) return new Date().toISOString();
  return new Date(seconds * 1000).toISOString();
}
