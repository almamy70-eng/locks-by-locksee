import "server-only";
import { NextResponse } from "next/server";

/**
 * Refus des envois venus d'un autre site (CSRF).
 *
 * Constaté le 14 novembre 2026 : un formulaire posé sur n'importe quel site
 * pouvait envoyer une réservation complète à /api/bookings, en `text/plain`
 * (ce type ne déclenche aucune vérification préalable du navigateur), et le
 * serveur la traitait. Le visiteur de ce site tiers créait ainsi, sans le
 * savoir, une réservation — ou relançait un paiement.
 *
 * Deux signaux, que tout navigateur récent envoie et qu'une page ne peut pas
 * falsifier :
 *   - `Sec-Fetch-Site: cross-site` ;
 *   - un en-tête `Origin` dont l'hôte n'est pas celui du site.
 * Sans aucun des deux (curl, script serveur), la requête passe : elle ne peut
 * pas porter la session d'un visiteur, ce n'est donc pas une attaque CSRF, et
 * la limitation de débit s'applique toujours.
 *
 * Ne pas l'appliquer au webhook Unitech : il vient légitimement d'ailleurs, et
 * sa signature HMAC le protège.
 */
export function rejectCrossSite(request: Request): NextResponse | null {
  if (request.headers.get("sec-fetch-site") === "cross-site") return forbidden();

  const origin = request.headers.get("origin");
  if (!origin) return null;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return forbidden();
  }
  return allowedHosts(request).has(originHost) ? null : forbidden();
}

/**
 * Hôtes acceptés. Derrière Cloudflare puis Render, `Host` et
 * `X-Forwarded-Host` ne valent pas forcément la même chose ; les deux sont
 * admis, plus l'adresse publique déclarée. Une liste trop étroite bloquerait
 * toutes les réservations, sans aucune trace visible côté client.
 */
function allowedHosts(request: Request): Set<string> {
  const hosts = new Set<string>();
  for (const name of ["host", "x-forwarded-host"]) {
    const value = request.headers.get(name);
    if (value) for (const part of value.split(",")) hosts.add(part.trim());
  }
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (site) {
    try {
      hosts.add(new URL(site).host);
    } catch {
      /* adresse mal formée : on s'en tient aux en-têtes */
    }
  }
  return hosts;
}

function forbidden(): NextResponse {
  return NextResponse.json({ error: "cross_site_request" }, { status: 403 });
}
