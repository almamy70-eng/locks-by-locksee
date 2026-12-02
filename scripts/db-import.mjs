/**
 * Copie .data/db.json (local) dans la base PostgreSQL de DATABASE_URL.
 *
 *   npm run db:import            → refuse si la base contient déjà des données
 *   npm run db:import -- --force → remplace le contenu de la base
 *
 * Usage typique : montrer la démonstration (npm run seed) sur un déploiement
 * Vercel de test. Ne jamais lancer --force sur la base de production réelle.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL manquante : indiquez la base PostgreSQL cible.");
  process.exit(1);
}

const file = path.join(process.cwd(), ".data", "db.json");
const data = JSON.parse(await readFile(file, "utf8"));
const prisma = new PrismaClient();

try {
  const existing = await prisma.store.findUnique({ where: { id: 1 } });
  const count = existing?.data?.bookings?.length ?? 0;
  if (existing && !process.argv.includes("--force")) {
    console.error(`La base contient déjà des données (${count} rendez-vous). Relancez avec --force pour les remplacer.`);
    process.exit(1);
  }
  await prisma.store.upsert({
    where: { id: 1 },
    create: { id: 1, version: 1, data },
    update: { data, version: { increment: 1 } },
  });
  console.log(`${data.bookings?.length ?? 0} rendez-vous copiés de ${file} vers PostgreSQL.`);
} finally {
  await prisma.$disconnect();
}
