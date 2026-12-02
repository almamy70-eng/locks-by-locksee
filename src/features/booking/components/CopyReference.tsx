"use client";

import { useState } from "react";

/**
 * Référence de réservation avec copie en un geste.
 * Recopier « LRDL-A7K3P9 » à la main sur mobile est une source d'erreur.
 */
export function CopyReference({
  reference,
  copyLabel,
  copiedLabel,
}: {
  reference: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Presse-papiers indisponible (contexte non sécurisé, permission refusée) :
      // la référence reste sélectionnable manuellement, rien n'est bloqué.
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="font-display text-h2 tracking-tight tabular-nums select-all">
        {reference}
      </p>
      <button
        type="button"
        onClick={() => void copy()}
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-caption font-semibold transition-colors hover:border-clay-400 hover:bg-clay-100"
      >
        {copied ? (
          <svg aria-hidden viewBox="0 0 20 20" className="size-4 text-status-confirmed">
            <path
              d="M4 10.5l3.5 3.5L16 5.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg aria-hidden viewBox="0 0 20 20" className="size-4">
            <rect
              x="6.5"
              y="6.5"
              width="9"
              height="9"
              rx="2"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M13 4.5H6A1.5 1.5 0 0 0 4.5 6v7"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        )}
        <span aria-live="polite">{copied ? copiedLabel : copyLabel}</span>
      </button>
    </div>
  );
}
