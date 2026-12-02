// npm test — Node exécute contact-links.ts directement.
import { test } from "node:test";
import assert from "node:assert/strict";
import { whatsappLink } from "./contact-links.ts";

test("lien WhatsApp : un numéro sénégalais saisi sans indicatif reçoit le 221", () => {
  assert.equal(whatsappLink("77 123 45 67"), "https://wa.me/221771234567");
  assert.equal(whatsappLink("+221 77 123 45 67"), "https://wa.me/221771234567");
  assert.equal(whatsappLink("+33 6 12 34 56 78"), "https://wa.me/33612345678");
  assert.equal(whatsappLink("12"), null);
});
