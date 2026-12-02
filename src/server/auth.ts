import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { Role } from "@/types";

/**
 * =============================================================================
 * AUTHENTIFICATION ADMIN (RBAC)
 * =============================================================================
 *
 * Périmètre volontairement minimal et proportionné au client : un propriétaire,
 * éventuellement un ou deux membres d'équipe. Pas de base d'utilisateurs, pas
 * de fournisseur d'identité externe à maintenir.
 *
 * Session : cookie httpOnly, SameSite=Lax, signé HMAC-SHA256 et daté.
 * Le secret n'existe que côté serveur. Le rôle est porté par la session et
 * vérifié à chaque appel sensible via `requireRole`.
 *
 * Évolution prévue : remplacer `verifyPassword` par une table `User` (Prisma)
 * avec mots de passe hachés en argon2. Le reste du module reste identique.
 * =============================================================================
 */

const COOKIE_NAME = "lrdl_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 h

export interface Session {
  sub: string;
  role: Role;
  exp: number;
}

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) {
    throw new Error(
      "AUTH_SECRET manquant ou trop court (32 caractères minimum). Voir .env.example.",
    );
  }
  return value;
}

/**
 * Clé de signature des sessions.
 *
 * Elle combine AUTH_SECRET et une empreinte des deux mots de passe. Effet
 * voulu : changer un mot de passe dans Render déconnecte immédiatement toutes
 * les sessions ouvertes, y compris celle d'un appareil perdu ou d'un ancien
 * employé. Sans cela, un cookie volé restait valable jusqu'à 12 h après le
 * changement, et rien ne permettait de le révoquer.
 */
function signingKey(): string {
  const fingerprint = createHash("sha256")
    .update(process.env.ADMIN_PASSWORD ?? "")
    .update("\0")
    .update(process.env.STAFF_PASSWORD ?? "")
    .update("\0")
    // Même effet pour la double authentification : régénérer un secret
    // (téléphone perdu) coupe aussi les sessions ouvertes.
    .update(process.env.ADMIN_TOTP_SECRET ?? "")
    .update("\0")
    .update(process.env.STAFF_TOTP_SECRET ?? "")
    .digest("base64url");
  return `${secret()}.${fingerprint}`;
}

function sign(payload: string): string {
  return createHmac("sha256", signingKey()).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function encode(session: Session): string {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function decode(token: string): Session | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  if (!safeEqual(signature, sign(payload))) return null;
  try {
    const session = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as Session;
    if (session.exp < Math.floor(Date.now() / 1000)) return null;
    // Rôle hors liste : refus plutôt qu'un rang `undefined` dans requireRole.
    if (session.role !== "OWNER" && session.role !== "STAFF") return null;
    // Un compte équipe supprimé (STAFF_PASSWORD vidé) perd ses sessions.
    if (session.role === "STAFF" && !process.env.STAFF_PASSWORD) return null;
    return session;
  } catch {
    return null;
  }
}

/** Vérifie le mot de passe propriétaire à temps constant. */
export function verifyPassword(candidate: string): Role | null {
  const owner = process.env.ADMIN_PASSWORD;
  if (owner && candidate.length === owner.length && safeEqual(candidate, owner)) {
    return "OWNER";
  }
  const staff = process.env.STAFF_PASSWORD;
  if (staff && candidate.length === staff.length && safeEqual(candidate, staff)) {
    return "STAFF";
  }
  return null;
}

/* ------------------------------------------------- double authentification */

const MFA_COOKIE_NAME = "lrdl_mfa";
const MFA_TTL_SECONDS = 5 * 60;

/** Secret TOTP du rôle, ou null si la double authentification n'est pas activée. */
export function totpSecretFor(role: Role): string | null {
  const value =
    role === "OWNER" ? process.env.ADMIN_TOTP_SECRET : process.env.STAFF_TOTP_SECRET;
  return value?.trim() ? value.trim() : null;
}

/**
 * Étape intermédiaire : mot de passe correct, code pas encore saisi.
 *
 * Un cookie à part, signé avec un préfixe distinct, valable 5 minutes. Il ne
 * peut jamais servir de session : `decode` refuse sa signature. Sans lui, le
 * second écran devrait redemander le mot de passe, ou le garder en mémoire
 * côté navigateur.
 */
export async function startMfa(role: Role): Promise<void> {
  const payload = Buffer.from(
    JSON.stringify({ role, exp: Math.floor(Date.now() / 1000) + MFA_TTL_SECONDS }),
  ).toString("base64url");
  const store = await cookies();
  store.set(MFA_COOKIE_NAME, `${payload}.${sign(`mfa:${payload}`)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: MFA_TTL_SECONDS,
  });
}

/** Rôle en attente de son code, ou null (absent, expiré ou falsifié). */
export async function pendingMfaRole(): Promise<Role | null> {
  const store = await cookies();
  const token = store.get(MFA_COOKIE_NAME)?.value;
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  if (!safeEqual(signature, sign(`mfa:${payload}`))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      role: Role;
      exp: number;
    };
    if (data.exp < Math.floor(Date.now() / 1000)) return null;
    if (data.role !== "OWNER" && data.role !== "STAFF") return null;
    return data.role;
  } catch {
    return null;
  }
}

export async function clearMfa(): Promise<void> {
  const store = await cookies();
  store.set(MFA_COOKIE_NAME, "", { path: "/admin", maxAge: 0 });
}

export async function createSession(role: Role, sub = "owner"): Promise<void> {
  const session: Session = {
    sub,
    role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const store = await cookies();
  store.set(COOKIE_NAME, encode(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return decode(token);
}

const roleRank: Record<Role, number> = { STAFF: 1, OWNER: 2 };

/**
 * Contrôle d'accès. Retourne la session ou null : l'appelant décide de
 * rediriger (page) ou de répondre 401/403 (route API).
 */
export async function requireRole(minimum: Role): Promise<Session | null> {
  const session = await getSession();
  if (!session) return null;
  return roleRank[session.role] >= roleRank[minimum] ? session : null;
}

/** Vrai si l'administration est utilisable (secrets présents). */
export function isAuthConfigured(): boolean {
  return Boolean(
    process.env.AUTH_SECRET &&
      process.env.AUTH_SECRET.length >= 32 &&
      process.env.ADMIN_PASSWORD,
  );
}
