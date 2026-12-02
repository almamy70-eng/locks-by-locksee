/**
 * Génère docs/CONDITIONS-A-VALIDER.md depuis src/config/terms.ts.
 *
 * Le document est dérivé, jamais saisi à la main : si une décision est ajoutée
 * ou retirée dans le modèle, il suffit de relancer `npm run terms:doc` pour que
 * la liste remise au client redevienne exacte.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.argv[2] ?? process.cwd();
const source = readFileSync(path.join(root, "src/config/terms.ts"), "utf8");

/*
 * terms.ts n'importe que des types, donc on peut l'évaluer après avoir retiré
 * la ligne d'import et les annotations. Plutôt que d'ajouter une dépendance de
 * compilation, on extrait les données avec un parseur minimal : le fichier est
 * du JSON-compatible à l'exception des commentaires et des clés non citées.
 */
const start = source.indexOf("export const termsSections");
if (start === -1) throw new Error("termsSections introuvable");
/* `TermsSection[]` contient un « [ » : viser l'affectation, pas le type. */
const assign = source.indexOf("= [", start);
if (assign === -1) throw new Error("affectation de termsSections introuvable");
const open = assign + 2;
let depth = 0;
let end = -1;
for (let i = open; i < source.length; i += 1) {
  if (source[i] === "[") depth += 1;
  else if (source[i] === "]") {
    depth -= 1;
    if (depth === 0) {
      end = i + 1;
      break;
    }
  }
}
if (end === -1) throw new Error("tableau termsSections introuvable");

const literal = source.slice(open, end);
const sections = new Function(`"use strict"; return (${literal});`)();

const lines = [];
const push = (s = "") => lines.push(s);

const total = sections.reduce((n, s) => n + s.decisions.length, 0);
const written = sections.filter((s) => s.body !== null).length;
const complete = sections.filter(
  (s) => s.body !== null && s.decisions.length === 0,
).length;

push("# Conditions de réservation — décisions à arrêter");
push();
push(
  "> **Document généré.** Il est produit depuis `src/config/terms.ts` par",
);
push(
  "> `npm run terms:doc`. Ne pas le modifier à la main : modifier le modèle,",
);
push("> puis relancer la commande.");
push();
push(
  `À ce jour : **${sections.length} sections**, dont ${written} rédigées et ` +
    `**${complete} complètes**. Il reste **${total} décisions** à arrêter.`,
);
push();
push("---");
push();
push("## Comment lire ce document");
push();
push(
  "Les clauses qui **décrivent le fonctionnement du site** ont été rédigées :",
);
push(
  "ce que le tunnel demande, comment le montant est calculé, ce qui est envoyé",
);
push(
  "après une sortie, ce qui est conservé. Elles sont vérifiables dans le code",
);
push("et n'engagent aucune politique commerciale.");
push();
push(
  "Les clauses qui **engagent l'entreprise** sont vides. Un délai",
);
push(
  "d'annulation, un âge minimum ou une limite de responsabilité ne se devinent",
);
push(
  "pas : inventés, ils seraient opposables à l'exploitant sans qu'il les ait",
);
push("choisis. Chacune est donc posée ici sous forme de questions.");
push();
push(
  "Tant qu'une seule section reste incomplète, la page `/conditions` est",
);
push(
  "désindexée, affiche un avertissement et renvoie vers le contact. Cela se",
);
push("relève tout seul : voir « Après validation » en fin de document.");
push();
push("---");
push();

for (const [index, section] of sections.entries()) {
  const state =
    section.body !== null && section.decisions.length === 0
      ? "complète"
      : section.body !== null
        ? "rédigée, décisions ouvertes"
        : "à rédiger";

  push(`## ${index + 1}. ${section.heading.fr}`);
  push();
  push(`*État : ${state}.*`);
  push();

  if (section.body) {
    push("**Texte en ligne aujourd'hui :**");
    push();
    for (const paragraph of section.body.fr) {
      push(`> ${paragraph}`);
      push(">");
    }
    lines.pop();
    push();
  }

  if (section.decisions.length > 0) {
    push("**À décider :**");
    push();
    for (const decision of section.decisions) {
      push(`- [ ] ${decision}`);
    }
    push();
  }

  push("---");
  push();
}

push("## Après validation");
push();
push("Pour chaque section arrêtée, dans `src/config/terms.ts` :");
push();
push("1. écrire les paragraphes dans `body`, en français **et** en anglais ;");
push("2. vider le tableau `decisions` ;");
push('3. passer `status` à `"REAL"`.');
push();
push(
  "Quand la dernière section est complète, renseigner `termsRevision` avec la",
);
push("date de validation. Alors, **sans autre intervention** :");
push();
push("- la page `/conditions` cesse d'être `noindex` ;");
push("- elle apparaît dans le plan du site ;");
push("- l'avertissement et les mentions « section non rédigée » disparaissent.");
push();
push(
  "Relancer `npm run terms:doc` pour que ce document reflète le nouvel état.",
);
push();
push("## Deux points à traiter avec le reste du site");
push();
push(
  "La FAQ publie déjà deux engagements que ces conditions doivent confirmer ou",
);
push("corriger — ils sont en ligne, eux :");
push();
push(
  "- report ou annulation **sans frais** si la sortie ne peut se faire en",
);
push("  sécurité (section Météo) ;");
push(
  "- modification ou annulation « selon les conditions en vigueur » — qui",
);
push("  n'existent pas encore (section Modification et annulation).");
push();
push(
  "Par ailleurs, le tunnel de réservation **ne fait accepter aucune condition**",
);
push(
  "au client : il n'y a ni case à cocher, ni lien vers `/conditions` à l'étape",
);
push(
  "de confirmation. Des conditions que personne n'accepte sont difficilement",
);
push(
  "opposables. À brancher une fois le texte arrêté — c'est un changement de",
);
push("code, pas une décision commerciale.");
push();

writeFileSync(
  path.join(root, "docs/CONDITIONS-A-VALIDER.md"),
  lines.join("\n"),
  "utf8",
);
console.log(
  `docs/CONDITIONS-A-VALIDER.md écrit — ${sections.length} sections, ${total} décisions.`,
);
