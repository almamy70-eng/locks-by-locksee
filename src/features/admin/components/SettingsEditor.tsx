"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/ui/Feedback";
import { updateSettingsAction } from "@/features/admin/actions";
import type { OpeningHoursDay, SiteSettings } from "@/types/settings";

/**
 * Saisie des informations de l'établissement.
 *
 * Cet écran remplace l'édition d'un fichier de code : le propriétaire renseigne
 * lui-même son numéro, son adresse et ses horaires, sans développeur ni
 * redéploiement.
 *
 * Deux principes de conception :
 *   - un champ vide est une réponse valide (« pas encore communiqué »), et
 *     l'interface publique masque alors le bloc concerné ;
 *   - aucun jargon : les coordonnées GPS se collent depuis Google Maps, les
 *     horaires se saisissent jour par jour, le format schema.org est produit
 *     par le serveur.
 */

const WEEKDAY_LABELS = [
  "Dimanche",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
];

/** Ordre d'affichage : la semaine commence le lundi. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

function defaultHours(): OpeningHoursDay[] {
  return Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    closed: false,
    open: "09:00",
    close: "18:00",
  }));
}

export function SettingsEditor({ settings }: { settings: SiteSettings }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<
    { tone: "success" | "danger"; text: string } | null
  >(null);

  const [phone, setPhone] = useState(settings.phone ?? "");
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp ?? "");
  const [email, setEmail] = useState(settings.email ?? "");

  const [addressLine, setAddressLine] = useState(settings.addressLine ?? "");
  const [city, setCity] = useState(settings.city ?? "");
  const [coordinates, setCoordinates] = useState(
    settings.coordinates ? `${settings.coordinates.lat}, ${settings.coordinates.lng}` : "",
  );
  const [coordinatesError, setCoordinatesError] = useState<string | null>(null);
  const [googleMapsUrl, setGoogleMapsUrl] = useState(settings.googleMapsUrl ?? "");
  const [distanceFromDakar, setDistanceFromDakar] = useState(
    settings.distanceFromDakar ?? "",
  );

  const [hoursEnabled, setHoursEnabled] = useState(settings.openingHours !== null);
  const [hours, setHours] = useState<OpeningHoursDay[]>(
    settings.openingHours ?? defaultHours(),
  );

  const [googleReviewUrl, setGoogleReviewUrl] = useState(settings.googleReviewUrl ?? "");
  const [googlePlaceId, setGooglePlaceId] = useState(settings.googlePlaceId ?? "");

  const [companyName, setCompanyName] = useState(settings.companyName ?? "");
  const [registration, setRegistration] = useState(settings.registration ?? "");
  const [foundedYear, setFoundedYear] = useState(
    settings.foundedYear ? String(settings.foundedYear) : "",
  );

  const updateDay = (weekday: number, patch: Partial<OpeningHoursDay>) => {
    setHours((current) =>
      current.map((day) => (day.weekday === weekday ? { ...day, ...patch } : day)),
    );
  };

  const save = () => {
    setMessage(null);
    setCoordinatesError(null);

    /* Coordonnées : le propriétaire colle « 14.8397, -17.2353 » depuis Google
       Maps. On accepte ce format tel quel plutôt que d'imposer deux champs. */
    let parsedCoordinates: { lat: number; lng: number } | null = null;
    const raw = coordinates.trim();
    if (raw !== "") {
      const match = raw.match(/^(-?\d+(?:[.,]\d+)?)\s*,\s*(-?\d+(?:[.,]\d+)?)$/);
      if (!match) {
        setCoordinatesError(
          "Format attendu : latitude, longitude — par exemple 14.8397, -17.2353",
        );
        return;
      }
      const lat = Number(match[1].replace(",", "."));
      const lng = Number(match[2].replace(",", "."));
      if (Math.abs(lat) > 90 || Math.abs(lng) > 180) {
        setCoordinatesError("Ces coordonnées sont hors des limites terrestres.");
        return;
      }
      parsedCoordinates = { lat, lng };
    }

    startTransition(async () => {
      const result = await updateSettingsAction({
        phone,
        whatsapp,
        email,
        addressLine,
        city,
        coordinates: parsedCoordinates,
        googleMapsUrl,
        distanceFromDakar,
        openingHours: hoursEnabled ? hours : null,
        googleReviewUrl,
        googlePlaceId,
        companyName,
        registration,
        foundedYear: foundedYear.trim() === "" ? null : Number(foundedYear),
      });

      if (result.ok) {
        setMessage({ tone: "success", text: "Informations enregistrées." });
        router.refresh();
      } else {
        setMessage({
          tone: "danger",
          text:
            result.error === "unauthorized"
              ? "Seul le propriétaire peut modifier ces informations."
              : result.error,
        });
      }
    });
  };

  return (
    <div className="max-w-2xl space-y-6 pb-28">
      {message ? (
        <Alert tone={message.tone === "success" ? "success" : "danger"}>
          {message.text}
        </Alert>
      ) : null}

      <Group
        title="Contact"
        hint="Ces coordonnées apparaissent dans le pied de page, sur la page Contact et dans les messages envoyés aux clients."
      >
        <Text
          label="Téléphone"
          value={phone}
          onChange={setPhone}
          placeholder="+221 XX XXX XX XX"
          hint="Format international, en commençant par +221."
          required
        />
        <Text
          label="WhatsApp"
          value={whatsapp}
          onChange={setWhatsapp}
          placeholder="+221 XX XXX XX XX"
          hint="Laissez vide si vous ne souhaitez pas afficher de bouton WhatsApp."
        />
        <Text
          label="E-mail de réservation"
          value={email}
          onChange={setEmail}
          type="email"
          placeholder="reservations@…"
          hint="Vous y recevrez la notification de chaque nouvelle réservation."
          required
        />
      </Group>

      <Group
        title="Localisation"
        hint="Le point de rendez-vous communiqué au client après sa réservation."
      >
        <Text
          label="Adresse du point d'accueil"
          value={addressLine}
          onChange={setAddressLine}
          placeholder="Route de…, près de…"
          required
        />
        <Text
          label="Commune"
          value={city}
          onChange={setCity}
          placeholder="Niaga, Bambilor…"
          required
        />

        <label className="flex flex-col gap-1.5">
          <span className="text-caption font-semibold text-deep-700">
            Coordonnées GPS <RequiredMark />
          </span>
          <input
            type="text"
            value={coordinates}
            onChange={(event) => setCoordinates(event.target.value)}
            placeholder="14.8397, -17.2353"
            aria-invalid={coordinatesError ? true : undefined}
            className={cn(
              "h-12 rounded-md border px-4",
              coordinatesError ? "border-status-cancelled" : "border-line-strong",
            )}
          />
          {coordinatesError ? (
            <span role="alert" className="text-caption font-medium text-status-cancelled">
              {coordinatesError}
            </span>
          ) : (
            <span className="text-caption text-ink-muted">
              Sur Google Maps, faites un clic droit sur votre point d&apos;accueil :
              les deux nombres affichés en haut du menu se collent directement ici.
            </span>
          )}
        </label>

        <Text
          label="Lien Google Maps"
          value={googleMapsUrl}
          onChange={setGoogleMapsUrl}
          placeholder="https://maps.app.goo.gl/…"
          hint="Ajoute un bouton « itinéraire » sur la confirmation de réservation."
        />

        <Text
          label="Distance depuis Dakar"
          value={distanceFromDakar}
          onChange={setDistanceFromDakar}
          placeholder="à 35 km de Dakar"
          hint="Écrivez la formulation exacte à afficher. Rien n'est publié tant que ce champ est vide : nous ne voulons pas annoncer une distance non vérifiée."
        />
      </Group>

      <Group
        title="Horaires d'ouverture"
        hint="Ils apparaissent sur la page Contact et sont transmis à Google."
      >
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={hoursEnabled}
            onChange={(event) => setHoursEnabled(event.target.checked)}
            className="mt-0.5 size-5 accent-action-500"
          />
          <span className="text-body">
            Publier mes horaires d&apos;ouverture
            <span className="mt-0.5 block text-caption text-ink-muted">
              Décochez si vos horaires varient trop pour être annoncés.
            </span>
          </span>
        </label>

        {hoursEnabled ? (
          <ul className="space-y-2">
            {WEEK_ORDER.map((weekday) => {
              const day = hours.find((item) => item.weekday === weekday)!;
              return (
                <li
                  key={weekday}
                  className="flex flex-wrap items-center gap-3 rounded-md border border-line px-3 py-2.5"
                >
                  <span className="w-24 shrink-0 text-caption font-semibold text-deep-700">
                    {WEEKDAY_LABELS[weekday]}
                  </span>

                  <label className="flex cursor-pointer items-center gap-2 text-caption">
                    <input
                      type="checkbox"
                      checked={!day.closed}
                      onChange={(event) =>
                        updateDay(weekday, { closed: !event.target.checked })
                      }
                      className="size-4 accent-action-500"
                    />
                    Ouvert
                  </label>

                  {day.closed ? (
                    <span className="text-caption text-ink-muted">Fermé</span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <input
                        type="time"
                        value={day.open}
                        onChange={(event) => updateDay(weekday, { open: event.target.value })}
                        aria-label={`Ouverture ${WEEKDAY_LABELS[weekday]}`}
                        className="h-10 rounded-md border border-line-strong px-2 tabular-nums"
                      />
                      <span aria-hidden className="text-ink-muted">
                        →
                      </span>
                      <input
                        type="time"
                        value={day.close}
                        onChange={(event) => updateDay(weekday, { close: event.target.value })}
                        aria-label={`Fermeture ${WEEKDAY_LABELS[weekday]}`}
                        className="h-10 rounded-md border border-line-strong px-2 tabular-nums"
                      />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}
      </Group>

      <Group
        title="Fiche Google"
        hint="Indispensable pour inviter vos clients à laisser un avis après leur rendez-vous."
      >
        <Text
          label="Lien pour laisser un avis"
          value={googleReviewUrl}
          onChange={setGoogleReviewUrl}
          placeholder="https://g.page/r/…/review"
          hint="Dans Google Business Profile : « Demander des avis », puis copiez le lien."
        />
        <Text
          label="Google Place ID"
          value={googlePlaceId}
          onChange={setGooglePlaceId}
          hint="Facultatif. Utile plus tard pour afficher votre note Google réelle."
        />

        <Alert tone="info">
          Votre note moyenne et votre nombre d&apos;avis ne se saisissent pas ici.
          Ils ne seront affichés que s&apos;ils proviennent directement de Google :
          publier une note non vérifiable est sanctionné par leur moteur.
        </Alert>
      </Group>

      <Group title="Mentions légales">
        <Text
          label="Dénomination sociale"
          value={companyName}
          onChange={setCompanyName}
        />
        <Text
          label="NINEA / RCCM"
          value={registration}
          onChange={setRegistration}
        />
        <label className="flex flex-col gap-1.5">
          <span className="text-caption font-semibold text-deep-700">
            Année de création
          </span>
          <input
            type="number"
            inputMode="numeric"
            min={1900}
            max={new Date().getFullYear()}
            value={foundedYear}
            onChange={(event) => setFoundedYear(event.target.value)}
            className="h-12 w-40 rounded-md border border-line-strong px-4 tabular-nums"
          />
          <span className="text-caption text-ink-muted">
            Affichée uniquement si vous la renseignez — nous n&apos;annonçons pas
            une ancienneté que nous ne pouvons pas vérifier.
          </span>
        </label>
      </Group>

      <div className="fixed inset-x-0 bottom-20 z-30 px-4 lg:sticky lg:bottom-4 lg:px-0">
        <div className="rounded-lg border border-line bg-surface p-3 shadow-[0_-4px_20px_-12px_rgba(26, 20, 16,0.3)]">
          <button
            type="button"
            onClick={save}
            disabled={pending}
            className="h-12 w-full rounded-full bg-action-500 text-button font-semibold text-white transition-colors hover:bg-action-600 disabled:opacity-60"
          >
            {pending ? "Enregistrement…" : "Enregistrer les informations"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function Group({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-line bg-surface p-5">
      <h2 className="text-h3">{title}</h2>
      {hint ? <p className="mt-1 text-caption text-ink-muted">{hint}</p> : null}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function RequiredMark() {
  return (
    <span
      title="Nécessaire avant la mise en ligne"
      className="ml-1 rounded-full bg-status-pending-bg px-1.5 py-0.5 text-[0.625rem] font-bold text-status-pending"
    >
      requis
    </span>
  );
}

function Text({
  label,
  value,
  onChange,
  placeholder,
  hint,
  type = "text",
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  type?: "text" | "email";
  required?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-caption font-semibold text-deep-700">
        {label}
        {required ? <RequiredMark /> : null}
      </span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 rounded-md border border-line-strong px-4"
      />
      {hint ? <span className="text-caption text-ink-muted">{hint}</span> : null}
    </label>
  );
}
