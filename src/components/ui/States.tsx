import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ============================================================================
   SKELETON — attente structurée, jamais un écran vide
   ========================================================================== */

export function Skeleton({
  className,
  rounded = "md",
}: {
  className?: string;
  rounded?: "sm" | "md" | "lg" | "full";
}) {
  const radius = {
    sm: "rounded-sm",
    md: "rounded-md",
    lg: "rounded-lg",
    full: "rounded-full",
  }[rounded];

  return (
    <div
      aria-hidden
      className={cn("relative overflow-hidden bg-sand-200/70", radius, className)}
    >
      <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/55 to-transparent motion-safe:animate-lrdl-shimmer" />
    </div>
  );
}

/** Squelette d'une carte d'activité — respecte la mise en page finale. */
export function ActivityCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <Skeleton className="aspect-[4/3] w-full" rounded="sm" />
      <div className="space-y-3 p-5">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  );
}

/** Squelette de la grille de créneaux. */
export function SlotsSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <Skeleton key={index} className="h-[4.5rem]" />
      ))}
    </div>
  );
}

/* ============================================================================
   ÉTATS VIDES ET ERREURS
   ========================================================================== */

function StateShell({
  icon,
  title,
  body,
  action,
  tone,
  className,
}: {
  icon: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
  tone: "neutral" | "danger";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-12 text-center",
        tone === "danger"
          ? "border-status-cancelled/30 bg-status-cancelled-bg/40"
          : "border-line-strong bg-surface-muted/60",
        className,
      )}
    >
      <div
        className={cn(
          "mb-4 flex size-12 items-center justify-center rounded-full",
          tone === "danger"
            ? "bg-status-cancelled/10 text-status-cancelled"
            : "bg-clay-100 text-clay-600",
        )}
      >
        {icon}
      </div>
      <p className="text-h3">{title}</p>
      {body ? <p className="mt-2 max-w-sm text-body text-ink-muted">{body}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

/** Rien à afficher — mais l'interface reste intentionnelle. */
export function EmptyState({
  title,
  body,
  action,
  className,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <StateShell
      tone="neutral"
      title={title}
      body={body}
      action={action}
      className={className}
      icon={
        <svg aria-hidden viewBox="0 0 24 24" className="size-6">
          <path
            d="M4 8.5h16M4 8.5l1.2 10a2 2 0 0 0 2 1.8h9.6a2 2 0 0 0 2-1.8L20 8.5M9 5.2h6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      }
    />
  );
}

/** Échec de chargement — toujours accompagné d'une action de reprise. */
export function ErrorState({
  title,
  body,
  action,
  className,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <StateShell
      tone="danger"
      title={title}
      body={body}
      action={action}
      className={className}
      icon={
        <svg aria-hidden viewBox="0 0 24 24" className="size-6">
          <path
            d="M12 8v5M12 16.2v.3M12 3.6l9 15.4H3l9-15.4Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      }
    />
  );
}
