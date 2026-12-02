"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { footerNav, routes } from "@/config/routes";
import { siteConfig } from "@/config/site";
import { socialLinks } from "@/lib/social-links";
import { telLink, whatsappLink } from "@/lib/contact-links";
import type { SiteSettings } from "@/types/settings";
import { localizedPath, locales, localeLabels } from "@/i18n/config";
import { Logo } from "./Logo";
import { stripLocale } from "@/i18n/config";
import { usePathname } from "next/navigation";

/**
 * Pied de page.
 *
 * Les blocs de contact n'apparaissent que si la donnée existe réellement en
 * configuration : pas de numéro fictif, pas d'adresse approximative, pas de
 * lien mort. Une mention discrète signale que ces informations arrivent.
 */
export function Footer({ settings }: { settings: SiteSettings }) {
  const { dict, locale, href } = useI18n();
  const pathname = usePathname();
  const navLabels = dict.nav as unknown as Record<string, string>;

  const { phone, email, addressLine: address } = settings;
  const whatsapp = whatsappLink(settings.whatsapp);
  const tel = telLink(phone);
  const hasContact = Boolean(phone || email || whatsapp);

  return (
    <footer className="bg-deep-800 text-shell">
      <div className="container-page py-14 md:py-18">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-1">
            <Logo tone="light" />
            <p className="mt-4 max-w-xs text-body text-shell/70">
              {dict.footer.tagline}
            </p>

            {socialLinks.length > 0 ? (
              <>
                <h2 className="mt-8 text-label text-shell/50 uppercase">
                  {dict.footer.socialTitle}
                </h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {socialLinks.map((link) => (
                    <li key={link.key}>
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={dict.footer.socialLinkLabel.replace(
                          "{network}",
                          link.label,
                        )}
                        className="inline-flex min-h-9 items-center rounded-full border border-white/15 px-3.5 text-caption font-medium text-shell/85 transition-colors hover:border-white/40 hover:text-shell"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>

          <nav aria-label={dict.footer.exploreTitle}>
            <h2 className="text-label text-shell/50 uppercase">
              {dict.footer.exploreTitle}
            </h2>
            <ul className="mt-4 space-y-2.5">
              {footerNav.explore.map((item) => (
                <li key={item.key}>
                  <Link
                    href={href(item.href)}
                    className="text-body text-shell/80 transition-colors hover:text-shell"
                  >
                    {navLabels[item.key]}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={dict.footer.infoTitle}>
            <h2 className="text-label text-shell/50 uppercase">
              {dict.footer.infoTitle}
            </h2>
            <ul className="mt-4 space-y-2.5">
              {footerNav.info.map((item) => (
                <li key={item.key}>
                  <Link
                    href={href(item.href)}
                    className="text-body text-shell/80 transition-colors hover:text-shell"
                  >
                    {navLabels[item.key]}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="text-label text-shell/50 uppercase">
              {dict.footer.contactTitle}
            </h2>

            {hasContact ? (
              <ul className="mt-4 space-y-2.5 text-body text-shell/80">
                {tel && phone ? (
                  <li>
                    <a
                      href={tel}
                      className="transition-colors hover:text-shell"
                    >
                      {phone}
                    </a>
                  </li>
                ) : null}
                {whatsapp ? (
                  <li>
                    <a
                      href={whatsapp}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-colors hover:text-shell"
                    >
                      {dict.common.whatsapp}
                    </a>
                  </li>
                ) : null}
                {email ? (
                  <li>
                    <a
                      href={`mailto:${email}`}
                      className="break-all transition-colors hover:text-shell"
                    >
                      {email}
                    </a>
                  </li>
                ) : null}
                {address ? <li className="text-shell/70">{address}</li> : null}
              </ul>
            ) : (
              <p className="mt-4 max-w-xs text-caption text-shell/55">
                {dict.footer.dataNotice}
              </p>
            )}

            {locales.length > 1 ? (
              <>
                <h2 className="mt-8 text-label text-shell/50 uppercase">
                  {dict.footer.languageTitle}
                </h2>
                <ul className="mt-3 flex gap-2">
                  {locales.map((item) => (
                    <li key={item}>
                      <Link
                        href={localizedPath(stripLocale(pathname ?? "/"), item)}
                        hrefLang={item}
                        aria-current={item === locale ? "true" : undefined}
                        className={
                          item === locale
                            ? "rounded-full bg-shell/15 px-3 py-1.5 text-caption font-semibold text-shell"
                            : "rounded-full px-3 py-1.5 text-caption text-shell/70 transition-colors hover:text-shell"
                        }
                      >
                        {localeLabels[item]}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-caption text-shell/55 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {siteConfig.name}. {dict.footer.rights}
          </p>
          <Link
            href={href(routes.terms)}
            className="transition-colors hover:text-shell/80"
          >
            {dict.footer.terms}
          </Link>
        </div>
      </div>
    </footer>
  );
}
