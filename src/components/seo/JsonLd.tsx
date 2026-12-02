/**
 * Injecte un bloc de données structurées. Le contenu est toujours construit
 * côté serveur à partir de la configuration ou de la base : aucune donnée
 * provenant de l'utilisateur n'est sérialisée ici.
 */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // Le JSON est produit par nos propres fonctions (lib/seo.ts).
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
