"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";

function Star({ filled, className }: { filled: boolean; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={cn("size-full", className)}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    >
      <path d="M12 3.6l2.6 5.5 6 .85-4.35 4.2 1.05 5.95L12 17.3l-5.3 2.8 1.05-5.95L3.4 9.95l6-.85L12 3.6Z" />
    </svg>
  );
}

/** Affichage d'une note. Le texte porte l'information, pas seulement les étoiles. */
export function RatingDisplay({
  value,
  outOfLabel,
  size = "md",
  className,
}: {
  value: number;
  outOfLabel: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const dimension = size === "sm" ? "size-3.5" : "size-4";
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <span aria-hidden className="flex gap-0.5 text-clay-400">
        {[1, 2, 3, 4, 5].map((star) => (
          <span key={star} className={dimension}>
            <Star filled={star <= Math.round(value)} />
          </span>
        ))}
      </span>
      <span className="text-caption font-medium text-ink-muted">
        {value.toFixed(1)} {outOfLabel}
      </span>
    </div>
  );
}

/**
 * Saisie d'une note. Implémentée en groupe de boutons radio : navigable au
 * clavier (flèches), annoncée correctement, et fonctionnelle au tactile avec
 * des cibles de 44 px.
 */
export function RatingInput({
  value,
  onChange,
  label,
  hint,
}: {
  value: number;
  onChange: (value: number) => void;
  label: string;
  hint?: string;
}) {
  const name = useId();
  const [hovered, setHovered] = useState<number | null>(null);
  const shown = hovered ?? value;

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-caption font-semibold text-deep-700">{label}</legend>
      <div className="flex gap-1" onMouseLeave={() => setHovered(null)}>
        {[1, 2, 3, 4, 5].map((star) => (
          <label
            key={star}
            className={cn(
              "grid size-11 cursor-pointer place-items-center rounded-md transition-colors",
              "hover:bg-clay-100 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-action-500",
            )}
            onMouseEnter={() => setHovered(star)}
          >
            <input
              type="radio"
              name={name}
              value={star}
              checked={value === star}
              onChange={() => onChange(star)}
              className="sr-only"
            />
            <span
              className={cn(
                "size-7 transition-colors",
                star <= shown ? "text-clay-400" : "text-line-strong",
              )}
            >
              <Star filled={star <= shown} />
            </span>
            <span className="sr-only">{star}</span>
          </label>
        ))}
      </div>
      {hint ? <p className="text-caption text-ink-muted">{hint}</p> : null}
    </fieldset>
  );
}
