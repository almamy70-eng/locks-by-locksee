/**
 * Nouveau secret de double authentification pour l'administration.
 *
 *   npm run totp:new            (propriétaire, ADMIN_TOTP_SECRET)
 *   npm run totp:new -- staff   (équipe, STAFF_TOTP_SECRET)
 *
 * Affiche le secret, écrit le QR code à scanner dans le dossier temporaire du
 * système (jamais dans le projet : ce QR vaut le secret lui-même), et donne le
 * code du moment pour vérifier que le téléphone affiche bien le même.
 *
 * Ordre à respecter : scanner le QR AVANT de poser la variable dans Render.
 * Dans l'autre sens, la personne concernée ne peut plus se connecter tant
 * qu'elle n'a pas le secret sur son téléphone.
 */
import { createHmac, randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import QRCode from "qrcode";

const role = (process.argv[2] ?? "owner").toLowerCase() === "staff" ? "staff" : "owner";
const variable = role === "staff" ? "STAFF_TOTP_SECRET" : "ADMIN_TOTP_SECRET";
const account = role === "staff" ? "equipe" : "proprietaire";

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32(buffer) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

function currentCode(key) {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const digest = createHmac("sha1", key).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1e6).padStart(6, "0");
}

const key = randomBytes(20); // 160 bits, taille recommandée par la RFC 4226
const secret = base32(key);
const issuer = "Les Roses du Lac";
const uri =
  `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}` +
  `?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;

const file = path.join(tmpdir(), `lrdl-2fa-${account}.png`);
await QRCode.toFile(file, uri, { width: 360, margin: 2 });

console.log(`
Double authentification — compte ${account}

1. Scanner ce QR code avec l'application d'authentification du téléphone :
   ${file}
   (ou saisir la clé à la main : ${secret})

2. Vérifier que le téléphone affiche : ${currentCode(key)}  (change toutes les 30 s)

3. Seulement ensuite, dans Render > les-roses-du-lac > Environment :
   ${variable}=${secret}

Puis supprimer le fichier du QR code : il donne accès au compte.
`);
