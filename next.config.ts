import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Politique de sécurité du contenu (CSP).
 *
 * Elle dit au navigateur d'où la page a le droit de charger quelque chose.
 * Une injection de code qui passerait malgré tout ne pourrait ni charger un
 * script d'un autre site, ni envoyer des données ailleurs (connect-src), ni
 * détourner un formulaire (form-action), ni afficher le site dans un cadre
 * piégé (frame-ancestors).
 *
 * `'unsafe-inline'` reste nécessaire pour les scripts : Next injecte les
 * siens en ligne, et l'alternative (un nonce par requête) rendrait toutes les
 * pages dynamiques — plus lentes, et plus gourmandes pour une instance de
 * 512 Mo. Seuls Google Analytics et le site lui-même sont autorisés.
 * `'unsafe-eval'` et `ws:` ne servent qu'au rechargement à chaud en
 * développement.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://www.googletagmanager.com${isProduction ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.google-analytics.com https://*.googletagmanager.com",
  "font-src 'self' data:",
  `connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com${isProduction ? "" : " ws: wss:"}`,
  "media-src 'self' blob:",
  "frame-src 'none'",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(isProduction ? ["upgrade-insecure-requests"] : []),
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  /**
   * Mémoire : l'instance Render a 512 Mo et 0,5 CPU. Le 11 novembre 2026,
   * elle a dépassé sa limite et redémarré. La mémoire montait par paliers sans
   * jamais redescendre, au rythme des photos optimisées (sharp sous Linux).
   *
   * - WebP seul : l'encodage AVIF est de loin le plus gourmand en mémoire et
   *   en CPU, pour un gain de poids marginal sur des photos de 1280 px.
   * - Une photo à la fois : sharp encode en parallèle par défaut, et chaque
   *   encodage réserve plusieurs dizaines de Mo.
   * - Cache long : les photos de /public ne changent qu'au déploiement ; un
   *   cache court les ferait ré-encoder toutes les quatre heures.
   * Le reste (MALLOC_ARENA_MAX, taille du tas) est dans render.yaml.
   */
  experimental: {
    imgOptConcurrency: 1,
  },
  images: {
    formats: ["image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Les médias réels du client seront servis depuis /public/media (voir docs/MEDIAS.md).
    // Ajouter ici un remotePatterns si un CDN/DAM est utilisé plus tard.
    remotePatterns: [],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          ...(isProduction
            ? [
                /* HTTPS obligatoire pendant un an. Volontairement SANS
                   includeSubDomains ni preload : le domaine est sur un compte
                   Hostinger tiers, et d'autres sous-domaines (messagerie,
                   anciens services) pourraient ne pas avoir de certificat. */
                { key: "Strict-Transport-Security", value: "max-age=31536000" },
              ]
            : []),
        ],
      },
      {
        /* Administration : jamais indexée, jamais mise en cache par un proxy
           ou par le navigateur (fichier de clients, tableau de bord). */
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store, private" },
        ],
      },
      {
        source: "/admin",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store, private" },
        ],
      },
      {
        /* L'adresse technique de Render sert le même site que le domaine :
           elle ne doit pas être indexée comme doublon. Pas de redirection,
           pour ne rien changer au contrôle de santé de Render sur « / ». */
        source: "/:path*",
        has: [{ type: "host", value: ".*\\.onrender\\.com" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
};

export default nextConfig;
