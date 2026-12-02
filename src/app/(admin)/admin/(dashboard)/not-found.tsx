import Link from "next/link";
import { adminRoutes } from "@/config/routes";

/** 404 de l'administration : référence introuvable, activité supprimée… */
export default function AdminNotFound() {
  return (
    <div className="flex min-h-[60svh] items-center justify-center px-5 py-16">
      <div className="max-w-md text-center">
        <p className="font-display text-[3.5rem] leading-none font-semibold text-clay-300">
          404
        </p>
        <h1 className="mt-3 text-h3">Cet élément n&apos;existe pas</h1>
        <p className="mt-2 text-body text-ink-muted">
          La réservation ou l&apos;activité demandée est introuvable. Elle a
          peut-être été supprimée, ou le lien est incorrect.
        </p>

        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Link
            href={adminRoutes.bookings}
            className="inline-flex h-11 items-center justify-center rounded-full bg-deep-800 px-5 text-caption font-semibold text-shell"
          >
            Voir les réservations
          </Link>
          <Link
            href={adminRoutes.root}
            className="inline-flex h-11 items-center justify-center rounded-full border border-line-strong px-5 text-caption font-semibold"
          >
            Tableau de bord
          </Link>
        </div>
      </div>
    </div>
  );
}
