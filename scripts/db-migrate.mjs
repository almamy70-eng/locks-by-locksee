/**
 * `prisma migrate deploy`, avec une seconde tentative.
 *
 * Une base Neon gratuite s'endort après quelques minutes d'inactivité et met
 * quelques secondes à se réveiller : la première connexion peut échouer en
 * P1001 (délai de 5 s de Prisma). On réessaie une fois après 10 s ; un second
 * échec est une vraie panne et arrête le build.
 */
import { execSync } from "node:child_process";

const run = () => execSync("npx prisma migrate deploy", { stdio: "inherit" });

try {
  run();
} catch {
  console.log("Base injoignable (probablement en veille) : nouvelle tentative dans 10 s…");
  await new Promise((resolve) => setTimeout(resolve, 10_000));
  run();
}
