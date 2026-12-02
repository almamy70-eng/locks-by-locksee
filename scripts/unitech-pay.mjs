/**
 * Exploitation du compte Unitech Pay, depuis le terminal.
 *
 *   node scripts/unitech-pay.mjs balance
 *   node scripts/unitech-pay.mjs webhook [url]
 *
 * Pourquoi un script et pas une page d'administration : l'abonnement au
 * webhook se fait UNE fois, au déploiement, et c'est l'étape qu'on oublie.
 * Sans elle, les paiements aboutissent chez le fournisseur mais aucune
 * réservation ne passe jamais à « réglée ». Un script qui affiche l'URL
 * enregistrée rend cet oubli visible en dix secondes.
 *
 * Le solde est là pour le rapprochement : il dit ce qui est réellement
 * encaissé, indépendamment de ce que la base du site croit.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

/**
 * Lecture de .env.local sans dépendance.
 *
 * Next charge ce fichier lui-même, mais pas `node`. Ajouter `dotenv` pour deux
 * variables serait une dépendance de plus à auditer ; le format est trivial.
 * Les variables déjà présentes dans l'environnement ont la priorité : c'est ce
 * qui permet de viser la production depuis un poste de développement.
 */
function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    let raw;
    try {
      raw = readFileSync(path.join(root, file), "utf8");
    } catch {
      continue;
    }
    for (const line of raw.split(/\r?\n/)) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
      if (!match) continue;
      const [, key, rawValue] = match;
      if (process.env[key] !== undefined) continue;
      const value = rawValue.trim().replace(/^(['"])(.*)\1$/, "$2");
      process.env[key] = value;
    }
  }
}

loadEnv();

const BASE_URL = (
  process.env.UNITECH_PAY_BASE_URL ?? "https://api.unitech.sn/api.php"
).replace(/\/+$/, "");
const API_KEY = process.env.UNITECH_PAY_API_KEY?.trim();

if (!API_KEY) {
  console.error(
    "UNITECH_PAY_API_KEY est absente.\n" +
      "Renseignez-la dans .env.local (voir .env.example), puis relancez.",
  );
  process.exit(1);
}

