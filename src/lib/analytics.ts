"use client";

/**
 * =============================================================================
 * ANALYTICS — événements de conversion
 * =============================================================================
 *
 * Le tunnel mesuré correspond exactement au parcours métier :
 *
 *   page_view → view_activity → begin_booking → select_date → select_slot
 *             → enter_details → confirm_booking (conversion) → leave_review
 *
 * Aucun outil n'est imposé : `track` pousse dans `dataLayer` et appelle `gtag`
 * s'il est présent. Sans mesure configurée, la fonction ne fait rien —
 * elle n'échoue jamais et ne bloque jamais un parcours.
 * =============================================================================
 */

export type AnalyticsEvent =
  | { name: "view_activity"; activity: string }
  | { name: "begin_booking"; activity?: string; source: string }
  | { name: "select_date"; activity: string; date: string }
  | { name: "select_slot"; activity: string; date: string; time: string }
  | { name: "select_participants"; activity: string; participants: number }
  | { name: "enter_details"; activity: string }
  | { name: "select_payment_method"; method: string }
  | {
      name: "confirm_booking";
      activity: string;
      participants: number;
      value: number | null;
      reference: string;
    }
  | { name: "booking_error"; reason: string }
  /* Règlement en ligne. `payment_open` mesure le départ vers Wave ou Orange
     Money, `payment_retry` les transactions régénérées après expiration —
     c'est ce couple qui dira si le délai de validité est trop court. */
  | { name: "payment_open"; method: string }
  | { name: "payment_retry"; method: string }
  | { name: "contact_click"; channel: "whatsapp" | "phone" | "email" }
  | { name: "leave_review"; rating: number };

type DataLayerWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

export function track(event: AnalyticsEvent): void {
  if (typeof window === "undefined") return;

  const { name, ...params } = event;
  const scope = window as DataLayerWindow;

  scope.dataLayer = scope.dataLayer ?? [];
  scope.dataLayer.push({ event: name, ...params });

  scope.gtag?.("event", name, params);

  if (process.env.NODE_ENV === "development") {
    console.debug("[analytics]", name, params);
  }
}
