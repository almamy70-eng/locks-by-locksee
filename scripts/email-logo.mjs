/**
 * Régénère le logo embarqué dans les e-mails.
 *
 * L'image est produite par /api/email-logo, donc le serveur doit tourner :
 *   npm run dev        (dans un autre terminal)
 *   npm run email:logo
 *
 * Le résultat est écrit en base64 dans src/features/notifications/logo-data.ts.
 * On embarque plutôt qu'on ne pointe une URL : un e-mail ne peut charger une
 * image distante que si le site est en ligne et joignable, et beaucoup de
 * clients bloquent ces images par défaut.
 */
import { writeFileSync } from "node:fs";

const url = process.argv[2] ?? "http://localhost:3000/api/email-logo";

const response = await fetch(url).catch(() => null);
if (!response?.ok) {
  console.error(`Impossible de récupérer ${url}`);
  console.error("Le serveur tourne-t-il ? Passez l'URL en argument si le port diffère.");
  process.exit(1);
}

const bytes = Buffer.from(await response.arrayBuffer());

if (bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
  console.error("La réponse n'est pas un PNG valide.");
  process.exit(1);
}

const header = `/**
 * Logo en PNG, encodé en base64.
 *
 * Pourquoi embarquer l'image plutôt que la pointer par URL : un e-mail charge
 * ses images depuis une adresse publique, ce qui suppose que le site soit déjà
 * en ligne ET joignable. Tant que ce n'est pas le cas, le logo reste un carré
 * vide chez le destinataire — et même après, beaucoup de clients bloquent les
 * images distantes par défaut.
 *
 * Jointe au message, l'image s'affiche sans requête réseau et sans dépendre du
 * déploiement.
 *
 * Régénérer après modification de /api/email-logo :  npm run email:logo
 */
export const EMAIL_LOGO_BASE64 =
  "${bytes.toString("base64")}";

/** Identifiant de la pièce jointe, référencé par <img src="cid:…"> dans le HTML. */
export const EMAIL_LOGO_CID = "logo-lrdl";
`;

writeFileSync("src/features/notifications/logo-data.ts", header, "utf8");
console.log(`Logo régénéré : ${bytes.length} octets depuis ${url}`);
