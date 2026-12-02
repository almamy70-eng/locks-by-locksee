import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, locales } from "@/i18n/config";
import { activities as configActivities } from "@/config/activities";

/**
 * Routage des langues.
 *
 * URL canoniques :
 *   FR (langue par défaut) -> /activites/quad        (aucun préfixe)
 *   EN                     -> /en/activites/quad
 *
 * Le rendu s'appuie sur src/app/[locale]/… : les requêtes sans préfixe sont
 * réécrites en interne vers /fr/… sans changer l'URL affichée. Une visite
 * explicite de /fr/… est redirigée (301) vers la version sans préfixe, afin de
 * n'exposer qu'une seule URL par page à Google.
 *
 * L'administration (/admin) est hors i18n : elle est monolingue par choix.
 */
const PUBLIC_FILE = /\.[^/]+$/;

/**
 * Routes de métadonnées générées par Next (icônes, image de partage).
 * Elles vivent à la racine de app/, hors du segment [locale] : les réécrire
 * vers /fr/… les rendrait introuvables, et les aperçus de partage social
 * cesseraient de fonctionner.
 */
const METADATA_ROUTES = [
  "/opengraph-image",
  "/twitter-image",
  "/icon",
  "/apple-icon",
  "/manifest.webmanifest",
];

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/_next") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    METADATA_ROUTES.some(
      (route) => pathname === route || pathname.startsWith(`${route}/`),
    ) ||
    PUBLIC_FILE.test(pathname)
  ) {
    return NextResponse.next();
  }

  const segment = pathname.split("/")[1];

  // /fr/... -> redirection permanente vers l'URL canonique sans préfixe.
  if (segment === defaultLocale) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(defaultLocale.length + 1) || "/";
    return NextResponse.redirect(url, 308);
  }

  // Locale explicite et supportée : on laisse passer.
  if (locales.includes(segment as (typeof locales)[number])) {
    if (isUnknownSlug(pathname.slice(segment.length + 1))) {
      return notFoundRewrite(request, segment);
    }
    return withLocaleHeader(request, segment);
  }

  if (isUnknownSlug(pathname)) {
    return notFoundRewrite(request, defaultLocale);
  }

  // Aucun préfixe : réécriture interne vers la langue par défaut.
  const url = request.nextUrl.clone();
  url.pathname = `/${defaultLocale}${pathname === "/" ? "" : pathname}`;
  return withLocaleHeader(request, defaultLocale, url);
}

/**
 * Slugs connus des pages de prestation.
 *
 * Ces pages ne peuvent pas utiliser `dynamicParams = false` (une sauvegarde
 * dans l'administration les régénérait toutes en 404). Sans ce réglage, un
 * slug inconnu affiche bien la page « introuvable », mais en HTTP 200 à cause
 * du streaming de loading.tsx : un « soft 404 » que Google indexerait. Le
 * proxy écarte donc les slugs inconnus avant le rendu.
 */
const KNOWN_SLUGS: Record<string, ReadonlySet<string>> = {
  prestations: new Set(configActivities.map((activity) => activity.slug)),
};

function isUnknownSlug(path: string): boolean {
  const match = /^\/(prestations)\/([^/]+)\/?$/.exec(path);
  if (!match) return false;
  let slug: string;
  try {
    slug = decodeURIComponent(match[2]);
  } catch {
    return true; // encodage invalide : aucune page ne peut y correspondre
  }
  return !KNOWN_SLUGS[match[1]].has(slug);
}

/** Réécrit vers une route qui n'existe pas : Next répond un vrai 404. */
function notFoundRewrite(request: NextRequest, locale: string) {
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}/__introuvable`;
  return withLocaleHeader(request, locale, url);
}

/**
 * La locale est propagée par en-tête de requête : le layout racine — qui rend
 * <html> et ne reçoit donc pas de params de route — peut ainsi renseigner
 * correctement l'attribut `lang`.
 */
function withLocaleHeader(request: NextRequest, locale: string, rewriteTo?: URL) {
  const headers = new Headers(request.headers);
  headers.set("x-lrdl-locale", locale);

  return rewriteTo
    ? NextResponse.rewrite(rewriteTo, { request: { headers } })
    : NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!api|admin|_next/static|_next/image|favicon.ico).*)"],
};
