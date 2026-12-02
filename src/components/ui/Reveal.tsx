"use client";

import { useEffect, useRef } from "react";
import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Révélation au défilement.
 *
 * Deux garde-fous non négociables :
 *   1. Le contenu n'est JAMAIS masqué derrière l'animation. Le rendu serveur
 *      est visible ; l'état masqué n'est appliqué qu'après le montage côté
 *      client. Sans JavaScript, ou si l'observateur échoue, le contenu reste
 *      lisible et indexable.
 *   2. `prefers-reduced-motion` court-circuite entièrement l'effet.
 *
 * L'animation est pilotée directement sur le nœud DOM via une ref, sans état
 * React : une révélation au scroll est un effet purement visuel, la faire
 * transiter par un rendu React ne servirait qu'à provoquer des rendus en
 * cascade sur des pages qui en comptent des dizaines.
 */
export function Reveal({
  as: Tag = "div",
  delay = 0,
  distance = 16,
  className,
  children,
}: {
  as?: ElementType;
  /** Décalage en millisecondes, pour l'apparition en cascade d'une grille. */
  delay?: number;
  distance?: number;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Armement : on masque seulement maintenant, donc jamais côté serveur.
    node.style.opacity = "0";
    node.style.transform = `translate3d(0, ${distance}px, 0)`;
    node.style.willChange = "opacity, transform";

    const reveal = () => {
      node.style.transitionDelay = `${delay}ms`;
      node.style.opacity = "1";
      node.style.transform = "none";
      // Libère la couche de composition une fois l'animation terminée.
      window.setTimeout(() => {
        node.style.willChange = "";
      }, 700 + delay);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            reveal();
            observer.disconnect();
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [delay, distance]);

  return (
    <Tag
      ref={ref}
      className={cn(
        "transition-[opacity,transform] duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
        "motion-reduce:transition-none",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
