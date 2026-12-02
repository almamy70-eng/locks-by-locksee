// npm test — Node exécute deposit.ts directement.
import { test } from "node:test";
import assert from "node:assert/strict";
import { amountDueOnline, computeDeposit, remainingAtSalon } from "./deposit.ts";

test("acompte : 30 % arrondi aux 500 FCFA supérieurs, plancher 3 000, plafond le total", () => {
  assert.equal(computeDeposit(75_000), 22_500);
  assert.equal(computeDeposit(35_000), 10_500);
  assert.equal(computeDeposit(12_000), 4_000); // 3 600 -> 4 000
  assert.equal(computeDeposit(10_000), 3_000); // plancher
  assert.equal(computeDeposit(2_000), 2_000); // jamais plus que le total
  assert.equal(computeDeposit(0), 0);
});

test("montant en ligne et reste au salon", () => {
  assert.equal(amountDueOnline({ amount: 75_000, deposit: 22_500 }), 22_500);
  assert.equal(amountDueOnline({ amount: 75_000 }), 75_000); // anciennes réservations
  assert.equal(remainingAtSalon({ amount: 75_000, deposit: 22_500 }), 52_500);
  assert.equal(remainingAtSalon({ amount: 15_000, deposit: null }), 15_000);
  assert.equal(remainingAtSalon({ amount: null, deposit: 3_000 }), null);
});
