import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

/**
 * Configuration ESLint « flat » (ESLint 9 / Next 16).
 *
 * eslint-config-next exporte directement des configurations plates : passer par
 * FlatCompat n'est plus nécessaire et provoque une erreur de résolution.
 */
const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    ignores: [".next/**", "node_modules/**", ".data/**", "next-env.d.ts"],
  },
  {
    rules: {
      // Les apostrophes typographiques sont écrites telles quelles dans le JSX
      // français ; l'échappement HTML rendrait le contenu illisible en relecture.
      "react/no-unescaped-entities": "off",
    },
  },
];

export default eslintConfig;
