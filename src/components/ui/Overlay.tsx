"use client";

import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useEscapeKey, useFocusTrap, useLockBodyScroll } from "@/hooks/useOverlay";
import { IconButton } from "./Button";

/**
 * Couche modale unique servant Modal, Drawer et Dialog.
 *
 * Une seule implémentation du portail, du piège de focus, du verrouillage du
 * défilement et de la fermeture par Échap : les trois composants n'en sont que
 * des présentations différentes.
 */

interface OverlayProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Masque le titre visuellement tout en le gardant pour les lecteurs d'écran. */
  hideTitle?: boolean;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  variant?: "modal" | "drawer" | "sheet";
  size?: "sm" | "md" | "lg" | "full";
  closeLabel?: string;
  className?: string;
}

export function Overlay({
  open,
  onClose,
  title,
  hideTitle,
  description,
  children,
  footer,
  variant = "modal",
  size = "md",
  closeLabel = "Fermer",
  className,
}: OverlayProps) {
  const containerRef = useFocusTrap(open);

  useLockBodyScroll(open);
  useEscapeKey(open, onClose);

  // Une couche modale ne s'ouvre jamais pendant le rendu serveur : elle est
  // toujours la conséquence d'une interaction. Tester la présence du document
  // suffit donc, sans drapeau de montage ni rendu supplémentaire.
  if (!open || typeof document === "undefined") return null;

  const sizes = {
    sm: "max-w-md",
    md: "max-w-xl",
    lg: "max-w-3xl",
    full: "max-w-none",
  } as const;

  const panelPosition =
    variant === "drawer"
      ? "fixed inset-y-0 right-0 w-full sm:max-w-md rounded-none sm:rounded-l-xl"
      : variant === "sheet"
        ? "fixed inset-x-0 bottom-0 w-full rounded-t-xl max-h-[88svh]"
        : cn(
            "fixed left-1/2 top-1/2 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2",
            "rounded-xl max-h-[88svh]",
            sizes[size],
          );

  // Classes littérales : Tailwind analyse le code source, une classe construite
  // par concaténation ne serait jamais générée.
  const enter = {
    drawer: "motion-safe:animate-lrdl-slide-left",
    sheet: "motion-safe:animate-lrdl-slide-up",
    modal: "motion-safe:animate-lrdl-zoom-in",
  }[variant];

  return createPortal(
    <div className="fixed inset-0 z-[100]">
      <button
        type="button"
        aria-label={closeLabel}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-deep-900/55 backdrop-blur-[2px] motion-safe:animate-lrdl-fade-in"
      />

      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "flex flex-col overflow-hidden bg-surface shadow-[0_24px_70px_-20px_rgba(9,24,32,0.45)]",
          panelPosition,
          enter,
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 md:px-6">
          <div className={cn(hideTitle && "sr-only")}>
            <h2 className="text-h3">{title}</h2>
            {description ? (
              <p className="mt-1 text-caption text-ink-muted">{description}</p>
            ) : null}
          </div>
          <IconButton label={closeLabel} size="sm" onClick={onClose} className="-mr-2 shrink-0">
            <svg aria-hidden viewBox="0 0 20 20" className="size-5">
              <path
                d="M5 5l10 10M15 5L5 15"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
          </IconButton>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 md:px-6">
          {children}
        </div>

        {footer ? (
          <div className="border-t border-line bg-surface px-5 py-4 md:px-6">{footer}</div>
        ) : null}
      </div>

    </div>,
    document.body,
  );
}

/** Fenêtre centrée. */
export function Modal(props: Omit<OverlayProps, "variant">) {
  return <Overlay {...props} variant="modal" />;
}

/** Panneau latéral (menu, filtres). */
export function Drawer(props: Omit<OverlayProps, "variant">) {
  return <Overlay {...props} variant="drawer" />;
}

/** Feuille remontant du bas — schéma de manipulation naturel sur mobile. */
export function Sheet(props: Omit<OverlayProps, "variant">) {
  return <Overlay {...props} variant="sheet" />;
}

/** Dialogue de confirmation : une question, deux issues explicites. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  tone = "default",
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  tone?: "default" | "danger";
}) {
  return (
    <Overlay open={open} onClose={onClose} title={title} size="sm" closeLabel={cancelLabel}>
      <p className="text-body text-ink-muted">{message}</p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          className="h-12 rounded-full border border-line-strong px-6 text-button font-semibold"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={cn(
            "h-12 rounded-full px-6 text-button font-semibold text-white",
            tone === "danger" ? "bg-status-cancelled" : "bg-deep-800",
          )}
        >
          {confirmLabel}
        </button>
      </div>
    </Overlay>
  );
}
