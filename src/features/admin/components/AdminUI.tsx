import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** En-tête de page d'administration : titre, sous-titre, action principale. */
export function AdminPageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-line bg-surface px-4 py-5 sm:flex-row sm:items-center sm:justify-between md:px-8">
      <div>
        <h1 className="text-h2 text-[1.5rem]">{title}</h1>
        {subtitle ? (
          <p className="mt-1 text-caption text-ink-muted">{subtitle}</p>
        ) : null}
      </div>
      {action}
    </header>
  );
}

export function AdminSection({
  title,
  children,
  action,
  className,
}: {
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("px-4 py-6 md:px-8", className)}>
      {title ? (
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-h3">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/**
 * Indicateur chiffré.
 *
 * `value` peut valoir null : le tableau de bord affiche alors « — » plutôt
 * qu'un zéro trompeur. Un chiffre d'affaires inconnu (tarifs non configurés)
 * n'est pas un chiffre d'affaires nul.
 */
export function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string | null;
  hint?: string;
  tone?: "neutral" | "action" | "confirmed";
}) {
  const tones = {
    neutral: "bg-surface border-line",
    action: "bg-action-50 border-action-200",
    confirmed: "bg-status-confirmed-bg border-status-confirmed/20",
  } as const;

  return (
    <div className={cn("rounded-lg border p-4", tones[tone])}>
      <p className="text-caption font-medium text-ink-muted">{label}</p>
      <p className="mt-1.5 font-display text-[1.75rem] leading-none font-semibold tabular-nums">
        {value ?? "—"}
      </p>
      {hint ? <p className="mt-1.5 text-caption text-ink-muted">{hint}</p> : null}
    </div>
  );
}
