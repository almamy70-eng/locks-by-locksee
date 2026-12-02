import "server-only";

import { PrismaClient } from "@prisma/client";
import type { DatabaseShape } from "./store";

/**
 * =============================================================================
 * PERSISTANCE — PostgreSQL (production, Vercel + Neon)
 * =============================================================================
 *
 * Même modèle que l'adaptateur fichier : le document entier (DatabaseShape),
 * rangé dans UNE ligne de la table "Store" (colonne JSONB). Les repositories et
 * toute leur logique, testée, restent identiques.
 *
 * Concurrence : chaque mutation verrouille la ligne (SELECT … FOR UPDATE) dans
 * une transaction. Deux requêtes simultanées, même sur deux instances Vercel,
 * sont donc sérialisées : le contrôle d'agenda et l'insertion d'une
 * réservation ne peuvent pas s'entrelacer.
 *
 * shortcut: tout le document est relu et réécrit à chaque mutation. Très bien
 * pour un salon (quelques milliers de rendez-vous = quelques Mo). Passer aux
 * tables de docs/schema-relationnel.prisma si le document dépasse ~10 Mo ou si les
 * écritures se comptent par dizaines à la minute.
 * =============================================================================
 */

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const prisma = (globalForPrisma.prisma ??= new PrismaClient());

/** Dernière version lue : évite de retransférer le document s'il n'a pas changé. */
let cache: { version: number; data: DatabaseShape } | null = null;

export async function pgRead(empty: () => DatabaseShape): Promise<DatabaseShape> {
  const head = await prisma.store.findUnique({ where: { id: 1 }, select: { version: true } });
  if (!head) return empty();
  if (cache?.version === head.version) return cache.data;

  const row = await prisma.store.findUnique({ where: { id: 1 } });
  if (!row) return empty();
  cache = { version: row.version, data: { ...empty(), ...(row.data as Partial<DatabaseShape>) } };
  return cache.data;
}

export async function pgMutate<T>(
  empty: () => DatabaseShape,
  mutator: (db: DatabaseShape) => T | Promise<T>,
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      // Première écriture : la ligne n'existe pas encore.
      await tx.$executeRaw`INSERT INTO "Store" ("id", "version", "data", "updatedAt")
        VALUES (1, 0, '{}'::jsonb, now()) ON CONFLICT ("id") DO NOTHING`;
      const [row] = await tx.$queryRaw<{ version: number; data: Partial<DatabaseShape> }[]>`
        SELECT "version", "data" FROM "Store" WHERE "id" = 1 FOR UPDATE`;

      const db = { ...empty(), ...row.data };
      const result = await mutator(db);

      await tx.$executeRaw`UPDATE "Store"
        SET "data" = ${JSON.stringify(db)}::jsonb, "version" = "version" + 1, "updatedAt" = now()
        WHERE "id" = 1`;
      cache = { version: row.version + 1, data: db };
      return result;
    },
    // Neon peut mettre une seconde à réveiller une base en veille.
    { maxWait: 10_000, timeout: 20_000 },
  );
}
