import { formatPrice } from "@/lib/format";
import type { AuditLogEntry } from "@/types";

/**
 * Traduction du journal d'audit en français lisible.
 *
 * Le journal est écrit pour la machine : « activity.update » avec un objet
 * `details` brut. Affiché tel quel, il serait consultable par un développeur
 * et par personne d'autre — donc, en pratique, par personne.
 *
 * Chaque entrée est retraduite en une phrase que le propriétaire comprend sans
 * explication. Ce qui n'est pas reconnu retombe sur un affichage générique
 * plutôt que de disparaître : un journal qui masque ce qu'il ne sait pas
 * nommer perd exactement la valeur qu'on lui demande.
 */

export type AuditCategory =
  | "acces"
  | "reservations"
  | "offre"
  | "planning"
  | "donnees";

export const AUDIT_CATEGORIES: { key: AuditCategory; label: string }[] = [
  { key: "reservations", label: "Réservations" },
  { key: "offre", label: "Tarifs et offre" },
  { key: "planning", label: "Planning" },
  { key: "donnees", label: "Données et accès" },
  { key: "acces", label: "Connexions" },
];

/**
 * Volontairement sans catégorie : le filtrage se fait par préfixe d'action,
 * côté dépôt, AVANT la pagination — sinon « voir plus » paginerait sur des
 * entrées déjà écartées. Un champ `category` ici ne servirait à rien et
 * finirait par diverger du filtre réel.
 */
export interface AuditView {
  title: string;
  detail?: string;
  /** `warning` réserve l'attention aux entrées qui méritent une relecture. */
  tone: "neutral" | "warning";
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: "En attente",
  CONFIRMED: "Confirmée",
  COMPLETED: "Terminée",
  CANCELLED: "Annulée",
  UNPAID: "Non réglé",
  PAID: "Réglé",
  REFUNDED: "Remboursé",
  FAILED: "Échec",
};

/** Moyens de paiement, tels qu'enregistres dans le journal. */
const PAYMENT_METHODS: Record<string, string> = {
  on_site: "Sur place",
  wave: "Wave",
  orange_money: "Orange Money",
};

const SETTINGS_FIELDS: Record<string, string> = {
  phone: "téléphone",
  whatsapp: "WhatsApp",
  email: "e-mail",
  addressLine: "adresse",
  city: "commune",
  coordinates: "coordonnées GPS",
  openingHours: "horaires",
  socials: "réseaux sociaux",
};

/** Lecture défensive : `details` vient du disque, son contenu n'est pas garanti. */
function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}
function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function statusLabel(value: unknown): string | null {
  const raw = str(value);
  return raw ? (STATUS_LABELS[raw] ?? raw) : null;
}

