import { Skeleton } from "@/components/ui/States";

/**
 * État de chargement des pages publiques.
 *
 * Il reprend le gabarit dominant du site — bandeau de titre puis grille de
 * cartes — pour que l'arrivée du contenu ne provoque pas de saut de mise en
 * page. Un simple indicateur tournant donnerait l'effet inverse.
 */
export default function SiteLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Chargement en cours</span>

      <section className="bg-lakeshore py-14 pt-28 md:py-18 md:pt-36">
        <div className="container-page">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="mt-4 h-10 w-3/4 max-w-xl" />
          <Skeleton className="mt-3 h-5 w-2/3 max-w-lg" />
        </div>
      </section>

      <section className="py-16 md:py-24">
        <div className="container-page grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="overflow-hidden rounded-lg border border-line bg-surface"
            >
              <Skeleton className="aspect-[4/3] w-full" rounded="sm" />
              <div className="space-y-3 p-5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
