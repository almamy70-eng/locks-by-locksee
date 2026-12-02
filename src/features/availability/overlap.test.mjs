// npm test — Node exécute overlap.ts directement (suppression native des types).
import { test } from "node:test";
import assert from "node:assert/strict";
import { overlappingSeats, overlapsBlock } from "./overlap.ts";

const D = "2026-12-02";
const rdv = (time, durationMinutes, o = {}) => ({
  date: D,
  time,
  durationMinutes,
  participants: 1,
  status: "CONFIRMED",
  ...o,
});

test("un rendez-vous occupe toute sa durée, quelle que soit la prestation", () => {
  const agenda = [rdv("10:00", 120)]; // 10:00 – 12:00
  assert.equal(overlappingSeats(agenda, D, "09:00", 60), 0, "finit pile à 10:00");
  assert.equal(overlappingSeats(agenda, D, "09:30", 60), 1, "déborde sur 10:00");
  assert.equal(overlappingSeats(agenda, D, "11:30", 30), 1, "dedans");
  assert.equal(overlappingSeats(agenda, D, "12:00", 180), 0, "commence pile à la fin");
  assert.equal(overlappingSeats(agenda, D, "09:00", 600), 1, "une journée entière bute dessus");
});

test("annulations, autres jours et anciennes réservations sans durée", () => {
  assert.equal(overlappingSeats([rdv("10:00", 120, { status: "CANCELLED" })], D, "10:00", 30), 0);
  assert.equal(overlappingSeats([rdv("10:00", 120, { date: "2026-12-03" })], D, "10:00", 30), 0);
  const ancienne = rdv("10:00", undefined); // une heure par défaut
  assert.equal(overlappingSeats([ancienne], D, "10:30", 30), 1);
  assert.equal(overlappingSeats([ancienne], D, "11:00", 30), 0);
});

test("blocages : journée entière, ou créneau précis de 30 minutes", () => {
  assert.equal(overlapsBlock([{ date: D, time: null }], D, "15:00", 30), true);
  const pause = [{ date: D, time: "13:00" }]; // 13:00 – 13:30
  assert.equal(overlapsBlock(pause, D, "10:00", 180), false);
  assert.equal(overlapsBlock(pause, D, "11:00", 180), true, "un resserrage de 11 h passerait sur la pause");
  assert.equal(overlapsBlock(pause, D, "13:30", 60), false);
  assert.equal(overlapsBlock(pause, "2026-12-03", "13:00", 30), false);
});

test("domicile : le trajet aller et retour est bloqué autour du rendez-vous", () => {
  const domicile = rdv("11:00", 60, { homeVisit: { travelMinutes: 45 } }); // 10:15 – 12:45
  assert.equal(overlappingSeats([domicile], D, "09:00", 60), 0, "finit à 10:00");
  assert.equal(overlappingSeats([domicile], D, "09:30", 60), 1, "déborde sur le départ de 10:15");
  assert.equal(overlappingSeats([domicile], D, "12:30", 60), 1, "Locksee n'est pas rentrée");
  assert.equal(overlappingSeats([domicile], D, "13:00", 60), 0);
  // Une nouvelle demande à domicile bloque aussi son propre trajet.
  assert.equal(overlappingSeats([rdv("10:00", 60)], D, "11:30", 60, 30), 0, "part à 11:00 pile");
  assert.equal(overlappingSeats([rdv("10:00", 60)], D, "11:30", 60, 45), 1);
  assert.equal(overlapsBlock([{ date: D, time: "12:30" }], D, "11:00", 60, 60), true, "retour à 13:00, pause à 12:30");
  assert.equal(overlapsBlock([{ date: D, time: "13:00" }], D, "11:00", 60, 60), false, "rentrée pile pour la pause");
});
