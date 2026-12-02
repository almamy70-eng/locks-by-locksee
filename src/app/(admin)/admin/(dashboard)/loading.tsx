import { Skeleton } from "@/components/ui/States";

/** Chargement d'un écran d'administration : indicateurs puis liste. */
export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Chargement en cours</span>

      <header className="border-b border-line bg-surface px-4 py-5 md:px-8">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="mt-2 h-4 w-64" />
      </header>

      <div className="px-4 py-6 md:px-8">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24" rounded="lg" />
          ))}
        </div>

        <div className="mt-6 space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-20" rounded="lg" />
          ))}
        </div>
      </div>
    </div>
  );
}
