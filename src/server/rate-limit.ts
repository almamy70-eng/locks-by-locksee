import "server-only";

/**
 * Limitation de débit en mémoire (fenêtre glissante fixe).
 *
 * Suffisant pour une instance unique — le déploiement cible de ce projet.
 * En cas de passage à plusieurs instances, remplacer le `Map` par Redis :
 * la signature de `rateLimit` reste identique.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

/** Purge opportuniste pour éviter toute croissance non bornée de la Map. */
function sweep(now: number) {
  if (buckets.size < 5000) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return { ok: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
    };
  }
  return { ok: true, remaining: limit - bucket.count, retryAfterSeconds: 0 };
}

/**
 * Identifiant de l'appelant. On ne conserve jamais l'IP en base : elle ne sert
 * que de clé éphémère en mémoire.
 */
export function clientKey(request: Request, scope: string): string {
  return `${scope}:${clientIp(request.headers)}`;
}

/**
 * Adresse IP réelle du visiteur.
 *
 * Sur Render, le proxy N'EFFACE PAS l'en-tête `X-Forwarded-For` envoyé par le
 * navigateur : il y ajoute ses propres valeurs. La première entrée est donc
 * choisie par le visiteur, qui pouvait en changer à chaque requête et
 * contourner toutes les limites de débit — y compris celle de la connexion
 * administrateur.
 *
 * Cloudflare, placé devant chaque service Render, pose `True-Client-IP` et
 * `CF-Connecting-IP` en écrasant toute valeur fournie par le client : ce sont
 * les seules sources fiables, et c'est la recommandation du support Render.
 * `X-Forwarded-For` ne reste qu'en dernier recours (développement local).
 */
export function clientIp(headers: Headers): string {
  const trusted =
    headers.get("true-client-ip") ?? headers.get("cf-connecting-ip");
  if (trusted?.trim()) return trusted.trim();
  const forwarded = headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}
