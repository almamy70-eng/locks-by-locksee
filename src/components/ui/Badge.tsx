import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { BookingStatus } from "@/types";

type Tone = "neutral" | "rose" | "sand" | "clay" | "deep" | "action" | "glass";

const tones: Record<Tone, string> = {
  neutral: "bg-deep-800/[0.06] text-deep-700",
  rose: "bg-rose-100 text-rose-700",
  sand: "bg-sand-200 text-sand-700",
  clay: "bg-clay-100 text-clay-700",
  deep: "bg-deep-800 text-shell",
  action: "bg-action-50 text-action-700",
  glass: "bg-white/15 text-white backdrop-blur-md border border-white/25",
};

export function Badge({
  tone = "neutral",
  icon,
  children,
  className,
}: {
  tone?: Tone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1",
        "text-caption font-medium",
        tones[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

/** Surtitre en capitales — utilisé en tête de chaque section éditoriale. */
export function Eyebrow({
  children,
  className,
  tone = "clay",
}: {
  children: ReactNode;
  className?: string;
  tone?: "clay" | "light";
}) {
  return (
    <p
      className={cn(
        "text-label uppercase",
        tone === "clay" ? "text-clay-600" : "text-white/75",
        className,
      )}
    >
      {children}
    </p>
  );
}

const statusStyles: Record<BookingStatus, string> = {
  CONFIRMED: "bg-status-confirmed-bg text-status-confirmed",
  PENDING: "bg-status-pending-bg text-status-pending",
  CANCELLED: "bg-status-cancelled-bg text-status-cancelled",
  COMPLETED: "bg-status-completed-bg text-status-completed",
};

const statusLabels: Record<BookingStatus, string> = {
  CONFIRMED: "Confirmée",
  PENDING: "En attente",
  CANCELLED: "Annulée",
  COMPLETED: "Terminée",
};

/**
 * Statut de réservation. La couleur ne porte jamais seule l'information :
 * le libellé textuel est toujours présent (WCAG 1.4.1).
 */
export function StatusBadge({
  status,
  label,
  className,
}: {
  status: BookingStatus;
  /** Libellé traduit. Par défaut le libellé français de l'administration. */
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1",
        "text-caption font-semibold",
        statusStyles[status],
        className,
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label ?? statusLabels[status]}
    </span>
  );
}

/**
 * Marqueur de donnée non définitive. Visible uniquement hors production, afin
 * que l'équipe repère immédiatement ce qui reste à fournir sans exposer ces
 * mentions aux visiteurs.
 */
export function DataFlag({
  status,
  label,
}: {
  status: "DEMO" | "TO_CONFIGURE";
  label: string;
}) {
  if (process.env.NODE_ENV === "production") return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5",
        "text-[0.625rem] font-bold tracking-wide uppercase",
        status === "DEMO"
          ? "bg-amber-100 text-amber-800"
          : "bg-sky-100 text-sky-800",
      )}
    >
      {status === "DEMO" ? "DEMO" : "À CONFIGURER"} · {label}
    </span>
  );
}
