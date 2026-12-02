// npm test — Node exécute select.ts directement (suppression native des types).
import { test } from "node:test";
import assert from "node:assert/strict";
import { dueDayBefore, dueRetwist, retwistDue } from "./select.ts";

const booking = (o) => ({
  id: o.id ?? "b",
  activityId: o.activityId ?? "act_resserrage",
  date: o.date,
  time: "10:00",
  status: o.status ?? "CONFIRMED",
  customer: {
    firstName: "Awa",
    lastName: "Ndiaye",
    email: "email" in o ? o.email : "awa@exemple.sn",
    phone: o.phone ?? "+221 77 123 45 67",
    country: "SN",
    locale: "fr",
    reminderOptIn: o.optIn ?? true,
  },
  reminderSentAt: o.reminderSentAt ?? null,
  retwistReminderAt: o.retwistReminderAt ?? null,
});
const ids = (list) => list.map((b) => b.id);

test("rappel de la veille : demain, confirmé, avec e-mail, une seule fois, pas avant 9 h", () => {
  const list = [
    booking({ id: "ok", date: "2026-12-02" }),
    booking({ id: "en-attente", date: "2026-12-02", status: "PENDING" }),
    booking({ id: "deja-envoye", date: "2026-12-02", reminderSentAt: "2026-12-01T09:00:00Z" }),
    booking({ id: "sans-email", date: "2026-12-02", email: null }),
    booking({ id: "apres-demain", date: "2026-12-03" }),
  ];
  assert.deepEqual(ids(dueDayBefore(list, new Date("2026-12-01T10:00:00Z"))), ["ok"]);
  assert.deepEqual(dueDayBefore(list, new Date("2026-12-01T07:00:00Z")), []);
});

test("relance de resserrage : échéance passée, accord donné", () => {
  const days = new Map([["act_resserrage", 35]]);
  const now = new Date("2026-12-01T10:00:00Z");
  const done = { date: "2026-10-22", status: "COMPLETED" }; // il y a 40 jours

  assert.deepEqual(ids(dueRetwist([booking({ id: "a", ...done })], days, now)), ["a"]);

  // Seule la dernière prestation compte, même numéro saisi autrement.
  const revenue = [
    booking({ id: "ancienne", date: "2026-10-01", status: "COMPLETED" }),
    booking({ id: "recente", date: "2026-11-20", status: "COMPLETED", phone: "771234567" }),
  ];
  assert.deepEqual(dueRetwist(revenue, days, now), []);

  // Un rendez-vous déjà pris : pas de relance.
  assert.deepEqual(dueRetwist([booking({ id: "a", ...done }), booking({ id: "futur", date: "2026-12-05" })], days, now), []);

  // Sans accord, déjà relancée, trop ancienne, sans e-mail, prestation sans resserrage.
  for (const o of [{ optIn: false }, { retwistReminderAt: "x" }, { date: "2026-08-01" }, { email: null }, { activityId: "act_conseil" }]) {
    assert.deepEqual(dueRetwist([booking({ id: "x", ...done, ...o })], days, now), [], JSON.stringify(o));
  }
});

test("écran Relances : toutes les clientes dues, accord e-mail ou non, les plus en retard d'abord", () => {
  const days = new Map([["act_resserrage", 35]]);
  const now = new Date("2026-12-01T10:00:00Z");
  const list = [
    booking({ id: "sans-accord", date: "2026-10-22", status: "COMPLETED", optIn: false, phone: "770000001" }),
    booking({ id: "tres-en-retard", date: "2026-08-01", status: "COMPLETED", phone: "770000002" }),
    booking({ id: "pas-encore", date: "2026-11-20", status: "COMPLETED", phone: "770000003" }),
    booking({ id: "deja-un-rdv", date: "2026-10-01", status: "COMPLETED", phone: "770000004" }),
    booking({ id: "futur", date: "2026-12-10", phone: "770000004" }),
  ];
  const due = retwistDue(list, days, now);
  assert.deepEqual(ids(due.map((e) => e.booking)), ["tres-en-retard", "sans-accord"]);
  assert.equal(due[1].ageDays, 40);
});
