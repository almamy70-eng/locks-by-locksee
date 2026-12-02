import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import Script from "next/script";
import { Playfair_Display, Inter } from "next/font/google";
import { getDictionary } from "@/i18n";
import { I18nProvider } from "@/i18n/provider";
import { isLocale, locales, localeHtmlLang } from "@/i18n/config";
import { siteConfig } from "@/config/site";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ToastProvider } from "@/components/ui/Feedback";
import { JsonLd } from "@/components/seo/JsonLd";
import { organizationJsonLd } from "@/lib/seo";
import {
  getSettings,
  toSchemaOpeningHours,
} from "@/server/repositories/settings.repository";
import "@/app/globals.css";

/**
 * Layout racine du site public.
 *
 * Le projet utilise deux layouts racine distincts — site public et
 * administration — via les groupes de routes (site) et (admin). Conséquence
 * directe : la locale vient des paramètres de route, l'attribut `lang` est
 * correct sans lecture d'en-tête, et les pages restent générables
 * statiquement (aucune API dynamique dans la chaîne de rendu).
 */

/**
 * Playfair Display (titres) reprend l'élégance des visuels de Locksee, Inter
 * (texte) la lisibilité sur petits écrans. next/font auto-héberge et précharge
 * les deux, avec `display: swap` : aucun texte invisible pendant le
 * chargement, aucune requête vers un domaine tiers.
 *
 * La variable garde son nom d'origine (--font-literata) : globals.css s'y
 * réfère, seule la police change.
 */
const display = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-literata",
});

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.name} — locks à Dakar`,
    template: `%s | ${siteConfig.name}`,
  },
  applicationName: siteConfig.name,
  formatDetection: { telephone: true },
};

export const viewport: Viewport = {
  themeColor: "#fbf8f3",
  width: "device-width",
  initialScale: 1,
  // Le zoom reste possible : le désactiver serait une régression d'accessibilité.
  maximumScale: 5,
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function SiteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const [dict, settings] = await Promise.all([
    getDictionary(locale),
    getSettings(),
  ]);
  const gaId = siteConfig.analytics.gaMeasurementId;

  return (
    <html
      lang={localeHtmlLang[locale]}
      data-scroll-behavior="smooth"
      className={`${display.variable} ${inter.variable}`}
    >
      <body className="min-h-screen bg-bg text-ink antialiased">
        <I18nProvider locale={locale} dict={dict}>
          <ToastProvider>
            {/* Lien d'évitement : première tabulation de la page (WCAG 2.4.1). */}
            <a
              href="#contenu"
              className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:rounded-full focus:bg-deep-800 focus:px-5 focus:py-3 focus:text-shell"
            >
              {dict.common.skipToContent}
            </a>

            <Navbar />

            <main id="contenu">{children}</main>

            <Footer settings={settings} />
          </ToastProvider>
        </I18nProvider>

        <JsonLd
          data={organizationJsonLd(
            settings,
            toSchemaOpeningHours(settings.openingHours),
          )}
        />

        {/* La mesure d'audience n'est chargée que si un identifiant est configuré. */}
        {gaId ? (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
              strategy="afterInteractive"
            />
            <Script id="ga-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}',{anonymize_ip:true});`}
            </Script>
          </>
        ) : null}
      </body>
    </html>
  );
}
