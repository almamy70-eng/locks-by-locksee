"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useIsClient } from "@/hooks/useIsClient";
import { uid } from "@/lib/utils";

/* ============================================================================
   ALERT — message contextuel, dans le flux de la page
   ========================================================================== */

type AlertTone = "info" | "success" | "warning" | "danger";

const alertTones: Record<AlertTone, { box: string; icon: string; path: string }> = {
  info: {
    box: "bg-deep-50 border-deep-200 text-deep-800",
    icon: "text-deep-500",
    path: "M10 8.5v5M10 6.2v.6",
  },
  success: {
    box: "bg-status-confirmed-bg border-status-confirmed/25 text-status-confirmed",
    icon: "text-status-confirmed",
    path: "M6 10.5l2.6 2.6L14 7.6",
  },
  warning: {
    box: "bg-status-pending-bg border-status-pending/25 text-status-pending",
    icon: "text-status-pending",
    path: "M10 6.5v5M10 13.7v.4",
  },
  danger: {
    box: "bg-status-cancelled-bg border-status-cancelled/25 text-status-cancelled",
    icon: "text-status-cancelled",
    path: "M7 7l6 6M13 7l-6 6",
  },
};

export function Alert({
  tone = "info",
  title,
  children,
  className,
  action,
}: {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  const style = alertTones[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex gap-3 rounded-md border px-4 py-3.5 text-body",
        style.box,
        className,
      )}
    >
      <svg aria-hidden viewBox="0 0 20 20" className={cn("mt-0.5 size-5 shrink-0", style.icon)}>
        <circle
          cx="10"
          cy="10"
          r="8.2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          opacity="0.35"
        />
        <path
          d={style.path}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn(title && "mt-1", "opacity-90")}>{children}</div> : null}
      </div>
      {action}
    </div>
  );
}

/* ============================================================================
   TOAST — retour transitoire d'une action
   ========================================================================== */

interface ToastItem {
  id: string;
  tone: AlertTone;
  message: string;
}

interface ToastApi {
  push: (message: string, tone?: AlertTone) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  // Le portail vise document.body : il ne peut exister qu'après hydratation.
  const isClient = useIsClient();

  const push = useCallback((message: string, tone: AlertTone = "info") => {
    const id = uid("toast");
    setItems((current) => [...current, { id, tone, message }]);
    window.setTimeout(() => {
      setItems((current) => current.filter((item) => item.id !== id));
    }, 5000);
  }, []);

  const api = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {isClient &&
        createPortal(
          <div
            // aria-live : le message est annoncé sans voler le focus.
            aria-live="polite"
            aria-atomic="false"
            className="pointer-events-none fixed inset-x-4 bottom-4 z-[110] flex flex-col items-center gap-2 sm:right-6 sm:bottom-6 sm:left-auto sm:items-end"
          >
            {items.map((item) => (
              <div
                key={item.id}
                className={cn(
                  "pointer-events-auto w-full max-w-sm rounded-md border px-4 py-3 text-body shadow-[0_18px_48px_-16px_rgba(26, 20, 16,0.35)]",
                  "motion-safe:animate-lrdl-slide-up",
                  alertTones[item.tone].box,
                )}
              >
                {item.message}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  // Un composant hors provider ne doit pas casser : on dégrade silencieusement.
  return ctx ?? { push: () => undefined };
}
