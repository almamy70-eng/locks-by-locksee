import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * =============================================================================
 * CODES À USAGE UNIQUE (TOTP, RFC 6238)
 * =============================================================================
 *
 * Double authentification de l'administration : après le mot de passe, un code
 * à six chiffres affiché par Google Authenticator, Microsoft Authenticator ou
 * toute application compatible. Il change toutes les 30 secondes.
 *
 * Écrit sans dépendance : l'algorithme tient en vingt lignes autour de
 * `node:crypto`, et une bibliothèque de plus serait un paquet de plus à
 * surveiller (cf. l'audit npm du 13 novembre).
 *
 * Le secret partagé vit dans les variables d'environnement (ADMIN_TOTP_SECRET,
 * STAFF_TOTP_SECRET), en base32, comme l'affichent les applications. Il se
 * génère avec `npm run totp:new`.
 * =============================================================================
 */

const STEP_SECONDS = 30;
const DIGITS = 6;
/** Un pas de tolérance de chaque côté : horloge du téléphone un peu décalée. */
const DRIFT_STEPS = 1;

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of clean) {
    const index = BASE32.indexOf(char);
    if (index === -1) throw new Error("Secret TOTP invalide (base32 attendu).");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function hotp(key: Buffer, counter: number): string {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", key).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 10 ** DIGITS).padStart(DIGITS, "0");
}

/**
 * Dernier pas de temps accepté, par secret.
 *
 * Empêche de rejouer un code déjà utilisé — par exemple lu par-dessus
 * l'épaule, ou intercepté — pendant sa minute et demie de validité. La mémoire
 * est perdue à chaque déploiement : sans conséquence, un code de plus de
 * 90 secondes est de toute façon refusé.
 */
const lastUsedStep = new Map<string, number>();

/** Vrai si `code` est valide maintenant et n'a pas déjà servi. */
export function verifyTotp(secret: string, code: string): boolean {
  if (!/^\d{6}$/.test(code)) return false;

  let key: Buffer;
  try {
    key = base32Decode(secret);
  } catch {
    return false;
  }
  if (key.length < 10) return false;

  const now = Math.floor(Date.now() / 1000 / STEP_SECONDS);
  const floor = lastUsedStep.get(secret) ?? -1;
  const expected = Buffer.from(code);

  for (let step = now - DRIFT_STEPS; step <= now + DRIFT_STEPS; step++) {
    if (step <= floor) continue;
    if (timingSafeEqual(Buffer.from(hotp(key, step)), expected)) {
      lastUsedStep.set(secret, step);
      return true;
    }
  }
  return false;
}
