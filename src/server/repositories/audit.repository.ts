import "server-only";

import { randomUUID } from "node:crypto";
import { mutateDatabase, readDatabase } from "@/server/db/store";
import type { AuditLogEntry } from "@/types";

/**
 * Journal d'audit : toute opération administrative sensible (confirmation,
 * annulation, blocage de créneau, modification d'activité ou de tarif) laisse
 * une trace horodatée et attribuée.
 */
export async function logAdminAction(entry: {
  actor: string;
  action: string;
  target: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  await mutateDatabase((db) => {
    const record: AuditLogEntry = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      ...entry,
    };
    db.auditLogs.push(record);
    // Conservation glissante : on garde les 2 000 dernières entrées.
    if (db.auditLogs.length > 2000) {
      db.auditLogs.splice(0, db.auditLogs.length - 2000);
    }
  });
}

export async function listAuditLog(limit = 100): Promise<AuditLogEntry[]> {
  const db = await readDatabase();
  return [...db.auditLogs].reverse().slice(0, limit);
}

/**
 * Page du journal, filtrée par préfixes d'action.
 *
 * Le filtrage se fait sur le préfixe (« booking. », « schedule. ») plutôt que
 * sur une liste exhaustive : une action ajoutée demain apparaîtra d'elle-même
 * dans sa catégorie, sans qu'on ait à penser à l'y inscrire.
 *
 * `total` est renvoyé avec la page : sans lui, l'écran ne saurait pas s'il
 * reste des entrées à afficher.
 */
export async function pageAuditLog(options: {
  prefixes?: string[];
  offset?: number;
  limit?: number;
}): Promise<{ entries: AuditLogEntry[]; total: number }> {
  const { prefixes, offset = 0, limit = 50 } = options;
  const db = await readDatabase();

  const matching = prefixes?.length
    ? db.auditLogs.filter((entry) =>
        prefixes.some((prefix) => entry.action.startsWith(prefix)),
      )
    : db.auditLogs;

  // Le plus récent d'abord : c'est l'ordre dans lequel on consulte un journal.
  const ordered = [...matching].reverse();

  return {
    entries: ordered.slice(offset, offset + limit),
    total: ordered.length,
  };
}
