import type { Dictionary } from "@/i18n/types";
import type { Activity, ActivityContent } from "@/types";

/**
 * Assemble la partie structurelle d'une activité (base de données /
 * configuration) et sa partie éditoriale (dictionnaire i18n).
 *
 * Les composants d'affichage ne reçoivent que des `ActivityView` : ils n'ont
 * jamais à savoir d'où vient chaque morceau ni à gérer une langue.
 */
export interface ActivityView {
  activity: Activity;
  content: ActivityContent;
}

export function toActivityView(
  activity: Activity,
  dict: Dictionary,
): ActivityView | null {
  const content = dict.activityContent[
    activity.slug as keyof Dictionary["activityContent"]
  ] as ActivityContent | undefined;

  // Une activité sans contenu traduit n'est pas affichée : mieux vaut une
  // carte absente qu'une carte vide.
  if (!content) return null;

  return { activity, content };
}

export function toActivityViews(
  activities: Activity[],
  dict: Dictionary,
): ActivityView[] {
  return activities
    .map((activity) => toActivityView(activity, dict))
    .filter((view): view is ActivityView => view !== null);
}
