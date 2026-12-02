"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/provider";
import { mainNav, routes } from "@/config/routes";
import { localizedPath, stripLocale, locales } from "@/i18n/config";
import { ButtonLink } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Overlay";
import { Logo } from "./Logo";
import type { Locale } from "@/types";

/**
 * Navigation principale.
 *
 * Desktop : transparente au-dessus du hero, puis fond plein dès le défilement.
 * Mobile  : barre compacte + bouton « Réserver » TOUJOURS visible — le CTA
 *           principal ne doit jamais être caché derrière un menu.
 *
 * Le menu mobile est un simple panneau : pas de sous-niveaux, pas d'accordéon.
 */
/** Pages ouvrant sur un visuel plein écran sombre : la barre y est transparente. */
function hasDarkHero(path: string): boolean {
  return path === "/" || /^\/prestations\/[^/]+$/.test(path);
}

export function Navbar() {
  const { dict, locale, href } = useI18n();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const transparentOnTop = hasDarkHero(stripLocale(pathname ?? "/"));

  useEffect(() => {
    // Sur une page sans hero sombre, la barre est pleine d'emblée : rien à écouter.
    if (!transparentOnTop) return;

    const onScroll = () => setScrolled(window.scrollY > 24);

    // La synchronisation initiale (retour arrière, ancre, rechargement en
    // cours de page) passe par une frame d'animation plutôt que par un
    // setState synchrone dans l'effet, qui provoquerait un rendu en cascade.
    const frame = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [transparentOnTop]);

  // Le menu mobile se referme à chaque navigation.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (menuOpen) setMenuOpen(false);
  }

  const solid = scrolled || !transparentOnTop;
  const navLabels = dict.nav as unknown as Record<string, string>;
  const currentPath = stripLocale(pathname ?? "/");

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50",
          "transition-[background-color,box-shadow,backdrop-filter] duration-300",
          solid
            ? "border-b border-line bg-shell/85 backdrop-blur-xl"
            : "border-b border-transparent bg-transparent",
        )}
      >
        <nav
          aria-label={dict.nav.home}
          className="container-page flex h-16 items-center justify-between gap-4 md:h-20"
        >
          <Link href={href(routes.home)} className="shrink-0">
            <Logo tone={solid ? "dark" : "light"} />
            <span className="sr-only">{dict.nav.home}</span>
          </Link>

          <ul className="hidden items-center gap-1 lg:flex">
            {mainNav.map((item) => {
              const active = currentPath.startsWith(item.href);
              return (
                <li key={item.key}>
                  <Link
                    href={href(item.href)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative rounded-full px-3.5 py-2 text-[0.9375rem] font-medium transition-colors",
                      solid
                        ? active
                          ? "text-deep-900"
                          : "text-deep-700 hover:text-deep-900"
                        : active
                          ? "text-white"
                          : "text-white/80 hover:text-white",
                    )}
                  >
                    {navLabels[item.key]}
                    {active ? (
                      <span
                        aria-hidden
                        className={cn(
                          "absolute inset-x-3.5 -bottom-0.5 h-0.5 rounded-full",
                          solid ? "bg-action-500" : "bg-white",
                        )}
                      />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-2">
            <LocaleSwitch solid={solid} currentPath={currentPath} locale={locale} />

            <ButtonLink
              href={href(routes.booking)}
              variant="action"
              size="sm"
              className="hidden sm:inline-flex"
            >
              {dict.nav.book}
            </ButtonLink>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={dict.common.openMenu}
              aria-expanded={menuOpen}
              className={cn(
                "grid size-11 place-items-center rounded-full transition-colors lg:hidden",
                solid
                  ? "text-deep-800 hover:bg-deep-800/[0.06]"
                  : "text-white hover:bg-white/15",
              )}
            >
              <svg aria-hidden viewBox="0 0 24 24" className="size-6">
                <path
                  d="M4 7h16M4 12h16M4 17h16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </nav>
      </header>

      <Drawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={dict.nav.home}
        hideTitle
        closeLabel={dict.common.closeMenu}
        footer={
          <ButtonLink href={href(routes.booking)} variant="action" fullWidth>
            {dict.nav.book}
          </ButtonLink>
        }
      >
        <ul className="flex flex-col">
          {mainNav.map((item) => (
            <li key={item.key}>
              <Link
                href={href(item.href)}
                className="flex items-center justify-between border-b border-line py-4 text-h3"
              >
                {navLabels[item.key]}
                <svg aria-hidden viewBox="0 0 20 20" className="size-4 text-ink-muted">
                  <path
                    d="M7.5 4l6 6-6 6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Link>
            </li>
          ))}
          <li>
            <Link
              href={href(routes.contact)}
              className="flex items-center justify-between border-b border-line py-4 text-h3"
            >
              {dict.nav.contact}
            </Link>
          </li>
        </ul>
      </Drawer>
    </>
  );
}

/** Bascule de langue : conserve la page courante, change seulement le préfixe. */
function LocaleSwitch({
  solid,
  currentPath,
  locale,
}: {
  solid: boolean;
  currentPath: string;
  locale: Locale;
}) {
  const { dict } = useI18n();
  const other = locales.find((item) => item !== locale) ?? locale;
  // Une seule langue servie : rien à proposer.
  if (other === locale) return null;

  return (
    <Link
      href={localizedPath(currentPath, other)}
      hrefLang={other}
      aria-label={dict.common.changeLanguage}
      className={cn(
        "grid h-11 min-w-11 place-items-center rounded-full px-3 text-caption font-semibold uppercase transition-colors",
        solid ? "text-deep-700 hover:bg-deep-800/[0.06]" : "text-white/85 hover:bg-white/15",
      )}
    >
      {other}
    </Link>
  );
}
