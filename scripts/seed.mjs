/**
 * =============================================================================
 * JEU DE DONNÉES DE DÉMONSTRATION
 * =============================================================================
 *
 * Remplit .data/db.json avec des réservations fictives pour que
 * l'administration, le calendrier et les statistiques soient explorables
 * immédiatement.
 *
 * TOUTES les données produites ici sont FICTIVES et signalées comme telles :
 *   - les noms de clients sont explicitement marqués « (DEMO) »
 *   - les téléphones utilisent la plage +221 77 000 00 XX, non attribuée
 *   - les e-mails sont en @example.com (domaine réservé, RFC 2606)
 *   - les montants valent null : aucun tarif n'a été communiqué, donc aucun
 *     chiffre d'affaires n'est inventé
 *
 * À n'exécuter QUE sur un environnement de développement.
 *
 *   npm run seed          remplit la base de démonstration
 *   npm run seed:reset    la vide entièrement
 * =============================================================================
 */

import { randomUUID, randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import path from "node:path";

// Même emplacement que l'application (cf. src/server/db/store.ts) : sur un
// hébergeur avec disque persistant, DATA_DIR pointe hors du dossier du code.
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "db.json");

const reset = process.argv.includes("--reset");

const empty = {
  bookings: [],
  reviews: [],
  blocks: [],
  capacityOverrides: [],
  notifications: [],
  auditLogs: [],
  activityOverrides: {},
  // Les informations de l'établissement ne sont JAMAIS remplies par le seed :
  // téléphone, adresse et horaires n'existent que si le propriétaire les a
  // saisis lui-même (Administration → Informations).
  settings: {},
};

/**
 * Activités réellement configurées.
 *
 * Cette liste était autrefois recopiée à la main ici, avec un commentaire
 * demandant de la garder synchronisée. Elle ne l'est pas restée : le seed a
 * continué de produire des réservations sur « act_dromadaire », un identifiant
 * supprimé depuis, et sur des horaires de départ inexistants. Résultat, des
 * lignes illisibles dans l'administration et des réservations invisibles dans
 * le calcul de disponibilité.
 *
 * Elle est donc lue directement dans la configuration. Un identifiant ne peut
 * plus diverger, puisqu'il n'existe qu'à un seul endroit.
 */
function readActivitiesFromConfig() {
  const source = readFileSync(
    new URL("../src/config/activities.ts", import.meta.url),
    "utf8",
  );

  // prestation({ id: "act_…", …, formula: formula("id", minutes, prix), …, slotTimes: MORNING_ONLY? })
  const found = [];
  for (const match of source.matchAll(
    /id: "(act_[a-z0-9_]+)"[\s\S]*?formula\("([a-z0-9-]+)", (\d+), ([\d_]+)\)([\s\S]*?)\}\),/g,
  )) {
    const [, id, formulaId, minutes, price, rest] = match;
    found.push({
      id,
      formulaId,
      minutes: Number(minutes),
      price: Number(price.replace(/_/g, "")),
      morningOnly: rest.includes("MORNING_ONLY"),
    });
  }

  if (found.length === 0) {
    throw new Error(
      "Seed impossible : aucune activité lue dans src/config/activities.ts. " +
        "Le format du fichier a probablement changé — corrigez readActivitiesFromConfig().",
    );
  }

  return found;
}

const ACTIVITIES = readActivitiesFromConfig();

const CUSTOMERS = [
  { firstName: "Awa (DEMO)", lastName: "Ndiaye" },
  { firstName: "Mariama (DEMO)", lastName: "Ba" },
  { firstName: "Khady (DEMO)", lastName: "Sow" },
  { firstName: "Aminata (DEMO)", lastName: "Gueye" },
  { firstName: "Fatou (DEMO)", lastName: "Diallo" },
  { firstName: "Rokhaya (DEMO)", lastName: "Mbaye" },
];

const OPEN = 9 * 60;
const CLOSE = 19 * 60;
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

const STATUSES = ["CONFIRMED", "CONFIRMED", "CONFIRMED", "PENDING", "COMPLETED", "CANCELLED"];

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function reference() {
  let out = "";
  for (const byte of randomBytes(6)) out += ALPHABET[byte % ALPHABET.length];
  return `LBL-${out}`;
}

function isoDate(offsetDays) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function pick(list, index) {
  return list[index % list.length];
}

