// npm test — Node exécute clients.ts directement (suppression native des types).
import { test } from "node:test";
import assert from "node:assert/strict";
import { clientKey, groupClients } from "./clients.ts";

const rdv = (date, status, phone, o = {}) => ({
  ...o,
  date,
  time: "10:00",
  status,
  customer: { firstName: "Awa", lastName: "Diop", phone, email: null, ...o.customer },
  payment: { amount: 15000 },
});

test("un même numéro, écrit de deux façons, donne une seule fiche", () => {
  assert.equal(clientKey("+221 77 123 45 67"), clientKey("771234567"));
  const fiches = groupClients(
    [rdv("2026-10-01", "COMPLETED", "77 123 45 67"), rdv("2026-11-01", "COMPLETED", "+221771234567"), rdv("2026-11-02", "COMPLETED", "78 000 00 00")],
    "2026-12-01",
  );
  assert.equal(fiches.length, 2);
});

test("visites, dépenses, dernière visite, prochain rendez-vous", () => {
  const p = "77 123 45 67";
  const [f] = groupClients(
    [
      rdv("2026-09-01", "COMPLETED", p),
      rdv("2026-11-01", "COMPLETED", p, { customer: { firstName: "Awa", lastName: "Diop Ndiaye", email: "awa@exemple.sn" } }),
      rdv("2026-11-15", "CANCELLED", p),
      rdv("2026-12-20", "CONFIRMED", p),
      rdv("2026-12-10", "PENDING", p, { homeVisit: { address: "Villa 3, Mermoz" } }),
    ],
    "2026-12-01",
  );
  assert.equal(f.visits, 2);
  assert.equal(f.spent, 30000, "les annulés et à venir ne comptent pas");
  assert.equal(f.lastVisit, "2026-11-01");
  assert.equal(f.next.date, "2026-12-10", "le plus proche");
  assert.equal(f.cancelled, 1);
  assert.equal(f.email, "awa@exemple.sn");
  assert.equal(f.homeAddress, "Villa 3, Mermoz");
  assert.equal(f.bookings[0].date, "2026-12-20", "historique du plus récent au plus ancien");
});
