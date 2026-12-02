"use client";

import { cn } from "@/lib/utils";

/**
 * Indicateur de progression du tunnel.
 *
 * Mobile  : une barre + « Étape 3 sur 8 ». Huit libellés ne tiennent pas sur
 *           375 px sans devenir illisibles.
 * Desktop : les étapes nommées, les précédentes cliquables pour revenir en
 *           arrière sans perdre la saisie.
 */
export function BookingStepper({
  steps,
  current,
  maxReached,
  onJump,
  stepLabel,
  ofLabel,
}: {
  steps: string[];
  current: number;
  /** Étape la plus avancée atteinte — au-delà, la navigation est bloquée. */
  maxReached: number;
  onJump: (index: number) => void;
  stepLabel: string;
  ofLabel: string;
}) {
  const progress = ((current + 1) / steps.length) * 100;

  return (
    <div className="w-full">
      {/* Mobile */}
      <div className="md:hidden">
        <div className="mb-2 flex items-baseline justify-between">
          <p className="text-label text-clay-600 uppercase">
            {stepLabel} {current + 1} {ofLabel} {steps.length}
          </p>
          <p className="text-caption font-semibold text-deep-700">{steps[current]}</p>
        </div>
        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={current + 1}
          aria-label={`${stepLabel} ${current + 1} ${ofLabel} ${steps.length}`}
          className="h-1.5 w-full overflow-hidden rounded-full bg-sand-200"
        >
          <div
            className="h-full rounded-full bg-action-500 transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Desktop */}
      <ol className="hidden items-center gap-1 md:flex">
        {steps.map((step, index) => {
          const done = index < current;
          const active = index === current;
          const reachable = index <= maxReached;

          return (
            <li key={step} className="flex min-w-0 flex-1 items-center gap-2">
              <button
                type="button"
                disabled={!reachable}
                onClick={() => reachable && onJump(index)}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "group flex min-w-0 items-center gap-2 rounded-full py-1.5 pr-3 pl-1.5 transition-colors",
                  reachable ? "cursor-pointer hover:bg-deep-800/[0.05]" : "cursor-default",
                )}
              >
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full text-[0.75rem] font-bold transition-colors",
                    active && "bg-action-500 text-white",
                    done && "bg-deep-800 text-shell",
                    !active && !done && "border border-line-strong text-ink-muted",
                  )}
                >
                  {done ? (
                    <svg aria-hidden viewBox="0 0 16 16" className="size-3.5">
                      <path
                        d="M3.5 8.4l3 3 6-6.4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    index + 1
                  )}
                </span>
                <span
                  className={cn(
                    "truncate text-caption font-semibold",
                    active ? "text-deep-800" : "text-ink-muted",
                  )}
                >
                  {step}
                </span>
              </button>
              {index < steps.length - 1 ? (
                <span
                  aria-hidden
                  className={cn(
                    "h-px min-w-3 flex-1 transition-colors",
                    done ? "bg-deep-800/40" : "bg-line",
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
