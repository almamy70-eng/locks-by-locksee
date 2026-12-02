"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui/Overlay";
import {
  requestFeedbackAction,
  updateBookingAction,
} from "@/features/admin/actions";
import type { BookingStatus } from "@/types";

/**
 * Actions sur une réservation, depuis sa fiche.
 *
 * Mêmes règles que dans la liste : une seule action pertinente est proposée
 * selon l'état courant, et l'annulation — seule action visible du client —
 * demande une confirmation explicite.
 */
export function BookingActions({
  bookingId,
  reference,
  status,
  customerName,
}: {
  bookingId: string;
  reference: string;
  status: BookingStatus;
  customerName: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [message, setMessage] = useState<
    { tone: "success" | "danger"; text: string } | null
  >(null);

  const setStatus = (next: BookingStatus) => {
    setMessage(null);
    startTransition(async () => {
      const result = await updateBookingAction(bookingId, { status: next });
      if (result.ok) {
        router.refresh();
      } else {
        setMessage({ tone: "danger", text: "L'enregistrement a échoué." });
      }
    });
  };

  const askFeedback = () => {
    setMessage(null);
    startTransition(async () => {
      const result = await requestFeedbackAction(bookingId);
      if (result.ok) {
        setMessage({ tone: "success", text: "Demande d'avis envoyée au client." });
        return;
      }
      setMessage({
        tone: "danger",
        text:
          /* Cas courant depuis la saisie téléphonique : il n'y a rien à
             envoyer, et l'expliquer évite de faire chercher une panne. */
          result.error === "no_email"
            ? "Ce client n'a pas donné d'e-mail. Envoyez-lui le lien d'avis par WhatsApp."
            : "L'envoi n'a pas pu être déclenché.",
      });
    });
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {status === "PENDING" ? (
          <Action tone="confirm" disabled={pending} onClick={() => setStatus("CONFIRMED")}>
            Confirmer la réservation
          </Action>
        ) : null}

        {status === "CONFIRMED" ? (
          <Action disabled={pending} onClick={() => setStatus("COMPLETED")}>
            Marquer le rendez-vous terminé
          </Action>
        ) : null}

        {status === "COMPLETED" ? (
          <Action disabled={pending} onClick={askFeedback}>
            Demander un avis
          </Action>
        ) : null}

        {status !== "CANCELLED" && status !== "COMPLETED" ? (
          <Action tone="danger" disabled={pending} onClick={() => setConfirmCancel(true)}>
            Annuler
          </Action>
        ) : null}

        {status === "CANCELLED" ? (
          <Action disabled={pending} onClick={() => setStatus("PENDING")}>
            Rétablir en attente
          </Action>
        ) : null}
      </div>

      {message ? (
        <p
          role="status"
          className={cn(
            "mt-3 text-caption font-medium",
            message.tone === "success" ? "text-status-confirmed" : "text-status-cancelled",
          )}
        >
          {message.text}
        </p>
      ) : null}

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => setStatus("CANCELLED")}
        title="Annuler cette réservation ?"
        message={`La réservation ${reference} de ${customerName} sera annulée et sa place remise en vente.`}
        confirmLabel="Annuler la réservation"
        cancelLabel="Revenir"
        tone="danger"
      />
    </>
  );
}

function Action({
  children,
  onClick,
  disabled,
  tone = "neutral",
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  tone?: "neutral" | "confirm" | "danger";
}) {
  const tones = {
    neutral: "border-line-strong text-deep-700 hover:bg-deep-800/[0.06]",
    confirm:
      "border-status-confirmed/30 bg-status-confirmed-bg text-status-confirmed hover:bg-status-confirmed/15",
    danger: "border-status-cancelled/30 text-status-cancelled hover:bg-status-cancelled-bg",
  } as const;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-11 items-center rounded-full border px-5 text-caption font-semibold transition-colors disabled:opacity-50",
        tones[tone],
      )}
    >
      {children}
    </button>
  );
}
