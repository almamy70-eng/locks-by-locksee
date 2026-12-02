"use client";

import { useEffect } from "react";
import Link from "next/link";
import { routes } from "@/config/routes";
import { useI18n } from "@/i18n/provider";

/**
 * Frontière d'erreur du site public.
 *
 * Une page ne doit jamais se réduire à un écran blanc. Ici on affiche ce qui
 * s'est passé, on propose de réessayer, et on garde toujours une porte de
 * sortie vers l'accueil et vers les activités.
 *
 * Le message technique n'est jamais montré au visiteur : il part dans la
 * console du serveur, où il est exploitable.
 */
export default function SiteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { dict, href } = useI18n();

  useEffect(() => {
    // Point d'accroche pour un service de supervision (Sentry, etc.).
    console.error("[site error]", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="container-page flex min-h-[70svh] items-center py-24">
      <div className="mx-auto max-w-lg text-center">
        <span
          aria-hidden
          className="mx-auto grid size-14 place-items-center rounded-full bg-status-cancelled-bg text-status-cancelled"
        >
          <svg viewBox="0 0 24 24" className="size-7">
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

        <h1 className="mt-6 text-h2">{dict.states.serverTitle}</h1>
        <p className="mt-3 text-body-lg text-ink-muted">{dict.states.serverBody}</p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-12 items-center justify-center rounded-full bg-action-500 px-6 text-button font-semibold text-white transition-colors hover:bg-action-600"
          >
            {dict.common.retry}
          </button>
          <Link
            href={href(routes.home)}
            className="inline-flex h-12 items-center justify-center rounded-full border border-line-strong px-6 text-button font-semibold"
          >
            {dict.states.notFoundCta}
          </Link>
        </div>

        {/* Le tunnel reste joignable même si la page courante a échoué. */}
        <p className="mt-6 text-caption text-ink-muted">
          <Link
            href={href(routes.booking)}
            className="font-semibold text-action-600 underline-offset-4 hover:underline"
          >
            {dict.nav.book}
          </Link>
        </p>
      </div>
    </div>
  );
}