async function call(action, method, body) {
  const response = await fetch(`${BASE_URL}?action=${encodeURIComponent(action)}`, {
    method,
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const text = await response.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error(
      `Réponse non JSON (HTTP ${response.status}) : ${text.slice(0, 200)}`,
    );
  }

  if (!response.ok || payload.success !== true) {
    throw new Error(
      `${action} refusé (HTTP ${response.status}) : ${payload.message ?? "sans motif"}`,
    );
  }

  return payload.data ?? {};
}

const francs = (value) =>
  `${new Intl.NumberFormat("fr-FR").format(Number(value) || 0)} FCFA`;

async function balance() {
  const data = await call("balance", "GET");
  console.log("Soldes du compte marchand");
  console.log(`  Wave           ${francs(data.sold_wave)}`);
  console.log(`  Orange Money   ${francs(data.sold_om)}`);
  console.log(`  International  ${francs(data.sold_intl)}`);
  console.log(`  Total          ${francs(data.total)}`);
}

/**
 * Contrôle de la cible, avant d'enregistrer quoi que ce soit.
 *
 * La panne la plus coûteuse de cette procédure est silencieuse : abonner le
 * webhook à une adresse qui répond 200 sans être la route du site. C'est
 * exactement le cas de lesrosesdulac.com tant que le DNS sert l'ancien site
 * Hostinger Horizons — vérifié le 8 novembre 2026, cette SPA renvoie 200
 * text/html sur N'IMPORTE QUEL chemin, y compris /api/payments/unitech/webhook.
 * Unitech recevrait donc un 200 à chaque notification, et aucune réservation ne
 * passerait jamais à « réglée », sans qu'aucun signal ne dénonce la panne.
 *
 * Le test est net : la route réelle n'exporte que POST, un GET y répond 405. Un
 * 200 text/html est la signature d'une page, jamais de la route. On refuse donc,
 * plutôt que d'enregistrer un abonnement qui paraîtra sain. `--force` passe
 * outre, pour le cas où le fournisseur changerait de comportement.
 *
 * Une adresse injoignable, elle, ne fait qu'avertir : enregistrer l'abonnement
 * avant que le site ne soit déployé est inutile, pas dangereux.
 */
async function verifierCible(url, force) {
  let response;

  try {
    response = await fetch(url, { method: "GET", redirect: "follow" });
  } catch (error) {
    const raison = error instanceof Error ? error.message : String(error);
    console.warn(
      `Avertissement : ${url} n'a pas répondu (${raison}).\n` +
        "L'abonnement va être enregistré quand même, mais vérifiez que le site\n" +
        "est bien déployé à cette adresse.\n",
    );
    return;
  }

  const type = response.headers.get("content-type") ?? "";
  const serveur = response.headers.get("x-powered-by");

  /* Libérer la connexion avant toute sortie. Quitter avec un corps de réponse
     non consommé fait échouer une assertion libuv sous Windows et le code de
     sortie devient 127 au lieu de 1 — de quoi faire passer un refus pour un
     plantage du script. */
  await response.arrayBuffer().catch(() => undefined);

  if (response.status === 200 && type.includes("text/html")) {
    const refus =
      `Abonnement REFUSÉ : ${url}\n\n` +
        `Cette adresse renvoie une page HTML (200 ${type}` +
        `${serveur ? `, servie par ${serveur}` : ""}).\n` +
        "La route du site n'accepte que POST : un GET doit répondre 405, jamais\n" +
        "200. Ce n'est donc pas elle qui est visée — c'est un autre site, et il\n" +
        "répondrait 200 à chaque notification sans rien enregistrer. Les\n" +
        "paiements aboutiraient chez Unitech Pay et aucune réservation ne\n" +
        "passerait à « réglée ».\n\n" +
        "Le plus probable : le domaine sert encore l'ancien site. Visez l'URL de\n" +
        "l'hébergeur tant que le DNS n'a pas basculé, par exemple\n" +
        "https://les-roses-du-lac.onrender.com/api/payments/unitech/webhook\n\n" +
        "Pour enregistrer malgré tout : ajouter --force.";

    /* Pas de process.exit() ici : on laisse remonter, le gestionnaire en fin de
       fichier affiche le message et sort en 1. */
    if (!force) throw new Error(refus);

    console.error(`${refus}\n\n--force : enregistrement malgré le contrôle.\n`);
    return;
  }

  console.log(
    `Cible contrôlée : GET ${url} répond ${response.status} — c'est une route, pas une page.`,
  );
}

async function webhook(argv) {
  const force = argv.includes("--force");
  const positionnels = argv.filter((a) => !a.startsWith("--"));
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  const url =
    positionnels[0] ?? (siteUrl ? `${siteUrl}/api/payments/unitech/webhook` : null);

  if (!url) {
    console.error(
      "Aucune URL : passez-la en argument, ou renseignez NEXT_PUBLIC_SITE_URL.",
    );
    process.exit(1);
  }

  /* Le fournisseur exige HTTPS, et une URL locale ne serait de toute façon pas
     joignable depuis ses serveurs. Autant le dire ici que de laisser deviner
     pourquoi aucun paiement ne se confirme. */
  if (!url.startsWith("https://")) {
    console.error(
      `URL refusée : ${url}\n` +
        "Le webhook doit être une URL HTTPS publique. En développement, utilisez\n" +
        "un tunnel (par exemple « cloudflared tunnel » ou « ngrok ») et passez son\n" +
        "adresse en argument.",
    );
    process.exit(1);
  }

  await verifierCible(url, force);

  await call("configure_webhook", "POST", {
    webhook_url: url,
    events: ["payment_completed", "payment_failed", "payment_expired"],
  });

  console.log(`Webhook enregistré : ${url}`);
  console.log(
    "Événements : payment_completed, payment_failed, payment_expired.\n" +
      "La signature est vérifiée avec UNITECH_PAY_API_KEY — une rotation de clé\n" +
      "sur le tableau de bord doit être reportée dans .env.local, sinon tous les\n" +
      "webhooks seront rejetés.",
  );
}

const [command, ...argv] = process.argv.slice(2);

try {
  switch (command) {
    case "balance":
      await balance();
      break;
    case "webhook":
      await webhook(argv);
      break;
    default:
      console.log(
        "Usage :\n" +
          "  node scripts/unitech-pay.mjs balance        soldes du compte marchand\n" +
          "  node scripts/unitech-pay.mjs webhook <url>  abonne le site aux notifications\n" +
          "\n" +
          "L'URL se passe en argument. Sans elle, elle est déduite de\n" +
          "NEXT_PUBLIC_SITE_URL, ce qui vise le domaine de production — encore\n" +
          "servi par l'ancien site tant que le DNS n'a pas basculé.\n" +
          "  --force   enregistre même si la cible ne ressemble pas à la route",
      );
      process.exit(command ? 1 : 0);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  /* `process.exitCode` et non `process.exit()` : une sortie forcée pendant
     qu'une connexion fetch est encore ouverte fait echouer une assertion libuv
     sous Windows, et le code de sortie devient 127 — un refus passerait alors
     pour un plantage du script. */
  process.exitCode = 1;
}
