import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./Badge";
import { Reveal } from "./Reveal";

/**
 * Rythme vertical du site. Une seule échelle d'espacement de section évite
 * la dérive visuelle d'une page à l'autre.
 */
export function Section({
  id,
  tone = "default",
  spacing = "lg",
  className,
  children,
}: {
  id?: string;
  tone?: "default" | "sand" | "lakeshore" | "deep";
  spacing?: "md" | "lg" | "xl";
  className?: string;
  children: ReactNode;
}) {
  const tones = {
    default: "bg-bg",
    sand: "bg-sand-100",
    lakeshore: "bg-lakeshore",
    deep: "bg-deep-800 text-shell",
  } as const;

  const spacings = {
    md: "py-14 md:py-18",
    lg: "py-16 md:py-24",
    xl: "py-20 md:py-32",
  } as const;

  return (
    <section id={id} className={cn(tones[tone], spacings[spacing], className)}>
      <div className="container-page">{children}</div>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  tone = "dark",
  action,
  as = "h2",
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  tone?: "dark" | "light";
  action?: ReactNode;
  as?: "h1" | "h2";
  className?: string;
}) {
  const Tag = as;
  return (
    <div
      className={cn(
        "flex flex-col gap-6 md:flex-row md:items-end md:justify-between",
        align === "center" && "md:flex-col md:items-center",
        className,
      )}
    >
      <Reveal className={cn("max-w-2xl", align === "center" && "text-center")}>
        {eyebrow ? (
          <Eyebrow tone={tone === "light" ? "light" : "clay"}>{eyebrow}</Eyebrow>
        ) : null}
        <Tag
          className={cn(
            as === "h1" ? "text-h1" : "text-h2",
            eyebrow && "mt-3",
            tone === "light" && "text-shell",
          )}
        >
          {title}
        </Tag>
        {description ? (
          <p
            className={cn(
              "mt-4 text-body-lg",
              tone === "light" ? "text-shell/80" : "text-ink-muted",
            )}
          >
            {description}
          </p>
        ) : null}
      </Reveal>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
