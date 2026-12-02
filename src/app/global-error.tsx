"use client";

/**
 * Dernier filet de sécurité : erreur survenue dans un layout racine lui-même.
 *
 * À ce stade, ni les polices, ni les styles, ni le contexte i18n ne sont
 * garantis. Cette page ne dépend donc de rien : elle rend son propre document
 * et embarque ses styles en ligne. Elle doit fonctionner même quand tout le
 * reste a échoué.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="fr">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "2rem",
          background: "#fbf8f3",
          color: "#1a1410",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
          textAlign: "center",
        }}
      >
        <main style={{ maxWidth: "32rem" }}>
          <p
            style={{
              margin: 0,
              fontSize: "0.75rem",
              fontWeight: 600,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "#87552e",
            }}
          >
            Locks By Locksee
          </p>

          <h1 style={{ margin: "0.75rem 0 0", fontSize: "1.75rem", lineHeight: 1.15 }}>
            Le site est momentanément indisponible
          </h1>

          <p style={{ margin: "0.75rem 0 0", lineHeight: 1.6, color: "#55646d" }}>
            Une erreur inattendue s&apos;est produite. Réessayez dans quelques
            instants — vos réservations existantes ne sont pas affectées.
          </p>

          <div
            style={{
              marginTop: "2rem",
              display: "flex",
              gap: "0.75rem",
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              onClick={reset}
              style={{
                height: "3rem",
                padding: "0 1.5rem",
                borderRadius: "999px",
                border: "none",
                background: "#d55c1c",
                color: "#ffffff",
                fontSize: "0.9375rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Réessayer
            </button>
            {/*
              <a> et non <Link> : à ce niveau, le routeur client fait partie de
              ce qui a échoué. Un rechargement complet de la page est la seule
              sortie fiable.
            */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              style={{
                height: "3rem",
                padding: "0 1.5rem",
                display: "inline-flex",
                alignItems: "center",
                borderRadius: "999px",
                border: "1px solid #d3c3ad",
                color: "#1a1410",
                fontSize: "0.9375rem",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Retour à l&apos;accueil
            </a>
          </div>

          {error.digest ? (
            <p style={{ marginTop: "1.5rem", fontSize: "0.75rem", color: "#8e7757" }}>
              Code d&apos;erreur : {error.digest}
            </p>
          ) : null}
        </main>
      </body>
    </html>
  );
}