/** Liste en français : « téléphone, adresse et horaires ». */
function enumerate(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(", ")} et ${items[items.length - 1]}`;
}

export interface AuditLabels {
  /** Titre lisible d'une activité, par identifiant ou par slug. */
  activity: (idOrSlug: string) => string;
  /** Titre commercial d'un pack, par identifiant. */
  pack: (id: string) => string;
  /** Date en toutes lettres. */
  date: (iso: string) => string;
}

/**
 * Cible composite du planning : « act_quad 2026-09-20 15:00 ».
 *
 * Elle est écrite d'un seul tenant au moment de la journalisation. La relire
 * ici évite de laisser « act_quad 2026-09-20 » s'afficher tel quel — c'est
 * précisément le genre de détail qui rend un journal inutilisable.
 */
function describeScheduleTarget(target: string, labels: AuditLabels): string {
  const [activityId, date, time] = target.split(" ");
  if (!activityId) return target;

  /* La date et l'heure forment un seul repère : « samedi 26 septembre à 12:00 »
     et non « samedi 26 septembre · à 12:00 ». */
  let moment = date
    ? /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? labels.date(date)
      : date
    : null;

  if (moment && time) {
    moment = time === "jour" ? `${moment} (journée entière)` : `${moment} à ${time}`;
  }

  return [labels.activity(activityId), moment].filter(Boolean).join(" · ");
}

export function describeAuditEntry(
  entry: AuditLogEntry,
  labels: AuditLabels,
): AuditView {
  const d = entry.details ?? {};

  switch (entry.action) {
    /* ------------------------------------------------------------- accès */
    case "login":
      return {
        tone: "neutral",
        title: "Connexion à l'administration",
      };

    /* ------------------------------------------------------ réservations */
    case "booking.create": {
      const activity = str(d.activityId);
      const participants = num(d.participants);
      const date = str(d.date);
      const time = str(d.time);

      const parts = [
        activity ? labels.activity(activity) : null,
        date && time
          ? `${labels.date(date)} à ${time}`
          : date
            ? labels.date(date)
            : null,
        participants ? `${participants} participant(s)` : null,
      ].filter(Boolean) as string[];

      /* Le dépassement de capacité est la seule entrée qu'on relit des
         semaines plus tard, quand il faut comprendre pourquoi un départ
         était surchargé. Elle doit sauter aux yeux. */
      const overbooked = d.overbooked === true;

      return {
        tone: overbooked ? "warning" : "neutral",
        title: `Réservation ${entry.target} enregistrée par téléphone`,
        detail: overbooked
          ? `${parts.join(" · ")} — capacité dépassée volontairement`
          : parts.join(" · "),
      };
    }

    case "booking.update": {
      const from = statusLabel(d.from);
      const to = statusLabel(d.to);

      const patch = (d.patch ?? {}) as Record<string, unknown>;
      const extras: string[] = [];
      const paymentStatus = statusLabel(patch.paymentStatus);
      if (paymentStatus) extras.push(`paiement : ${paymentStatus}`);
      const date = str(patch.date);
      const time = str(patch.time);
      if (date || time) {
        extras.push(
          `déplacée au ${[date ? labels.date(date) : null, time].filter(Boolean).join(" ")}`,
        );
      }
      const participants = num(patch.participants);
      if (participants) extras.push(`${participants} participant(s)`);

      /* Une annulation retire une place de la vente : c'est un mouvement
         qu'on veut retrouver du regard. */
      const cancelled = str(d.to) === "CANCELLED";

      return {
        tone: cancelled ? "warning" : "neutral",
        title:
          from && to && from !== to
            ? `Réservation ${entry.target} : ${from} → ${to}`
            : `Réservation ${entry.target} modifiée`,
        detail: extras.length > 0 ? enumerate(extras) : undefined,
      };
    }

    /* ----------------------------------------------------------- paiement */
    /* Ces entrées sont écrites par le webhook du fournisseur, pas par une
       personne. Elles sont la seule trace lisible d'un encaissement : sans
       elles, un client affirmant avoir payé ne serait vérifiable que dans le
       tableau de bord Unitech Pay. */
    case "payment.completed": {
      const amount = num(d.amount);
      return {
        tone: "neutral",
        title: `Paiement reçu — ${entry.target}`,
        detail: [
          PAYMENT_METHODS[str(d.method) ?? ""] ?? str(d.method),
          amount !== null ? formatPrice(amount, "fr") : null,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    }

    case "payment.failed":
      return {
        tone: "neutral",
        title: `Paiement échoué — ${entry.target}`,
        detail: "La réservation reste en attente : le client peut réessayer.",
      };

    case "payment.expired":
      return {
        tone: "warning",
        title: `Paiement expiré — ${entry.target}`,
        detail: "Réservation annulée, le créneau est retourné à la vente.",
      };

    case "payment.start_failed":
      return {
        tone: "warning",
        title: `Paiement impossible à lancer — ${entry.target}`,
        detail:
          str(d.detail) ??
          "Vérifiez la clé Unitech Pay et l'état du compte marchand.",
      };

    case "payment.amount_mismatch": {
      const expected = num(d.expected);
      const received = num(d.received);
      return {
        tone: "warning",
        title: `Montant de paiement incohérent — ${entry.target}`,
        detail:
          expected !== null && received !== null
            ? `Attendu ${formatPrice(expected, "fr")}, annoncé ${formatPrice(received, "fr")}. Non confirmé.`
            : "Non confirmé : à vérifier dans le tableau de bord Unitech Pay.",
      };
    }

    case "payment.webhook_rejected":
      return {
        tone: "warning",
        title: "Notification de paiement refusée",
        detail:
          "Signature invalide. Si cela se répète, la clé Unitech Pay du site ne correspond plus à celle du compte marchand.",
      };

    case "payment.webhook_orphan":
      return {
        tone: "warning",
        title: `Paiement sans réservation — ${entry.target}`,
        detail: "Transaction inconnue de ce site. À rapprocher manuellement.",
      };

    case "payment.webhook_received":
      return {
        tone: "neutral",
        title: `Notification Unitech reçue — ${entry.target}`,
        detail: [str(d.event), str(d.status)].filter(Boolean).join(" · "),
      };

    case "payment.webhook_invalid":
      return {
        tone: "warning",
        title: "Notification de paiement illisible",
        detail: `Format inattendu (${str(d.contentType) ?? "type inconnu"}${
          str(d.fields) ? ` ; champs : ${str(d.fields)}` : ""
        }). Le paiement sera rattrapé par vérification directe auprès d'Unitech.`,
      };

    case "payment.reconciled": {
      const amount = num(d.amount);
      return {
        tone: "neutral",
        title: `Paiement confirmé par vérification directe — ${entry.target}`,
        detail: `${amount !== null ? `${formatPrice(amount, "fr")} · ` : ""}le webhook Unitech n'était pas arrivé.`,
      };
    }

    case "payment.paid_after_cancel":
      return {
        tone: "warning",
        title: `Paiement reçu sur une réservation annulée — ${entry.target}`,
        detail:
          "L'argent est encaissé mais la place a pu être revendue. À rétablir ou rembourser, après avoir appelé le client.",
      };

    case "booking.feedback_request":
      return {
        tone: "neutral",
        title: `Demande d'avis envoyée — ${entry.target}`,
      };

    case "booking.relance_whatsapp":
      return {
        tone: "neutral",
        title: `Relance resserrage sur WhatsApp — ${entry.target}`,
      };

    /* ---------------------------------------------------------- données */
    case "booking.export": {
      const statut = str(d.statut);
      const du = str(d.du);
      const au = str(d.au);
      const filters = [
        statut && statut !== "toutes"
          ? (STATUS_LABELS[statut] ?? statut)
          : "tous statuts",
        du && au
          ? `du ${labels.date(du)} au ${labels.date(au)}`
          : du
            ? `depuis le ${labels.date(du)}`
            : au
              ? `jusqu'au ${labels.date(au)}`
              : null,
      ].filter(Boolean) as string[];

      /* Une extraction de données personnelles se signale toujours : c'est
         la raison d'être de sa journalisation. */
      return {
        tone: "warning",
        title: `Export CSV de ${entry.target}`,
        detail: `Fichier contenant des données personnelles · ${filters.join(" · ")}`,
      };
    }

    case "settings.update": {
      const champs = Array.isArray(d.champs)
        ? (d.champs.filter((c) => typeof c === "string") as string[])
        : [];
      const labels = champs.map((c) => SETTINGS_FIELDS[c] ?? c);
      return {
        tone: "neutral",
        title: "Informations de l'établissement modifiées",
        detail: labels.length > 0 ? enumerate(labels) : undefined,
      };
    }

    /* ------------------------------------------------------------ offre */
    case "activity.update": {
      const changes: string[] = [];

      const formulas = Array.isArray(d.formulas) ? d.formulas : null;
      if (formulas) {
        const prices = formulas
          .map((f) => num((f as Record<string, unknown>)?.price))
          .filter((p): p is number => p !== null);
        const cheapest = prices.length > 0 ? Math.min(...prices) : null;
        changes.push(
          cheapest !== null
            ? `${formulas.length} formule(s), à partir de ${formatPrice(cheapest, "fr")}`
            : `${formulas.length} formule(s)`,
        );
      }

      const capacity = num(d.capacityPerSlot);
      if (capacity !== null) changes.push(`capacité ${capacity} par départ`);

      const slots = Array.isArray(d.slotTimes) ? d.slotTimes.length : null;
      if (slots !== null) changes.push(`${slots} horaire(s) de départ`);

      const status = str(d.status);
      if (status) {
        changes.push(
          status === "PUBLISHED"
            ? "publiée"
            : status === "DRAFT"
              ? "mise en brouillon"
              : "archivée",
        );
      }

      return {
        /* Retirer une activité du site est un acte à fort effet commercial. */
        tone: status === "DRAFT" || status === "ARCHIVED" ? "warning" : "neutral",
        title: `Activité « ${labels.activity(entry.target)} » modifiée`,
        detail: changes.length > 0 ? enumerate(changes) : undefined,
      };
    }

    case "pack.update": {
      const prix = num(d.prix);
      const publie = d.publie;
      const bits = [
        prix !== null ? formatPrice(prix, "fr") : null,
        publie === true ? "publié" : publie === false ? "retiré du site" : null,
      ].filter(Boolean) as string[];

      return {
        tone: publie === false ? "warning" : "neutral",
        title: `Pack « ${labels.pack(entry.target)} » modifié`,
        detail: bits.length > 0 ? enumerate(bits) : undefined,
      };
    }

    /* --------------------------------------------------------- planning */
    case "schedule.block": {
      const reason = str(d.reason);
      return {
        tone: "warning",
        title: `Créneau fermé — ${describeScheduleTarget(entry.target, labels)}`,
        detail: reason ? `Motif : ${reason}` : "Aucun motif indiqué",
      };
    }

    case "schedule.unblock":
      return {
        tone: "neutral",
        title: "Créneau rouvert à la réservation",
      };

    case "schedule.capacity": {
      const capacity = num(d.capacity);
      return {
        tone: capacity === 0 ? "warning" : "neutral",
        title: `Capacité modifiée — ${describeScheduleTarget(entry.target, labels)}`,
        detail:
          capacity !== null
            ? capacity === 0
              ? "0 place : le créneau n'est plus vendu"
              : `${capacity} place(s)`
            : undefined,
      };
    }

    /* Action inconnue : on montre ce qu'on a plutôt que de l'escamoter. */
    default:
      return {
        tone: "neutral",
        title: `${entry.action} — ${entry.target}`,
      };
  }
}

export function actorLabel(actor: string): string {
  if (actor === "OWNER") return "Propriétaire";
  if (actor === "STAFF") return "Équipe";
  return actor;
}
