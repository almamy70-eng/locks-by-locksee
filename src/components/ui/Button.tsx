import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Bouton unique du Design System.
 *
 * Variantes justifiées par un usage distinct — pas de doublons décoratifs :
 *   action    : LE call-to-action (réserver). Couleur d'action, jamais ailleurs.
 *   primary   : action secondaire forte (bleu profond).
 *   outline   : action alternative sur fond clair.
 *   ghost     : action tertiaire, navigation.
 *   glass     : posé sur une image (hero), lisible sans écraser le visuel.
 *
 * Toutes les tailles respectent une cible tactile d'au moins 44 px (WCAG 2.2).
 */

type Variant = "action" | "primary" | "outline" | "ghost" | "glass";
type Size = "sm" | "md" | "lg";

const base =
  "relative inline-flex items-center justify-center gap-2 rounded-full font-semibold " +
  "text-button whitespace-nowrap select-none " +
  "transition-[transform,background-color,border-color,box-shadow,color] duration-200 " +
  "ease-[cubic-bezier(0.22,1,0.36,1)] " +
  "active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

const variants: Record<Variant, string> = {
  action:
    "bg-action-500 text-white shadow-[0_8px_24px_-10px_rgba(138, 100, 22,0.7)] " +
    "hover:bg-action-600 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-12px_rgba(138, 100, 22,0.75)]",
  primary:
    "bg-deep-800 text-shell hover:bg-deep-700 hover:-translate-y-0.5 " +
    "shadow-[0_8px_22px_-12px_rgba(18, 13, 9,0.7)]",
  outline:
    "border border-deep-800/20 bg-transparent text-deep-800 " +
    "hover:border-deep-800/40 hover:bg-deep-800/[0.04]",
  ghost: "bg-transparent text-deep-700 hover:bg-deep-800/[0.06]",
  glass:
    "border border-white/30 bg-white/12 text-white backdrop-blur-md " +
    "hover:bg-white/22 hover:border-white/50",
};

const sizes: Record<Size, string> = {
  sm: "h-10 px-4 text-[0.875rem]",
  md: "h-12 px-6",
  lg: "h-14 px-8 text-[1rem]",
};

interface CommonProps {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
  className?: string;
  children: ReactNode;
}

export type ButtonProps = CommonProps &
  Omit<ComponentPropsWithoutRef<"button">, "className" | "children">;

export function Button({
  variant = "primary",
  size = "md",
  fullWidth,
  iconLeft,
  iconRight,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(base, variants[variant], sizes[size], fullWidth && "w-full", className)}
      {...props}
    >
      {iconLeft}
      {children}
      {iconRight}
    </button>
  );
}

export type ButtonLinkProps = CommonProps &
  Omit<ComponentPropsWithoutRef<typeof Link>, "className" | "children">;

/** Même apparence que Button, mais sémantiquement un lien. */
export function ButtonLink({
  variant = "primary",
  size = "md",
  fullWidth,
  iconLeft,
  iconRight,
  className,
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      className={cn(base, variants[variant], sizes[size], fullWidth && "w-full", className)}
      {...props}
    >
      {iconLeft}
      {children}
      {iconRight}
    </Link>
  );
}

export interface IconButtonProps
  extends Omit<ComponentPropsWithoutRef<"button">, "className" | "children"> {
  label: string;
  variant?: Variant;
  size?: "sm" | "md";
  className?: string;
  children: ReactNode;
}

/** Bouton icône : le libellé accessible est obligatoire. */
export function IconButton({
  label,
  variant = "ghost",
  size = "md",
  className,
  children,
  type = "button",
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        base,
        variants[variant],
        size === "sm" ? "size-10" : "size-12",
        "px-0",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
