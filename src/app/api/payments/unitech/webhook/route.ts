import { NextResponse } from "next/server";
import {
  verifyWebhookSignature,
  webhookEventDate,
  webhookPayloadSchema,
  type UnitechWebhookPayload,
} from "@/features/payments/unitech";
import { applyPaymentEvent, type PaymentEventKind } from "@/features/booking/service";
import { logAdminAction } from "@/server/repositories/audit.repository";
import { BodyTooLargeError, readBodyText } from "@/server/body";
import { clientKey, rateLimit } from "@/server/rate-limit";

/**
 * Trace d'un appel refusé, plafonnée à 20 par adresse et par heure.
 *
 * Le journal ne garde que les 2 000 dernières entrées, et chaque écriture
 * réécrit tout le fichier de données. Sans plafond, une rafale de faux
 * webhooks effaçait l'historique réel (connexions, exports de clients) et
 * occupait le disque. Vingt traces suffisent à voir le problème.
 */
async function logFailure(
  request: Request,
  entry: Parameters<typeof logAdminAction>[0],
): Promise<void> {
  if (!rateLimit(clientKey(request, "webhook-failure-log"), 20, 3600).ok) return;
  await logAdminAction(entry);
}

/**
 * =============================================================================
 * POST /api/payments/unitech/webhook
 * =============================================================================
 *
 * Unique source de vérité d'un paiement.
 *
 * Une page de retour client ne prouve RIEN : son URL peut être ouverte à la
 * main, et le client qui ferme son onglet avant la redirection a pourtant
 * payé. Seul cet appel, signé par le fournisseur, fait passer un paiement à
 * « réglé ».
 *
 * Ordre des contrôles, et raison de chacun :
 *
 *   1. corps BRUT lu avant tout — la signature porte sur les octets reçus, un
 *      `request.json()` les reformaterait et invaliderait la vérification ;
 *   2. forme du contenu validée ;
 *   3. signature vérifiée, en temps constant. Un échec renvoie 401 sans
 *      préciser pourquoi ;
 *   4. seulement ensuite, écriture — idempotente.
 *
 * Code de réponse : 200 dès que l'événement est compris, même s'il ne change
 * rien. Un code d'erreur déclencherait des réessais sans fin du fournisseur
 * pour un événement qu'on ne saura jamais traiter.
 * =============================================================================
 */
export const dynamic = "force-dynamic";

/** Seuls les événements de paiement nous concernent ; les retraits, non. */
const EVENT_KINDS: Record<string, PaymentEventKind> = {
  payment_completed: "completed",
  payment_failed: "failed",
  payment_expired: "expired",
};

function numericAmount(value: UnitechWebhookPayload["amount"]): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const parsed = Number(value.replace(/\s/g, ""));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Lecture du corps, en JSON ou en formulaire.
 *
 * La documentation montre du JSON, mais un serveur PHP envoie volontiers du
 * `application/x-www-form-urlencoded`. Refuser cette forme rendait le webhook
 * muet : 400, aucune trace, et un paiement réel resté « en attente ».
 */
function parseBody(rawBody: string): unknown {
  const trimmed = rawBody.trim();
  if (trimmed.startsWith("{")) return JSON.parse(trimmed);
  const form = new URLSearchParams(trimmed);
  const nested = form.get("payload") ?? form.get("data");
  if (nested?.trim().startsWith("{")) return JSON.parse(nested);
  return Object.fromEntries(form.entries());
}

export async function POST(request: Request) {
  /* Borné à 64 Ko : un vrai webhook en fait moins de 2. La route est publique
     (elle doit l'être pour Unitech), donc ouverte aux envois géants. */
  let rawBody: string;
  try {
    rawBody = await readBodyText(request, 65_536);
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return NextResponse.json({ error: "payload_too_large" }, { status: 413 });
    }
    rawBody = "";
  }
  if (!rawBody) {
    await logFailure(request, {
      actor: "système",
      action: "payment.webhook_invalid",
      target: "corps vide",
      details: { contentType: request.headers.get("content-type") ?? "absent" },
    });
    return NextResponse.json({ error: "empty_body" }, { status: 400 });
  }

  let payload: UnitechWebhookPayload;
  try {
    payload = webhookPayloadSchema.parse(parseBody(rawBody));
  } catch {
    /* Tracé : un format inattendu est la panne la plus probable d'une
       intégration tierce, et la seule invisible sans journal. Seuls les noms
       de champs sont conservés, jamais leurs valeurs. */
    let fields: string[] = [];
    try {
      const parsed = parseBody(rawBody);
      if (parsed && typeof parsed === "object") fields = Object.keys(parsed).slice(0, 20);
    } catch {
      /* corps illisible : on garde la liste vide */
    }
    await logFailure(request, {
      actor: "système",
      action: "payment.webhook_invalid",
      target: "format non reconnu",
      details: {
        contentType: request.headers.get("content-type") ?? "absent",
        fields: fields.join(", ") || "illisible",
      },
    });
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }

  const signature = verifyWebhookSignature(
    rawBody,
    request.headers.get("x-unitechpay-signature"),
    payload,
  );

  if (!signature.ok) {
    /* Tracé : une signature refusée est soit une clé mal recopiée, soit une
       tentative d'injection de paiement. Les deux méritent d'être vues, et le
       propriétaire ne peut pas lire les journaux de l'hébergeur. */
    await logFailure(request, {
      actor: "système",
      action: "payment.webhook_rejected",
      target: payload.reference,
      details: { event: payload.event, reason: signature.reason },
    });
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }

  const kind = EVENT_KINDS[payload.event];
  if (!kind) {
    // Événement hors périmètre (retrait, par exemple) : accusé de réception.
    return NextResponse.json({ ignored: payload.event }, { status: 200 });
  }

  await logAdminAction({
    actor: "système",
    action: "payment.webhook_received",
    target: payload.reference,
    details: { event: payload.event, status: payload.status, via: signature.method },
  });

  const result = await applyPaymentEvent({
    reference: payload.reference,
    kind,
    eventAt: webhookEventDate(payload),
    ...(payload.transaction_id !== undefined
      ? { providerTransactionId: String(payload.transaction_id) }
      : {}),
    amount: numericAmount(payload.amount),
  });

  if (!result.ok) {
    if (result.reason === "booking_not_found") {
      /* Référence inconnue : transaction créée hors de ce site, ou base
         restaurée. On accuse réception pour couper les réessais, et on le
         consigne — c'est exactement le genre d'anomalie qu'un rapprochement
         comptable doit pouvoir retrouver. */
      await logAdminAction({
        actor: "système",
        action: "payment.webhook_orphan",
        target: payload.reference,
        details: { event: payload.event, status: payload.status },
      });
    }
    return NextResponse.json({ received: true, applied: false }, { status: 200 });
  }

  return NextResponse.json(
    { received: true, applied: result.applied },
    { status: 200 },
  );
}
