"use client";

import { useI18n } from "@/i18n/provider";
import { track } from "@/lib/analytics";
import {
  formatOpeningHours,
  mailtoLink,
  telLink,
  whatsappLink,
} from "@/lib/contact-links";
import { Card } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Feedback";
import type { SiteSettings } from "@/types/settings";

/**
 * Bloc de coordonnées.
 *
 * Les valeurs viennent des paramètres saisis par le propriétaire dans
 * l'administration ; elles sont passées en props depuis le serveur. Rien n'est
 * affiché tant qu'une donnée n'existe pas : pas de numéro d'exemple, pas
 * d'adresse approximative, pas de lien mort.
 *
 * Chaque canal émet un événement analytics : ces clics sont des
 * micro-conversions qu'il faut pouvoir comparer aux réservations en ligne.
 */
export function ContactBlock({ settings }: { settings: SiteSettings }) {
  const { dict, locale } = useI18n();

  const tel = telLink(settings.phone);
  const whatsapp = whatsappLink(settings.whatsapp);
  const mail = mailtoLink(settings.email);
  const hours = formatOpeningHours(settings.openingHours, locale);

  const channels = [
    tel && settings.phone
      ? {
          key: "phone" as const,
          href: tel,
          label: dict.common.call,
          value: settings.phone,
          external: false,
        }
      : null,
    whatsapp
      ? {
          key: "whatsapp" as const,
          href: whatsapp,
          label: dict.common.whatsapp,
          value: dict.common.whatsapp,
          external: true,
        }
      : null,
    mail && settings.email
      ? {
          key: "email" as const,
          href: mail,
          label: dict.common.email,
          value: settings.email,
          external: false,
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  if (channels.length === 0 && !settings.addressLine && hours.length === 0) {
    return <Alert tone="info">{dict.contactPage.infoPending}</Alert>;
  }

  return (
    <Card className="p-6">
      <h2 className="text-h3">{dict.contactPage.directTitle}</h2>

      {channels.length > 0 ? (
        <ul className="mt-5 space-y-3">
          {channels.map((channel) => (
            <li key={channel.key}>
              <a
                href={channel.href}
                target={channel.external ? "_blank" : undefined}
                rel={channel.external ? "noopener noreferrer" : undefined}
                onClick={() => track({ name: "contact_click", channel: channel.key })}
                className="flex items-center justify-between gap-4 rounded-md border border-line-strong px-4 py-3.5 transition-colors hover:border-clay-400 hover:bg-clay-100"
              >
                <span className="text-caption font-semibold text-ink-muted">
                  {channel.label}
                </span>
                <span className="truncate text-body font-medium text-deep-800">
                  {channel.value}
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}

      {hours.length > 0 ? (
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="text-caption font-semibold text-deep-700">
            {locale === "fr" ? "Horaires d'ouverture" : "Opening hours"}
          </h3>
          <dl className="mt-2 space-y-1.5">
            {hours.map((row) => (
              <div key={row.label} className="flex justify-between gap-4 text-body">
                <dt className="text-ink-muted">{row.label}</dt>
                <dd className="font-medium tabular-nums text-deep-800">{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      {settings.addressLine ? (
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="text-caption font-semibold text-deep-700">
            {dict.aboutPage.locationTitle}
          </h3>
          <p className="mt-1.5 text-body text-ink-muted">
            {settings.addressLine}
            {settings.city ? `, ${settings.city}` : ""}
          </p>
          {settings.distanceFromDakar ? (
            <p className="mt-1 text-caption text-ink-muted">
              {settings.distanceFromDakar}
            </p>
          ) : null}
          {settings.googleMapsUrl ? (
            <a
              href={settings.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-body font-semibold text-action-600 underline-offset-4 hover:underline"
            >
              Google Maps
            </a>
          ) : null}
        </div>
      ) : null}

      {channels.length === 0 || !settings.addressLine ? (
        <p className="mt-5 text-caption text-ink-muted">{dict.footer.dataNotice}</p>
      ) : null}
    </Card>
  );
}
