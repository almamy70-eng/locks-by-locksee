"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { markWhatsappRelanceAction } from "@/features/admin/actions";

/**
 * Ouvre WhatsApp avec le message prêt, et note la relance.
 *
 * Le message part du téléphone de Locksee : le site ne sait pas s'il a été
 * envoyé. Il retient que le bouton a servi, pour éviter une double relance.
 */
export function RelanceButton({
  bookingId,
  href,
  relancedOn,
}: {
  bookingId: string;
  /** Lien wa.me, ou null si le numéro n'est pas exploitable. */
  href: string | null;
  /** Date de la précédente relance WhatsApp, déjà mise en forme. */
  relancedOn: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  if (!href) {
    return <span className="text-caption text-ink-muted">Numéro WhatsApp inexploitable</span>;
  }

  return (
    <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-busy={pending}
        onClick={() => {
          setFailed(false);
          startTransition(async () => {
            const result = await markWhatsappRelanceAction(bookingId);
            if (result.ok) router.refresh();
            else setFailed(true);
          });
        }}
        className={cn(
          "inline-flex h-11 items-center justify-center rounded-full px-5 text-caption font-semibold transition-colors",
          relancedOn
            ? "border border-line-strong text-deep-800 hover:bg-deep-800/[0.06]"
            : "bg-[#1faf55] text-white hover:bg-[#189a49]",
        )}
      >
        {relancedOn ? "Relancer à nouveau" : "Relancer sur WhatsApp"}
      </a>
      {relancedOn ? (
        <span className="text-caption text-ink-muted">Relancée le {relancedOn}</span>
      ) : null}
      {failed ? (
        <span role="alert" className="text-caption text-status-cancelled">
          La relance n&apos;a pas été enregistrée.
        </span>
      ) : null}
    </div>
  );
}
