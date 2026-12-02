import "server-only";

import { randomUUID } from "node:crypto";
import { mutateDatabase, readDatabase } from "@/server/db/store";
import type { CapacityOverride, SlotBlock } from "@/types";

/** Blocages de créneaux et modifications ponctuelles de capacité (admin). */

/**
 * Blocages d'une plage, quelle que soit la prestation depuis laquelle ils ont
 * été posés : un congé ou une pause rend la locticienne indisponible pour tout.
 */
export async function listBlocks(fromDate: string, toDate: string): Promise<SlotBlock[]> {
  const db = await readDatabase();
  return db.blocks.filter((b) => b.date >= fromDate && b.date <= toDate);
}

export async function listCapacityOverrides(
  activityId: string,
  fromDate: string,
  toDate: string,
): Promise<CapacityOverride[]> {
  const db = await readDatabase();
  return db.capacityOverrides.filter(
    (c) => c.activityId === activityId && c.date >= fromDate && c.date <= toDate,
  );
}

export async function blockSlot(input: {
  activityId: string;
  date: string;
  /** null bloque la journée entière. */
  time: string | null;
  reason: string;
}): Promise<SlotBlock> {
  return mutateDatabase((db) => {
    const existing = db.blocks.find(
      (b) =>
        b.activityId === input.activityId &&
        b.date === input.date &&
        b.time === input.time,
    );
    if (existing) return existing;
    const block: SlotBlock = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      ...input,
    };
    db.blocks.push(block);
    return block;
  });
}

export async function unblockSlot(id: string): Promise<boolean> {
  return mutateDatabase((db) => {
    const index = db.blocks.findIndex((b) => b.id === id);
    if (index === -1) return false;
    db.blocks.splice(index, 1);
    return true;
  });
}

export async function setSlotCapacity(input: {
  activityId: string;
  date: string;
  time: string;
  capacity: number;
}): Promise<CapacityOverride> {
  return mutateDatabase((db) => {
    const existing = db.capacityOverrides.find(
      (c) =>
        c.activityId === input.activityId &&
        c.date === input.date &&
        c.time === input.time,
    );
    if (existing) {
      existing.capacity = input.capacity;
      return existing;
    }
    const override: CapacityOverride = { id: randomUUID(), ...input };
    db.capacityOverrides.push(override);
    return override;
  });
}
