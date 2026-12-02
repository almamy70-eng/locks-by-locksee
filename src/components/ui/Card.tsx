import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Surface de base du Design System. Toutes les cartes du produit
 * (activité, prix, réservation, avis) s'appuient dessus — une seule
 * définition de rayon, de bordure et d'élévation.
 */
export function Card({
  as: Tag = "div",
  tone = "surface",
  interactive = false,
  className,
  children,
}: {
  as?: "div" | "article" | "section" | "li";
  tone?: "surface" | "muted" | "sand" | "deep" | "outline";
  /** Ajoute l'élévation au survol. À réserver aux cartes réellement cliquables. */
  interactive?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const tones = {
    surface: "bg-surface border border-line",
    muted: "bg-surface-muted border border-line",
    sand: "bg-sand-100 border border-sand-200",
    deep: "bg-deep-800 text-shell border border-white/10",
    outline: "bg-transparent border border-line",
  } as const;

  return (
    <Tag
      className={cn(
        "rounded-lg",
        tones[tone],
        interactive &&
          "transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] " +
            "hover:-translate-y-1 hover:shadow-[0_18px_48px_-16px_rgba(26, 20, 16,0.22)]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function CardBody({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("p-5 md:p-6", className)}>{children}</div>;
}

export function CardTitle({
  as: Tag = "h3",
  className,
  children,
}: {
  as?: "h2" | "h3" | "h4";
  className?: string;
  children: ReactNode;
}) {
  return <Tag className={cn("text-h3", className)}>{children}</Tag>;
}

/** Séparateur horizontal discret, aligné sur la couleur de trait globale. */
export function Divider({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-line", className)} />;
}
