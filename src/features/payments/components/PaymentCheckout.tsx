"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { useIsClient } from "@/hooks/useIsClient";
import { routes } from "@/config/routes";
import { track } from "@/lib/analytics";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Feedback";
import type { PaymentInstructions, PaymentMethodId, PaymentStatus } from "@/types";

/**
 * =============================================================================
 * RÈGLEMENT EN LIGNE
 * =============================================================================
 *
 * Le paiement ne se termine PAS dans cette page : il se termine dans Wave ou
 * Orange Money, sur le téléphone du client. Rien, dans l'onglet, ne peut
 * savoir que c'est fait.
 *
 * D'où les trois comportements de cet écran :
 *
 *   1. il interroge périodiquement l'état réel du règlement, écrit par le
 *      webhook — jamais déduit du retour du client ;
 *   2. il ouvre le paiement dans un NOUVEL onglet, afin que l'interrogation
 *      continue et que le client soit emmené vers sa confirmation dès que le
 *      règlement est constaté, sans avoir à revenir lui-même ;
 *   3. il affiche le délai de validité et permet de relancer : un QR Orange
 *      Money expire en cinq minutes, soit moins que le temps de retrouver son
 *      téléphone.
 *
 * Le bouton « vérifier » reste présent malgré l'interrogation automatique :
 * sur une connexion mobile instable, pouvoir forcer une vérification vaut
 * mieux qu'attendre devant un écran qui semble figé.
 * =============================================================================
 */

/** Rythme d'interrogation : assez court pour être vivant, assez long pour ne pas marteler. */
const POLL_INTERVAL_MS = 5_000;
/** Au-delà, on arrête : le client est parti, inutile de solliciter le serveur. */
const POLL_MAX_MS = 20 * 60 * 1000;

export interface PaymentCheckoutProps {
  reference: string;
  method: PaymentMethodId;
  /** Montant déjà formaté côté serveur, pour ne pas dupliquer la devise. */
  formattedAmount: string | null;
  initialStatus: PaymentStatus;
  initialInstructions: PaymentInstructions | null;
  /** QR de la page Wave, dessiné côté serveur (data-URI PNG). */
  initialCheckoutQr: string | null;
  /** `?retour=annule` : le client est revenu du fournisseur sans payer. */
  returnedCancelled: boolean;
  whatsappUrl: string | null;
}

