import "server-only";

import { activities as configActivities } from "@/config/activities";
import { readDatabase, mutateDatabase, type ActivityOverride } from "@/server/db/store";
import type { Activity } from "@/types";

/**
 * Une activité est la fusion de :
 *   1. sa définition en configuration (structure, médias, textes),
 *   2. les réglages modifiés par le propriétaire dans l'admin (overrides).
 *
 * Ce découpage permet au client de modifier durée, capacité, créneaux et tarif
 * sans toucher au code, tout en conservant le catalogue sous contrôle de version.
 */
/**
 * Le tarif affiche « a partir de » et la duree la plus courte sont DERIVES des
 * formules vendues. Aucune saisie manuelle ne peut donc les desynchroniser.
 */
function deriveFromFormulas(activity: Activity): Activity {
  // Aucune formule : l'activité n'a pas de tarif communiqué. L'interface
  // affiche « Tarif communiqué à la confirmation » plutôt qu'un prix inventé.
  if (activity.formulas.length === 0) {
    return {
      ...activity,
      durationMinutes: null,
      pricing: { ...activity.pricing, amount: null, status: "TO_CONFIGURE" },
    };
  }

  const cheapest = activity.formulas.reduce((min, f) =>
    f.price < min.price ? f : min,
  );
  const shortest = activity.formulas.reduce((min, f) =>
    f.durationMinutes < min.durationMinutes ? f : min,
  );

  return {
    ...activity,
    durationMinutes: shortest.durationMinutes,
    pricing: {
      ...activity.pricing,
      amount: cheapest.price,
      unit: cheapest.unit,
      status: cheapest.status === "REAL" ? "REAL" : activity.pricing.status,
    },
  };
}

function applyOverride(activity: Activity, override?: ActivityOverride): Activity {
  if (!override) return activity;

  // Une liste de formules vide est une saisie légitime (activité momentanément
  // sans tarif) : on ne retombe donc pas sur la configuration dans ce cas.
  const formulas = override.formulas ?? activity.formulas;

  return {
    ...activity,
    formulas,
    capacityPerSlot: override.capacityPerSlot ?? activity.capacityPerSlot,
    minParticipants: override.minParticipants ?? activity.minParticipants,
    maxParticipantsPerBooking:
      override.maxParticipantsPerBooking ?? activity.maxParticipantsPerBooking,
    slotTimes: override.slotTimes ?? activity.slotTimes,
    openWeekdays: override.openWeekdays ?? activity.openWeekdays,
    status: override.status ?? activity.status,
    pricing: {
      ...activity.pricing,
      // Dès que le propriétaire saisit ses formules, le tarif cesse d'être
      // « à configurer ». Le montant lui-même est recalculé plus bas.
      status: override.formulas ? "REAL" : activity.pricing.status,
      note: override.priceNote ?? activity.pricing.note,
    },
  };
}

export async function listActivities(): Promise<Activity[]> {
  const db = await readDatabase();
  return configActivities
    .map((activity) => applyOverride(activity, db.activityOverrides[activity.id]))
    .map(deriveFromFormulas)
    .sort((a, b) => a.order - b.order);
}

export async function listPublishedActivities(): Promise<Activity[]> {
  return (await listActivities()).filter((a) => a.status === "PUBLISHED");
}

export async function findActivityBySlug(slug: string): Promise<Activity | null> {
  return (await listActivities()).find((a) => a.slug === slug) ?? null;
}

export async function findActivityById(id: string): Promise<Activity | null> {
  return (await listActivities()).find((a) => a.id === id) ?? null;
}

export async function updateActivity(
  id: string,
  patch: ActivityOverride,
): Promise<Activity | null> {
  if (!configActivities.some((a) => a.id === id)) return null;
  await mutateDatabase((db) => {
    db.activityOverrides[id] = {
      ...db.activityOverrides[id],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
  });
  return findActivityById(id);
}
