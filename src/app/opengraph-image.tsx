import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";

/**
 * Image de partage (Open Graph et Twitter/X), générée au build.
 *
 * Elle est composée à partir des couleurs du Design System plutôt que
 * photographique : aucun visuel n'ayant été fourni, il aurait fallu inventer
 * une image du lieu. Dès qu'une photo réelle sera disponible, ce fichier pourra
 * être remplacé par `opengraph-image.jpg`.
 */
export const alt = `${siteConfig.name} — pose et entretien de locks à Dakar`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          padding: 72,
          backgroundImage:
            "radial-gradient(90% 60% at 72% 14%, #f2ccc9 0%, transparent 60%)," +
            "radial-gradient(70% 45% at 20% 6%, #ea7838 0%, transparent 58%)," +
            "linear-gradient(178deg, #261f18 0%, #275267 26%, #85403b 60%, #b8922f 82%, #e0cfb2 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        {/* Cordon dunaire : rappelle le hero du site. */}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 150,
            background: "linear-gradient(to top, #120d09 35%, rgba(9,24,32,0) 100%)",
          }}
        />

        <div style={{ position: "relative", display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontSize: 22,
              letterSpacing: 6,
              textTransform: "uppercase",
              color: "rgba(255,255,255,0.72)",
            }}
          >
            Cité Fadia · Dakar
          </div>

          <div
            style={{
              display: "flex",
              marginTop: 20,
              fontSize: 78,
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: -2,
            }}
          >
            Vos locks, notre passion.
          </div>

          <div
            style={{
              display: "flex",
              marginTop: 24,
              fontSize: 30,
              color: "rgba(255,255,255,0.82)",
            }}
          >
            Micro locks · Sisterlocks · Dreadlocks — réservation en ligne
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              marginTop: 44,
            }}
          >
            <div
              style={{
                display: "flex",
                width: 46,
                height: 46,
                borderRadius: 999,
                background: "linear-gradient(150deg, #e0c06c 0%, #b8922f 52%, #8a6416 100%)",
              }}
            />
            <div style={{ display: "flex", fontSize: 30, fontWeight: 600 }}>
              {siteConfig.name}
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
