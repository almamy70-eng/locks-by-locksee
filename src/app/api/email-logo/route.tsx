import { readFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

/**
 * Logo en PNG, pour les e-mails : l'emblème de Locksee (silhouette couronnée)
 * dans un anneau or, sur le noir de l'en-tête des e-mails.
 *
 * Une vraie image matricielle, parce qu'aucun client e-mail ne rend le CSS de
 * façon fiable et que Gmail n'affiche pas le SVG. Le résultat est embarqué en
 * base64 par `npm run email:logo` (src/features/notifications/logo-data.ts).
 */
export const dynamic = "force-static";

const SIZE = 192;

export function GET() {
  const emblem = readFileSync(path.join(process.cwd(), "public/media/logo/emblem.png"));
  const src = `data:image/png;base64,${emblem.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          /* Fond transparent impossible en PNG via next/og : on peint le noir
             de l'en-tête pour que le disque s'y fonde exactement. */
          background: "#120d09",
        }}
      >
        <div
          style={{
            width: 160,
            height: 160,
            borderRadius: 160,
            display: "flex",
            padding: 6,
            backgroundImage: "linear-gradient(135deg, #f6e2a0 0%, #d4ae4a 45%, #9c7421 100%)",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- rendu next/og, pas une page */}
          <img src={src} width={148} height={148} alt="" style={{ borderRadius: 148 }} />
        </div>
      </div>
    ),
    {
      width: SIZE,
      height: SIZE,
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
    },
  );
}