export function PaymentCheckout({
  reference,
  method,
  formattedAmount,
  initialStatus,
  initialInstructions,
  initialCheckoutQr,
  returnedCancelled,
  whatsappUrl,
}: PaymentCheckoutProps) {
  const { dict, href } = useI18n();
  const router = useRouter();
  const copy = dict.payment;

  /**
   * Le compte à rebours dépend de l'heure courante, qui n'est pas la même au
   * rendu serveur et à l'hydratation. Rendu tel quel, React signale une
   * divergence et rejette tout l'arbre — QR code compris. Il n'est donc
   * affiché qu'une fois l'hydratation terminée.
   */
  const isClient = useIsClient();

  const [status, setStatus] = useState<PaymentStatus>(initialStatus);
  const [instructions, setInstructions] = useState<PaymentInstructions | null>(
    initialInstructions,
  );
  const [checkoutQr, setCheckoutQr] = useState<string | null>(initialCheckoutQr);
  const [retrying, setRetrying] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  /* Évite une redirection déclenchée deux fois quand l'interrogation
     automatique et le bouton « vérifier » aboutissent en même temps. */
  const redirected = useRef(false);

  const goToConfirmation = useCallback(() => {
    if (redirected.current) return;
    redirected.current = true;
    router.push(href(routes.bookingConfirmation(reference)));
  }, [href, reference, router]);

  const checkStatus = useCallback(async (): Promise<PaymentStatus | null> => {
    try {
      const response = await fetch(`/api/payments/${reference}`, {
        cache: "no-store",
      });
      if (!response.ok) return null;
      const data = (await response.json()) as { payment: PaymentStatus };
      setStatus(data.payment);
      if (data.payment === "PAID") goToConfirmation();
      return data.payment;
    } catch {
      /* Coupure réseau : silence volontaire. Afficher une erreur à chaque
         interrogation ratée transformerait un métro en panne de paiement. */
      return null;
    }
  }, [goToConfirmation, reference]);

  /* ------------------------------------------- interrogation automatique */
  useEffect(() => {
    if (status === "PAID") {
      goToConfirmation();
      return;
    }
    if (status === "FAILED") return;

    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - startedAt > POLL_MAX_MS) {
        window.clearInterval(timer);
        return;
      }
      void checkStatus();
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [checkStatus, goToConfirmation, status]);

  /* Vérification immédiate à l'arrivée et à chaque retour sur l'onglet : le
     client revient de l'application Wave ou Orange Money, souvent juste après
     avoir payé. Attendre la prochaine interrogation lui ferait voir quelques
     secondes de « en attente » pour un paiement déjà fait. */
  useEffect(() => {
    if (status === "PAID" || status === "FAILED") return;
    const first = window.setTimeout(() => void checkStatus(), 0);
    const onReturn = () => {
      if (document.visibilityState === "visible") void checkStatus();
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      window.clearTimeout(first);
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
    };
    // Une seule fois au montage : `status` sert seulement de garde initiale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkStatus]);

  /* ----------------------------------------------- horloge du compte à rebours */
  useEffect(() => {
    if (!instructions?.expiresAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [instructions?.expiresAt]);

  const expiresAt = instructions?.expiresAt
    ? Date.parse(instructions.expiresAt)
    : null;
  const remainingMs = isClient && expiresAt !== null ? expiresAt - now : null;
  const expired = remainingMs !== null && remainingMs <= 0;

  /* ------------------------------------------------------------- relance */
  const retry = async () => {
    setRetrying(true);
    setError(null);
    try {
      const response = await fetch(`/api/payments/${reference}`, { method: "POST" });

      if (response.status === 409) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        if (body?.error === "already_paid") {
          goToConfirmation();
          return;
        }
        // Réservation annulée : la place est repartie à la vente.
        setError(copy.bookingClosed);
        return;
      }

      if (!response.ok) {
        setError(copy.retryFailed);
        return;
      }

      const data = (await response.json()) as {
        payment: PaymentStatus;
        instructions: PaymentInstructions | null;
        checkoutQr?: string | null;
      };
      setStatus(data.payment);
      setInstructions(data.instructions);
      setCheckoutQr(data.checkoutQr ?? null);
      setNow(Date.now());
      track({ name: "payment_retry", method });
    } catch {
      setError(copy.retryFailed);
    } finally {
      setRetrying(false);
    }
  };

  const methodLabel =
    method === "wave" ? dict.booking.payment.wave : dict.booking.payment.orangeMoney;

  /* ------------------------------------------------------------- rendu */

  if (status === "PAID") {
    return <Alert tone="success" title={copy.paidTitle}>{copy.paidBody}</Alert>;
  }

  const unusable = status === "FAILED" || expired;

  return (
    <div className="space-y-6">
      {returnedCancelled && !unusable ? (
        <Alert tone="info" title={copy.cancelledTitle}>
          {copy.cancelledBody}
        </Alert>
      ) : null}

      <Card className="p-6 md:p-8">
        <p className="text-label text-clay-600 uppercase">{methodLabel}</p>
        <p className="mt-2 text-h2">{formattedAmount ?? dict.common.priceToConfirm}</p>
        <p className="mt-1 text-caption text-ink-muted">
          {copy.reference} {reference}
        </p>

        {unusable ? (
          <div className="mt-6 space-y-4">
            <Alert tone="warning" title={expired ? copy.expiredTitle : copy.failedTitle}>
              {expired ? copy.expiredBody : copy.failedBody}
            </Alert>
            <Button
              variant="action"
              size="lg"
              fullWidth
              disabled={retrying}
              onClick={() => void retry()}
            >
              {retrying ? copy.retrying : copy.retry}
            </Button>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            {/* -------- Wave : page de paiement hébergée --------
                Sur téléphone, le bouton ouvre la page Wave, qui bascule dans
                l'application. Sur ordinateur, l'application n'est pas là :
                le QR code de cette même page se scanne avec le téléphone. */}
            {instructions?.checkoutUrl ? (
              <div className="space-y-5">
                {checkoutQr ? (
                  <div className="hidden space-y-3 md:block">
                    <p className="text-body font-medium text-deep-800">
                      {copy.waveScanTitle}
                    </p>
                    <div className="flex justify-center rounded-md border border-line bg-white p-4">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={checkoutQr}
                        alt={copy.waveQrAlt}
                        width={240}
                        height={240}
                        className="size-60"
                      />
                    </div>
                    <p className="text-caption text-ink-muted">{copy.waveScan}</p>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <p className="text-body font-medium text-deep-800 md:hidden">
                    {copy.waveMobileTitle}
                  </p>
                  <ButtonLink
                    href={instructions.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="action"
                    size="lg"
                    fullWidth
                    onClick={() => track({ name: "payment_open", method })}
                  >
                    {method === "wave" ? copy.payWithWave : copy.openCheckout}
                  </ButtonLink>
                  <p className="text-caption text-ink-muted md:hidden">
                    {copy.waveMobileSteps}
                  </p>
                  <p className="hidden text-caption text-ink-muted md:block">
                    {copy.newTabNotice}
                  </p>
                </div>
              </div>
            ) : null}

            {/* -------- Orange Money : QR code -------- */}
            {instructions?.qrCode ? (
              <div className="space-y-3">
                <p className="text-body text-ink-muted">{copy.scanQr}</p>
                <div className="flex justify-center rounded-md border border-line bg-white p-4">
                  {/* Image en data-URI produite par l'opérateur : `next/image`
                      n'a rien à optimiser ici, et tenterait de la proxyfier. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={instructions.qrCode}
                    alt={copy.qrAlt}
                    width={240}
                    height={240}
                    className="size-60"
                  />
                </div>
              </div>
            ) : null}

            {/* -------- Ouverture directe de l'application -------- */}
            {instructions?.deepLinks &&
            Object.keys(instructions.deepLinks).length > 0 ? (
              <div className="space-y-2">
                <p className="text-caption text-ink-muted">{copy.openApp}</p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(instructions.deepLinks).map(([name, url]) => (
                    <ButtonLink
                      key={name}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="outline"
                      onClick={() => track({ name: "payment_open", method })}
                    >
                      {APP_LABELS[name] ?? name}
                    </ButtonLink>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Consigne renvoyée par l'opérateur (code USSD, par exemple). */}
            {instructions?.message ? (
              <Alert tone="info">{instructions.message}</Alert>
            ) : null}

            {remainingMs !== null ? (
              <p className="text-caption text-ink-muted" aria-live="polite">
                {copy.validFor} <strong>{formatRemaining(remainingMs)}</strong>
              </p>
            ) : null}

            <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-caption text-ink-muted" aria-live="polite">
                {copy.waiting}
              </p>
              <Button
                variant="outline"
                disabled={checking}
                onClick={() => {
                  setChecking(true);
                  void checkStatus().finally(() => setChecking(false));
                }}
              >
                {checking ? copy.checking : copy.checkNow}
              </Button>
            </div>
          </div>
        )}

        {error ? (
          <Alert tone="danger" className="mt-5" title={dict.states.errorTitle}>
            {error}
          </Alert>
        ) : null}
      </Card>

      <Card className="p-6">
        <h2 className="text-h3">{copy.helpTitle}</h2>
        <p className="mt-2 text-body text-ink-muted">{copy.helpBody}</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href={href(routes.booking)} variant="outline">
            {copy.backToBooking}
          </ButtonLink>
          {whatsappUrl ? (
            <ButtonLink
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              variant="primary"
            >
              {dict.common.whatsapp}
            </ButtonLink>
          ) : null}
        </div>
      </Card>
    </div>
  );
}

/** Noms d'application tels que renvoyés par l'API, rendus lisibles. */
const APP_LABELS: Record<string, string> = {
  MAXIT: "Max It",
  OM: "Orange Money",
};

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
