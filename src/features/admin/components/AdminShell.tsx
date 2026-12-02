"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { adminRoutes } from "@/config/routes";
import { logoutAction } from "@/features/admin/actions";
import { Logo } from "@/components/layout/Logo";
import type { Role } from "@/types";

/**
 * Coquille de l'administration.
 *
 * Le propriétaire n'est pas développeur : pas de jargon, pas de menu profond,
 * cinq entrées, toutes de premier niveau. Sur mobile, la navigation devient une barre basse
 * (le propriétaire consulte ses réservations depuis son téléphone, souvent
 * debout, souvent d'une seule main) ; sur desktop, une colonne latérale.
 */
const NAV = [
  { href: adminRoutes.root, label: "Aujourd'hui", icon: HomeIcon, exact: true },
  { href: adminRoutes.bookings, label: "Réservations", icon: ListIcon },
  { href: adminRoutes.calendar, label: "Agenda", icon: CalendarIcon },
  { href: adminRoutes.clients, label: "Clientes", icon: UsersIcon },
  /* Les relances rapportent du chiffre d'affaires chaque semaine : elles
     passent avant la modération des avis, qui rejoint le second niveau. */
  { href: adminRoutes.relances, label: "Relances", icon: BellIcon },
];

/**
 * Second niveau : réglages de l'offre et de l'établissement.
 *
 * Ils se consultent ponctuellement, pas plusieurs fois par jour. Ils occupent
 * donc une place dans la colonne desktop et deux icônes dans l'en-tête mobile,
 * mais restent hors de la barre basse : à 375 px, une sixième colonne rendrait
 * tous les libellés illisibles.
 */
const SECONDARY_NAV = [
  /* Les tarifs se règlent rarement : la place de la barre basse va aux clientes. */
  { href: adminRoutes.activities, label: "Prestations", icon: TagIcon },
  { href: adminRoutes.reviews, label: "Avis", icon: StarIcon },
  { href: adminRoutes.settings, label: "Informations", icon: GearIcon },
  /* Le journal est un outil de supervision : l'équipe n'a pas à relire la
     trace de ses propres actions. La page revérifie le rôle de son côté —
     masquer une entrée de menu n'a jamais protégé une page. */
  {
    href: adminRoutes.auditLog,
    label: "Journal",
    icon: HistoryIcon,
    ownerOnly: true,
  },
];

function secondaryNavFor(role: Role) {
  return SECONDARY_NAV.filter(
    (item) => !("ownerOnly" in item && item.ownerOnly) || role === "OWNER",
  );
}

export function AdminShell({
  role,
  children,
}: {
  role: Role;
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const [loggingOut, setLoggingOut] = useState(false);

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname.startsWith(href);

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* ---------- Colonne latérale (desktop) ---------- */}
      <aside className="hidden w-64 shrink-0 border-r border-line bg-surface lg:flex lg:flex-col">
        <div className="border-b border-line px-5 py-5">
          <Logo />
        </div>

        <nav aria-label="Administration" className="flex-1 p-3">
          <ul className="space-y-1">
            {[...NAV, ...secondaryNavFor(role)].map((item, index) => {
              const exact = "exact" in item ? item.exact : undefined;
              const active = isActive(item.href, exact);
              const firstSecondary = index === NAV.length;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 py-2.5 text-body font-medium transition-colors",
                      active
                        ? "bg-deep-800 text-shell"
                        : "text-deep-700 hover:bg-deep-800/[0.06]",
                      firstSecondary && "mt-3 border-t border-line pt-4",
                    )}
                  >
                    <item.icon />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-line p-3">
          <p className="px-3 pb-2 text-caption text-ink-muted">
            {role === "OWNER" ? "Propriétaire" : "Équipe"}
          </p>
          <form
            action={logoutAction}
            onSubmit={() => setLoggingOut(true)}
            className="px-1"
          >
            <button
              type="submit"
              disabled={loggingOut}
              className="w-full rounded-md px-3 py-2.5 text-left text-body text-ink-muted transition-colors hover:bg-deep-800/[0.06] hover:text-deep-800"
            >
              {loggingOut ? "Déconnexion…" : "Se déconnecter"}
            </button>
          </form>
        </div>
      </aside>

      {/* ---------- En-tête mobile ---------- */}
      <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
        <Logo />
        <div className="flex shrink-0 items-center">
          {secondaryNavFor(role).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              title={item.label}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "grid size-10 place-items-center rounded-full transition-colors",
                isActive(item.href)
                  ? "bg-deep-800 text-shell"
                  : "text-deep-700 hover:bg-deep-800/[0.06]",
              )}
            >
              <item.icon />
            </Link>
          ))}
          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-full px-2 py-2 text-caption font-semibold text-ink-muted"
            >
              Quitter
            </button>
          </form>
        </div>
      </header>

      {/* ---------- Contenu ---------- */}
      <div className="min-w-0 flex-1 pb-20 lg:pb-0">{children}</div>

      {/* ---------- Barre de navigation basse (mobile) ---------- */}
      <nav
        aria-label="Administration"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {NAV.map((item) => {
            const active = isActive(item.href, item.exact);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-[3.5rem] flex-col items-center justify-center gap-1 px-1 py-2 text-[0.6875rem] font-semibold transition-colors",
                    active ? "text-action-600" : "text-ink-muted",
                  )}
                >
                  <item.icon />
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

/* ---------- Icônes (inline : aucune dépendance, aucun octet superflu) ------- */

function HomeIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5">
      <path
        d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1v-8.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5">
      <path
        d="M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5">
      <rect
        x="3.5"
        y="5"
        width="17"
        height="15"
        rx="2.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M3.5 9.5h17M8 3.5v3M16 3.5v3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5">
      <path
        d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.2a6.5 6.5 0 0 1 3.5 5.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5">
      <path
        d="M12 3.8l2.5 5.3 5.8.8-4.2 4 1 5.7L12 16.9 6.9 19.6l1-5.7-4.2-4 5.8-.8L12 3.8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5">
      <path
        d="M6 9a6 6 0 1 1 12 0c0 6.5 2.5 8 2.5 8h-17S6 15.5 6 9Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M10 20.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function HistoryIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5">
      <path
        d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3.5 5v4h4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 7.5V12l3 1.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5">
      <circle cx="12" cy="12" r="3.1" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M12 3.5v2.1M12 18.4v2.1M20.5 12h-2.1M5.6 12H3.5M18 6l-1.5 1.5M7.5 16.5 6 18M18 18l-1.5-1.5M7.5 7.5 6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TagIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5">
      <path
        d="M4 11V5.5A1.5 1.5 0 0 1 5.5 4H11l8.2 8.2a1.7 1.7 0 0 1 0 2.4l-4.6 4.6a1.7 1.7 0 0 1-2.4 0L4 11Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="8.4" cy="8.4" r="1.4" fill="currentColor" />
    </svg>
  );
}
