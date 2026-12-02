import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Logo du client : l'emblème (soleil, palmier, vagues roses) suivi du nom en
 * typographie.
 *
 * L'emblème est extrait de la photo de profil WhatsApp envoyée par le client
 * (seule version disponible) : le pourtour de texte, coupé sur la capture, et
 * l'icône d'édition ont été retirés. Le nom reste en texte, donc net à toutes
 * les tailles et lisible par les moteurs. À remplacer par le fichier
 * d'origine (PNG transparent ou SVG) dès que le client le fournit.
 */
export function Logo({
  tone = "dark",
  className,
}: {
  tone?: "dark" | "light";
  className?: string;
}) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <Image
        src="/media/logo/emblem.png"
        alt=""
        aria-hidden
        width={44}
        height={44}
        priority
        className="size-10 shrink-0 rounded-full bg-white shadow-sm ring-1 ring-black/5 md:size-11"
      />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display text-[1.0625rem] font-semibold tracking-tight",
            tone === "light" ? "text-white" : "text-deep-800",
          )}
        >
          Locks By Locksee
        </span>
        <span
          className={cn(
            "mt-0.5 text-[0.625rem] font-semibold tracking-[0.18em] uppercase",
            tone === "light" ? "text-white/70" : "text-clay-600",
          )}
        >
          Cité Fadia · Dakar
        </span>
      </span>
    </span>
  );
}
