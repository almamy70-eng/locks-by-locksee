"use client";

import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/provider";

/**
 * Sélecteur de participants.
 *
 * Un champ numérique au clavier mobile est pénible ; deux boutons larges le
 * sont beaucoup moins. Le champ reste néanmoins un <input type="number">
 * réel et accessible, seulement masqué visuellement au profit des boutons.
 */
export function GuestSelector({
  value,
  min,
  max,
  onChange,
  label,
  hint,
  className,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
  hint?: string;
  className?: string;
}) {
  const { dict } = useI18n();
  const clamp = (next: number) => Math.min(Math.max(next, min), max);

  const stepButton =
    "grid size-14 place-items-center rounded-full border border-line-strong bg-surface " +
    "transition-[background-color,border-color,transform] duration-150 " +
    "hover:border-clay-400 hover:bg-clay-100 active:scale-95 " +
    "disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-surface";

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-center justify-between gap-6 rounded-lg border border-line bg-surface p-4">
        <div className="min-w-0">
          <p className="text-h3 text-[1.0625rem]">{label}</p>
          {hint ? <p className="mt-0.5 text-caption text-ink-muted">{hint}</p> : null}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            className={stepButton}
            onClick={() => onChange(clamp(value - 1))}
            disabled={value <= min}
            aria-label={`${dict.common.previous} — ${label}`}
          >
            <svg aria-hidden viewBox="0 0 20 20" className="size-5">
              <path d="M4.5 10h11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>

          <label className="min-w-10 text-center">
            <span className="sr-only">{label}</span>
            <input
              type="number"
              inputMode="numeric"
              min={min}
              max={max}
              value={value}
              onChange={(event) => onChange(clamp(Number(event.target.value) || min))}
              className={cn(
                "w-14 border-0 bg-transparent text-center text-h2 tabular-nums",
                "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none",
                "[&::-webkit-outer-spin-button]:appearance-none",
              )}
            />
          </label>

          <button
            type="button"
            className={stepButton}
            onClick={() => onChange(clamp(value + 1))}
            disabled={value >= max}
            aria-label={`${dict.common.next} — ${label}`}
          >
            <svg aria-hidden viewBox="0 0 20 20" className="size-5">
              <path
                d="M10 4.5v11M4.5 10h11"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
