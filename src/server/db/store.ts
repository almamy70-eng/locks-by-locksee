import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";
import type { SiteSettings } from "@/types/settings";
import type { ActivityFormula, PackOverride } from "@/types";
import type {
  AuditLogEntry,
  Booking,
  CapacityOverride,
  NotificationRecord,
  Review,
  SlotBlock,
} from "@/types";

/**
 * =============================================================================
 * PERSISTANCE — fichier en local, PostgreSQL en production
 * =============================================================================
 *
 * Le produit est conçu pour PostgreSQL (voir prisma/schema.prisma), mais la
 * couche applicative ne parle jamais directement à la base : elle passe par les
 * repositories de src/server/repositories. Cet adaptateur écrit un simple JSON
 * dans .data/ afin que la plateforme soit fonctionnelle immédiatement, sans
 * installation de base de données.
 *
 * Avec DATABASE_URL (Vercel + Neon), le même document est rangé dans
 * PostgreSQL : voir ./postgres.ts. Sur Vercel, le disque est effacé à chaque
 * déploiement : le fichier n'y est jamais utilisé.
 */

/** PostgreSQL si DATABASE_URL est renseignée, sinon le fichier .data/db.json. */
const usePostgres = Boolean(process.env.DATABASE_URL);

export interface DatabaseShape {
  bookings: Booking[];
  reviews: Review[];
  blocks: SlotBlock[];
  capacityOverrides: CapacityOverride[];
  notifications: NotificationRecord[];
  auditLogs: AuditLogEntry[];
  /** Modifications d'activités faites depuis l'admin, superposées à la config. */
  activityOverrides: Record<string, ActivityOverride>;
  /** Coordonnées, adresse, horaires, fiche Google — saisis par le propriétaire. */
  settings: Partial<SiteSettings>;
  /** Modifications de packs faites depuis l'admin, superposées à la config. */
  packOverrides: Record<string, PackOverride>;
}

export interface ActivityOverride {
  /**
   * Formules vendues (durée + prix). C'est la source de vérité tarifaire :
   * le prix « à partir de » en est dérivé, il ne se saisit pas séparément.
   */
  formulas?: ActivityFormula[];
  capacityPerSlot?: number;
  minParticipants?: number;
  maxParticipantsPerBooking?: number;
  priceNote?: string;
  slotTimes?: string[];
  openWeekdays?: number[];
  status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  updatedAt?: string;
}

const emptyDatabase = (): DatabaseShape => ({
  bookings: [],
  reviews: [],
  blocks: [],
  capacityOverrides: [],
  notifications: [],
  auditLogs: [],
  activityOverrides: {},
  settings: {},
  packOverrides: {},
});

/**
 * Emplacement du fichier de données.
 *
 * DATA_DIR permet de le placer hors du dossier de l'application. C'est
 * indispensable sur un hébergeur : le code est remplacé à chaque déploiement,
 * les données ne doivent pas l'être. Sur Render, le disque persistant est monté
 * sur /var/data (cf. render.yaml).
 *
 * Sans cette variable, on garde .data/ à la racine du projet (développement).
 */
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "db.json");

let cache: DatabaseShape | null = null;
/** Date de modification du fichier au moment où le cache a été rempli. */
let cacheMtimeMs = -1;
/** File d'attente sérialisant les écritures pour éviter toute corruption. */
let writeQueue: Promise<unknown> = Promise.resolve();

/**
 * Lecture du fichier.
 *
 * Distinction essentielle entre deux échecs très différents :
 *
 *   - fichier absent  -> première exécution, base légitimement vide ;
 *   - JSON illisible  -> lecture tombée pendant un remplacement de fichier,
 *                        ou fichier corrompu.
 *
 * Le second cas ne doit JAMAIS être confondu avec le premier : renvoyer une
 * base vide ferait croire au propriétaire que ses réservations ont disparu.
 * On réessaie donc brièvement, puis on laisse l'erreur remonter à la frontière
 * d'erreur, qui affiche un message explicite.
 */
async function readFromDisk(attempt = 0): Promise<DatabaseShape> {
  let raw: string;

  try {
    raw = await fs.readFile(DATA_FILE, "utf8");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return emptyDatabase();
    // Fichier momentanément verrouillé (remplacement en cours sous Windows).
    if (attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
      return readFromDisk(attempt + 1);
    }
    throw error;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<DatabaseShape>;
    return { ...emptyDatabase(), ...parsed };
  } catch (error) {
    if (attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
      return readFromDisk(attempt + 1);
    }
    throw new Error(
      `Base de données illisible (${DATA_FILE}). Le fichier est probablement corrompu : restaurez la dernière sauvegarde.`,
      { cause: error },
    );
  }
}

async function writeToDisk(db: DatabaseShape): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  // Renommage atomique : jamais de fichier à moitié écrit, même en cas de coupure.
  await fs.rename(tmp, DATA_FILE);
  const stat = await fs.stat(DATA_FILE);
  cacheMtimeMs = stat.mtimeMs;
}

/**
 * Lecture.
 *
 * Le cache mémoire est invalidé par la date de modification du fichier. C'est
 * indispensable : Next exécute les routes API et le rendu des pages dans des
 * processus distincts, chacun avec son propre cache de module. Sans cette
 * vérification, une réservation écrite par /api/bookings resterait invisible
 * pour la page de confirmation qui la suit immédiatement.
 */
export async function readDatabase(): Promise<DatabaseShape> {
  if (usePostgres) return (await import("./postgres")).pgRead(emptyDatabase);

  let mtimeMs = -1;
  try {
    mtimeMs = (await fs.stat(DATA_FILE)).mtimeMs;
  } catch {
    // Fichier absent : première exécution, base vide.
  }

  if (!cache || mtimeMs !== cacheMtimeMs) {
    cache = await readFromDisk();
    cacheMtimeMs = mtimeMs;
  }

  return cache;
}

/**
 * Mutation atomique : les écritures concurrentes sont sérialisées, ce qui
 * garantit qu'une vérification de capacité et l'insertion de la réservation
 * correspondante ne peuvent pas s'entrelacer.
 */
export async function mutateDatabase<T>(
  mutator: (db: DatabaseShape) => T | Promise<T>,
): Promise<T> {
  if (usePostgres) return (await import("./postgres")).pgMutate(emptyDatabase, mutator);

  const run = writeQueue.then(async () => {
    const db = await readDatabase();
    const result = await mutator(db);
    cache = db;
    await writeToDisk(db);
    return result;
  });
  writeQueue = run.catch(() => undefined);
  return run;
}

/** Réinitialise le cache — utilisé par les scripts de seed et les tests. */
export function resetCache(): void {
  cache = null;
  cacheMtimeMs = -1;
}
