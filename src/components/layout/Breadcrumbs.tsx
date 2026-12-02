import Link from "next/link";
import { localizedPath } from "@/i18n/config";
import { cn } from "@/lib/utils";
import type { Locale } from "@/types";

/**
 * Fil d'Ariane. Le balisage schema.org correspondant est ajouté séparément par
 * la page (breadcrumbJsonLd) afin de ne pas dupliquer la logique de données.
 */
export function Breadcrumbs({
  items,
  locale,
  label,
  tone = "dark",
  className,
}: {
  /** Le dernier élément est la page courante : il n'est pas cliquable. */
  items: { name: string; path: string }[];
  locale: Locale;
  label: string;
  tone?: "dark" | "light";
  className?: string;
}) {
  return (
    <nav aria-label={label} className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-caption">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={item.path} className="flex items-center gap-1.5">
              {last ? (
                <span
                  aria-current="page"
                  className={tone === "light" ? "text-white/90" : "text-ink-muted"}
                >
                  {item.name}
                </span>
              ) : (
                <>
                  <Link
                    href={localizedPath(item.path, locale)}
                    className={cn(
                      "underline-offset-2 transition-colors hover:underline",
                      tone === "light"
                        ? "text-white/70 hover:text-white"
                        : "text-ink-muted hover:text-deep-800",
                    )}
                  >
                    {item.name}
                  </Link>
                  <span
                    aria-hidden
                    className={tone === "light" ? "text-white/40" : "text-line-strong"}
                  >
                    /
                  </span>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
