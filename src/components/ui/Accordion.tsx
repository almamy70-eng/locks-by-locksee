"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export interface FaqItem {
  question: string;
  answer: string;
}

/**
 * FAQ accessible, bâtie sur <details>/<summary> natifs :
 *   - fonctionne sans JavaScript,
 *   - clavier et lecteurs d'écran gérés par le navigateur,
 *   - le contenu des réponses reste dans le HTML, donc indexable par Google
 *     (indispensable pour le balisage FAQPage).
 *
 * L'état React ne sert qu'à animer la flèche.
 */
export function FAQ({
  items,
  className,
  idPrefix = "faq",
}: {
  items: FaqItem[];
  className?: string;
  idPrefix?: string;
}) {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div className={cn("divide-y divide-line border-y border-line", className)}>
      {items.map((item, index) => (
        <details
          key={`${idPrefix}-${index}`}
          className="group"
          open={open === index}
          onToggle={(event) => {
            const isOpen = (event.currentTarget as HTMLDetailsElement).open;
            setOpen(isOpen ? index : (current) => (current === index ? null : current));
          }}
        >
          <summary
            className={cn(
              "flex cursor-pointer list-none items-start justify-between gap-4 py-5",
              "text-h3 text-deep-800 transition-colors hover:text-clay-600",
              "[&::-webkit-details-marker]:hidden",
            )}
          >
            <span className="min-w-0 flex-1 text-[1.0625rem] leading-snug font-semibold">
              {item.question}
            </span>
            <span
              aria-hidden
              className={cn(
                "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-line-strong",
                "transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                "group-open:rotate-45 group-open:border-action-500 group-open:text-action-500",
              )}
            >
              <svg viewBox="0 0 16 16" className="size-3.5">
                <path
                  d="M8 3v10M3 8h10"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </summary>
          <div className="pb-6 text-body text-ink-muted">
            <p className="max-w-3xl">{item.answer}</p>
          </div>
        </details>
      ))}
    </div>
  );
}
