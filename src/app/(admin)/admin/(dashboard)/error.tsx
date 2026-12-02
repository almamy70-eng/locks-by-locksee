"use client";

import { useEffect } from "react";
import Link from "next/link";
import { adminRoutes } from "@/config/routes";

/**
 * Frontière d'erreur de l'administration.
 *
 * Un propriétaire qui voit son écran de gestion tomber doit comprendre en une
 * phrase que ses réservations ne sont pas perdues, et savoir quoi faire.
 * Aucun message technique n'est affiché : il part dans les journaux.
 */
export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[admin error]", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="flex min-h-[60svh] items-center justify-center px-5 py-16">
      <div className="max-w-md text-center">
        <span
          aria-hidden
          className="mx-auto grid size-12 place-items-center rounded-full bg-status-cancelled-bg text-status-cancelled"
        >
          <svg viewBox="0 0 24 24" className="size-6">
            <path
              d="M12 8v5M12 16.2v.3M12 3.6l9 15.4H3l9-15.4Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>

        <h1 className="mt-5 text-h3">Cet écran n&apos;a pas pu s&apos;afficher</h1>
        <p className="mt-2 text-body text-ink-muted">
          Vos réservations sont intactes : seul l&apos;affichage a échoué.
          Réessayez, puis revenez au tableau de bord si le problème persiste.
        </p>

        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-11 items-center justify-center rounded-full bg-deep-800 px-5 text-caption font-semibold text-shell transition-colors hover:bg-deep-700"
          >
            Réessayer
          </button>
          <Link
            href={adminRoutes.root}
            className="inline-flex h-11 items-center justify-center rounded-full border border-line-strong px-5 text-caption font-semibold"
          >
            Tableau de bord
          </Link>
        </div>
      </div>
    </div>
  );
}