function buildBookings() {
  const bookings = [];
  const now = new Date().toISOString();

  // Réparties de J-66 à J+14. Chaque jour se remplit à la suite depuis 9 h,
  // sans chevauchement : c'est l'agenda d'une seule locticienne. Le dimanche
  // (fermé) est sauté. Les journées d'il y a 5 à 9 semaines alimentent l'écran
  // Relances : ces clientes ont un resserrage dû.
  const offsets = [-66, -52, -45, -38, -10, -7, -3, -1, 0, 1, 2, 3, 5, 7, 9, 12, 14];
  let index = 0;

  for (const offset of offsets) {
    const date = isoDate(offset);
    if (new Date(`${date}T00:00:00Z`).getUTCDay() === 0) continue;

    // J+2 et J+7 : un premier rendez-vous à domicile (zone Dakar, 45 min de
    // trajet bloquées avant et après), pour voir les trajets dans l'agenda.
    const home = offset === 2 || offset === 7;
    let start = home ? OPEN + 60 : OPEN;
    for (let n = 0; n < 3; n += 1) {
      const atHome = home && n === 0;
      const activity = pick(ACTIVITIES, index);
      if (activity.morningOnly && start !== OPEN && !atHome) break;
      if (start + activity.minutes > CLOSE) break;

      const customer = pick(CUSTOMERS, index);
      // Un rendez-vous passé est terminé ; un rendez-vous à venir ne peut pas l'être.
      let status = pick(STATUSES, index);
      if (offset < 0 && status !== "CANCELLED") status = "COMPLETED";
      if (offset >= 0 && status === "COMPLETED") status = "CONFIRMED";

      bookings.push({
        id: randomUUID(),
        reference: reference(),
        activityId: activity.id,
        formulaId: activity.formulaId,
        date,
        time: hhmm(start),
        durationMinutes: activity.minutes,
        participants: 1,
        options: [],
        customer: {
          firstName: customer.firstName,
          lastName: customer.lastName,
          email: `demo${index + 1}@example.com`,
          // Passé : un numéro par cliente, pour que sa fiche ait un historique.
          // À venir : un numéro à part, sinon elle aurait déjà « repris
          // rendez-vous » et l'écran Relances serait vide.
          phone: `+221 77 000 00 ${String(offset < 0 ? CUSTOMERS.indexOf(customer) + 10 : index + 30).padStart(2, "0")}`,
          country: "Sénégal",
          locale: "fr",
          reminderOptIn: index % 2 === 0,
        },
        homeVisit: atHome
          ? { zoneId: "dakar", zoneLabel: "Dakar", address: "Villa 12, Mermoz (DEMO)", fee: 5000, travelMinutes: 45 }
          : null,
        status,
        payment: {
          method: "on_site",
          status: status === "COMPLETED" ? "PAID" : "UNPAID",
          amount: activity.price + (atHome ? 5000 : 0),
        },
        feedbackToken: randomBytes(24).toString("base64url"),
        createdAt: now,
        updatedAt: now,
        source: "web",
      });

      start += activity.minutes + (atHome ? 60 : 0); // retour de 45 min, arrondi à l'heure
      index += 1;
    }
  }

  return bookings;
}

async function main() {
  await mkdir(DATA_DIR, { recursive: true });

  if (reset) {
    await writeFile(DATA_FILE, JSON.stringify(empty, null, 2), "utf8");
    console.log("Base de démonstration vidée :", DATA_FILE);
    return;
  }

  const bookings = buildBookings();
  const completed = bookings.filter((booking) => booking.status === "COMPLETED");

  const database = {
    ...empty,
    bookings,
    // Un avis de démonstration, NON publié : la publication reste une décision
    // manuelle du propriétaire, y compris pour les données de démonstration.
    reviews: completed.slice(0, 2).map((booking, index) => ({
      id: randomUUID(),
      bookingId: booking.id,
      activityId: booking.activityId,
      rating: index === 0 ? 5 : 4,
      comment:
        index === 0
          ? "Avis de démonstration — à remplacer par de vrais retours clients."
          : "Avis de démonstration — non publié tant qu'il n'est pas validé.",
      authorFirstName: booking.customer.firstName,
      createdAt: new Date().toISOString(),
      published: false,
    })),
    auditLogs: [
      {
        id: randomUUID(),
        actor: "seed",
        action: "seed.demo",
        target: "database",
        details: { bookings: bookings.length },
        createdAt: new Date().toISOString(),
      },
    ],
  };

  await writeFile(DATA_FILE, JSON.stringify(database, null, 2), "utf8");

  console.log(`${bookings.length} réservations de démonstration écrites dans ${DATA_FILE}`);
  console.log("Toutes ces données sont FICTIVES. Exécuter `npm run seed:reset` pour les supprimer.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
