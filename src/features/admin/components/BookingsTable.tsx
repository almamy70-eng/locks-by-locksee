"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { adminRoutes } from "@/config/routes";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/States";
import { ConfirmDialog } from "@/components/ui/Overlay";
import { formatDateShort } from "@/lib/date";
import { formatPrice } from "@/lib/format";
import {
  requestFeedbackAction,
  updateBookingAction,
} from "@/features/admin/actions";
import type { Booking, BookingStatus } from "@/types";

/**
 * Liste des réservations.
 *
 * Choix d'affichage : un tableau sur desktop, des cartes sur mobile. Un tableau
 * à sept colonnes sur 375 px est illisible, et le propriétaire consulte
 * justement ses réservations depuis son téléphone.
 *
 * Confirmer ou annuler tient en un geste, avec confirmation explicite pour
 * l'annulation — la seule action réellement irréversible pour le client.
 */
export interface BookingRow extends Booking {
  activityTitle: string;
}

export function BookingsTable({ bookings }: { bookings: BookingRow[] }) {
  const [pending, startTransition] = useTransition();
  const [toCancel, setToCancel] = useState<BookingRow | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setStatus = (booking: BookingRow, status: BookingStatus) => {
    setError(null);
    startTransition(async () => {
      const result = await updateBookingAction(booking.id, { status });
      if (!result.ok) setError("L'enregistrement a échoué. Réessayez.");
    });
  };

  const askFeedback = (booking: BookingRow) => {
    setError(null);
    startTransition(async () => {
      const result = await requestFeedbackAction(booking.id);
      if (!result.ok) setError("L'envoi n'a pas pu être déclenché.");
    });
  };

  if (bookings.length === 0) {
    return (
      <EmptyState
        title="Aucune réservation"
        body="Les nouvelles réservations apparaîtront ici automatiquement."
      />
    );
  }

  return (
    <>
      {error ? (
        <p role="alert" className="mb-4 text-caption font-medium text-status-cancelled">
          {error}
        </p>
      ) : null}

      {/* ---------- Mobile : cartes ---------- */}
      <ul className="space-y-3 lg:hidden">
        {bookings.map((booking) => (
          <li
            key={booking.id}
            className="rounded-lg border border-line bg-surface p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link
                  href={adminRoutes.booking(booking.id)}
                  className="font-mono text-caption text-ink-muted underline-offset-2 hover:text-action-600 hover:underline"
                >
                  {booking.reference}
                </Link>
                <p className="mt-0.5 truncate text-body font-semibold">
                  {booking.customer.firstName} {booking.customer.lastName}
                </p>
              </div>
              <StatusBadge status={booking.status} />
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-caption">
              <Cell
                label="Activité"
                value={`${booking.activityTitle}${booking.homeVisit ? " · à domicile" : ""}`}
              />
              <Cell
                label="Date"
                value={`${formatDateShort(booking.date, "fr")} · ${booking.time}`}
              />
              <Cell label="Personnes" value={String(booking.participants)} />
              <Cell
                label="Montant"
                value={formatPrice(booking.payment.amount, "fr") ?? "À confirmer"}
              />
            </dl>

            <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
              <Actions
                booking={booking}
                pending={pending}
                onSetStatus={setStatus}
                onCancel={setToCancel}
                onAskFeedback={askFeedback}
              />
            </div>

            <a
              href={`tel:${booking.customer.phone}`}
              className="mt-2 inline-block text-caption font-semibold text-action-600"
            >
              {booking.customer.phone}
            </a>
          </li>
        ))}
      </ul>

      {/* ---------- Desktop : tableau ---------- */}
      <div className="hidden overflow-x-auto rounded-lg border border-line bg-surface lg:block">
        <table className="w-full min-w-[62rem] border-collapse text-left">
          <thead>
            <tr className="border-b border-line text-caption text-ink-muted">
              <Th>Référence</Th>
              <Th>Client</Th>
              <Th>Activité</Th>
              <Th>Date</Th>
              <Th>Heure</Th>
              <Th>Pers.</Th>
              <Th>Montant</Th>
              <Th>Statut</Th>
              <Th>Actions</Th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((booking) => (
              <tr
                key={booking.id}
                className="border-b border-line last:border-0 hover:bg-sand-50"
              >
                <Td className="font-mono text-caption">
                  <Link
                    href={adminRoutes.booking(booking.id)}
                    className="underline-offset-2 hover:text-action-600 hover:underline"
                  >
                    {booking.reference}
                  </Link>
                </Td>
                <Td>
                  <span className="block font-medium">
                    {booking.customer.firstName} {booking.customer.lastName}
                  </span>
                  <a
                    href={`tel:${booking.customer.phone}`}
                    className="text-caption text-ink-muted hover:text-action-600"
                  >
                    {booking.customer.phone}
                  </a>
                </Td>
                <Td>
                  {booking.activityTitle}
                  {booking.homeVisit ? (
                    <span className="block text-caption text-ink-muted">
                      À domicile · {booking.homeVisit.zoneLabel}
                    </span>
                  ) : null}
                </Td>
                <Td className="whitespace-nowrap">
                  {formatDateShort(booking.date, "fr")}
                </Td>
                <Td className="tabular-nums">{booking.time}</Td>
                <Td className="tabular-nums">{booking.participants}</Td>
                <Td className="whitespace-nowrap tabular-nums">
                  {formatPrice(booking.payment.amount, "fr") ?? "À confirmer"}
                </Td>
                <Td>
                  <StatusBadge status={booking.status} />
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1.5">
                    <Actions
                      booking={booking}
                      pending={pending}
                      onSetStatus={setStatus}
                      onCancel={setToCancel}
                      onAskFeedback={askFeedback}
                    />
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={toCancel !== null}
        onClose={() => setToCancel(null)}
        onConfirm={() => toCancel && setStatus(toCancel, "CANCELLED")}
        title="Annuler cette réservation ?"
        message={
          toCancel
            ? `La réservation ${toCancel.reference} de ${toCancel.customer.firstName} ${toCancel.customer.lastName} sera annulée et sa place remise en vente.`
            : ""
        }
        confirmLabel="Annuler la réservation"
        cancelLabel="Revenir"
        tone="danger"
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */

function Actions({
  booking,
  pending,
  onSetStatus,
  onCancel,
  onAskFeedback,
}: {
  booking: BookingRow;
  pending: boolean;
  onSetStatus: (booking: BookingRow, status: BookingStatus) => void;
  onCancel: (booking: BookingRow) => void;
  onAskFeedback: (booking: BookingRow) => void;
}) {
  return (
    <>
      {booking.status === "PENDING" ? (
        <SmallButton
          tone="confirm"
          disabled={pending}
          onClick={() => onSetStatus(booking, "CONFIRMED")}
        >
          Confirmer
        </SmallButton>
      ) : null}

      {booking.status === "CONFIRMED" ? (
        <SmallButton
          disabled={pending}
          onClick={() => onSetStatus(booking, "COMPLETED")}
        >
          Marquer terminée
        </SmallButton>
      ) : null}

      {booking.status === "COMPLETED" ? (
        <SmallButton disabled={pending} onClick={() => onAskFeedback(booking)}>
          Demander un avis
        </SmallButton>
      ) : null}

      {booking.status !== "CANCELLED" && booking.status !== "COMPLETED" ? (
        <SmallButton tone="danger" disabled={pending} onClick={() => onCancel(booking)}>
          Annuler
        </SmallButton>
      ) : null}
    </>
  );
}

function SmallButton({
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
    danger:
      "border-status-cancelled/30 text-status-cancelled hover:bg-status-cancelled-bg",
  } as const;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-9 items-center rounded-full border px-3 text-caption font-semibold transition-colors disabled:opacity-50",
        tones[tone],
      )}
    >
      {children}
    </button>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="px-4 py-3 font-semibold whitespace-nowrap">{children}</th>;
}

function Td({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={cn("px-4 py-3 align-middle text-body", className)}>{children}</td>;
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="truncate font-medium">{value}</dd>
    </div>
  );
}
