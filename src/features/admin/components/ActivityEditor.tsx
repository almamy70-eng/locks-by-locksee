"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { updateActivityAction } from "@/features/admin/actions";
import { Alert } from "@/components/ui/Feedback";
import { formatPrice } from "@/lib/format";
import { formatDuration } from "@/lib/date";
import type { Activity, ActivityFormula } from "@/types";

/**
 * Édition d'une activité.
 *
 * Le propriétaire n'est pas développeur : chaque champ porte une explication en
 * langage courant, et les créneaux se saisissent comme on les dit
 * (« 09:00, 10:30, 15:00 ») plutôt que dans une structure technique.
 *
 * Le cœur de cet écran est la grille des FORMULES. Les Roses du Lac ne vend pas
 * un prix unique par activité, mais des paliers de durée (30 min, 1 h, 1 h 30…).
 * C'est donc ici que se règlent à la fois les durées vendues et les tarifs ;
 * le « à partir de » affiché sur le site en est déduit automatiquement, il ne
 * se saisit nulle part et ne peut donc jamais être en contradiction.
 */
const WEEKDAYS = [
  { value: 1, label: "Lun" },
  { value: 2, label: "Mar" },
  { value: 3, label: "Mer" },
  { value: 4, label: "Jeu" },
  { value: 5, label: "Ven" },
  { value: 6, label: "Sam" },
  { value: 0, label: "Dim" },
];

/** Ligne en cours d'édition : les nombres transitent en texte pour laisser le champ vide. */
interface FormulaRow {
  id: string;
  duration: string;
  price: string;
  unit: FormulaUnit;
  label: string;
}

type FormulaUnit = ActivityFormula["unit"];

/**
 * Unités proposées au propriétaire. « Par groupe » existe dans le modèle mais
 * n'est vendu par personne aujourd'hui : on ne l'affiche que si une formule
 * l'utilise déjà, pour ne pas la perdre à l'enregistrement.
 */
const UNIT_OPTIONS: { value: FormulaUnit; label: string }[] = [
  { value: "per_person", label: "Par personne" },
  { value: "per_vehicle", label: "Par véhicule" },
  { value: "per_boat", label: "Par pirogue" },
  { value: "per_group", label: "Par groupe" },
];

const toRow = (formula: ActivityFormula): FormulaRow => ({
  id: formula.id,
  duration: String(formula.durationMinutes),
  price: String(formula.price),
  unit: formula.unit,
  label: formula.label ?? "",
});

export function ActivityEditor({
  activity,
  title,
}: {
  activity: Activity;
  title: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<
    { tone: "success" | "danger"; text: string } | null
  >(null);

  const [formulas, setFormulas] = useState<FormulaRow[]>(
    activity.formulas.map(toRow),
  );
  const [formulaError, setFormulaError] = useState<string | null>(null);

  const [capacity, setCapacity] = useState(activity.capacityPerSlot);
  const [minParticipants, setMinParticipants] = useState(activity.minParticipants);
  const [maxParticipants, setMaxParticipants] = useState(
    activity.maxParticipantsPerBooking,
  );
  const [priceNote, setPriceNote] = useState(activity.pricing.note ?? "");
  const [slots, setSlots] = useState(activity.slotTimes.join(", "));
  const [weekdays, setWeekdays] = useState<number[]>(activity.openWeekdays);
  const [status, setStatus] = useState(activity.status);
  const [slotError, setSlotError] = useState<string | null>(null);

  /* ------------------------------------------------------------- formules */

  const updateFormula = (index: number, patch: Partial<FormulaRow>) => {
    setFormulas((rows) =>
      rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  };

  const addFormula = () => {
    setFormulas((rows) => [
      ...rows,
      {
        // Identifiant stable, jamais réutilisé : les réservations passées
        // continuent de pointer vers la formule qu'elles ont réellement achetée.
        id: `${activity.slug}-${Date.now().toString(36)}`,
        duration: "60",
        price: "",
        // Une nouvelle ligne reprend l'unité de la précédente : une activité
        // se vend presque toujours d'une seule façon.
        unit: rows.at(-1)?.unit ?? "per_person",
        label: "",
      },
    ]);
  };

  const removeFormula = (index: number) => {
    setFormulas((rows) => rows.filter((_, i) => i !== index));
  };

  /**
   * Aperçu du « à partir de » tel qu'il apparaîtra sur le site.
   * Un champ laissé vide ne compte pas : `Number("")` vaut 0, ce qui
   * afficherait un trompeur « à partir de 0 F ».
   */
  const filledPrices = formulas
    .filter((row) => row.price.trim() !== "")
    .map((row) => Number(row.price))
    .filter((value) => Number.isInteger(value) && value >= 0);
  const fromPrice = filledPrices.length > 0 ? Math.min(...filledPrices) : null;

  /* ---------------------------------------------------------- enregistrement */

  const save = () => {
    setMessage(null);
    setFormulaError(null);
    setSlotError(null);

    /* --- Formules --- */
    const parsedFormulas: ActivityFormula[] = [];
    for (const [index, row] of formulas.entries()) {
      const duration = Number(row.duration);
      const price = Number(row.price);

      if (!Number.isInteger(duration) || duration < 5 || duration > 1440) {
        setFormulaError(
          `Ligne ${index + 1} : la durée doit être un nombre de minutes entre 5 et 1440.`,
        );
        return;
      }
      if (row.price.trim() === "" || !Number.isInteger(price) || price < 0) {
        setFormulaError(
          `Ligne ${index + 1} : le prix doit être un nombre entier de francs CFA.`,
        );
        return;
      }

      parsedFormulas.push({
        id: row.id,
        durationMinutes: duration,
        price,
        unit: row.unit,
        label: row.label.trim() || undefined,
        status: "REAL",
      });
    }

    const duplicates = parsedFormulas.filter(
      (f, i, all) =>
        all.findIndex(
          (other) =>
            other.durationMinutes === f.durationMinutes &&
            (other.label ?? "") === (f.label ?? ""),
        ) !== i,
    );
    if (duplicates.length > 0) {
      setFormulaError(
        "Deux formules ont la même durée et la même précision : le client ne saurait pas laquelle choisir.",
      );
      return;
    }

    /* --- Créneaux --- */
    const parsedSlots = slots
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);

    const invalid = parsedSlots.filter(
      (value) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(value),
    );
    if (invalid.length > 0) {
      setSlotError(
        `Horaires non reconnus : ${invalid.join(", ")}. Utilisez le format 09:00.`,
      );
      return;
    }

    startTransition(async () => {
      const result = await updateActivityAction(activity.id, {
        formulas: parsedFormulas,
        capacityPerSlot: capacity,
        minParticipants,
        maxParticipantsPerBooking: maxParticipants,
        priceNote: priceNote.trim(),
        slotTimes: parsedSlots,
        openWeekdays: weekdays,
        status,
      });

      if (result.ok) {
        setMessage({ tone: "success", text: "Modifications enregistrées." });
        router.refresh();
      } else {
        setMessage({
          tone: "danger",
          text:
            result.error === "unauthorized"
              ? "Seul le propriétaire peut modifier une activité."
              : "L'enregistrement a échoué. Vérifiez les valeurs saisies.",
        });
      }
    });
  };

  return (
    <div className="max-w-3xl space-y-6 pb-28">
      {message ? (
        <Alert tone={message.tone === "success" ? "success" : "danger"}>
          {message.text}
        </Alert>
      ) : null}

      {/* ---------------- FORMULES ---------------- */}
      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="text-h3">Durées et tarifs</h2>
        <p className="mt-1 text-caption text-ink-muted">
          Chaque ligne est une formule proposée au client : une durée, un prix
          et ce qu&apos;il couvre : une personne, ou le véhicule entier quel
          que soit le nombre de passagers. C&apos;est ce qu&apos;il choisit au moment de réserver.
        </p>

        {formulas.length === 0 ? (
          <Alert tone="warning" className="mt-4">
            Aucune formule : cette activité s&apos;affichera avec la mention
            « Tarif communiqué à la confirmation » et restera réservable, mais
            sans prix ni durée.
          </Alert>
        ) : (
          <>
            {/* En-têtes visibles seulement sur grand écran. */}
            <div className="mt-4 hidden gap-3 px-1 text-caption font-semibold text-ink-muted sm:grid sm:grid-cols-[7rem_9rem_9.5rem_1fr_2.75rem]">
              <span>Durée (min)</span>
              <span>Prix (F CFA)</span>
              <span>Le prix couvre</span>
              <span>Précision (facultatif)</span>
              <span className="sr-only">Supprimer</span>
            </div>

            <ul className="mt-2 space-y-2">
              {formulas.map((row, index) => (
                <li
                  key={row.id}
                  className="grid gap-2 rounded-md border border-line p-3 sm:grid-cols-[7rem_9rem_9.5rem_1fr_2.75rem] sm:items-center sm:border-0 sm:p-1"
                >
                  <label className="grid gap-1">
                    <span className="text-caption text-ink-muted sm:sr-only">
                      Durée en minutes
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={5}
                      max={1440}
                      value={row.duration}
                      onChange={(event) =>
                        updateFormula(index, { duration: event.target.value })
                      }
                      className="h-11 rounded-md border border-line-strong px-3 tabular-nums"
                    />
                  </label>

                  <label className="grid gap-1">
                    <span className="text-caption text-ink-muted sm:sr-only">
                      Prix en francs CFA
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={500}
                      value={row.price}
                      onChange={(event) =>
                        updateFormula(index, { price: event.target.value })
                      }
                      className="h-11 rounded-md border border-line-strong px-3 tabular-nums"
                    />
                  </label>

                  <label className="grid gap-1">
                    <span className="text-caption text-ink-muted sm:sr-only">
                      Le prix couvre
                    </span>
                    <select
                      value={row.unit}
                      onChange={(event) =>
                        updateFormula(index, {
                          unit: event.target.value as FormulaUnit,
                        })
                      }
                      className="h-11 rounded-md border border-line-strong bg-surface px-2"
                    >
                      {UNIT_OPTIONS.filter(
                        (option) =>
                          option.value !== "per_group" || row.unit === "per_group",
                      ).map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="grid gap-1">
                    <span className="text-caption text-ink-muted sm:sr-only">
                      Précision
                    </span>
                    <input
                      type="text"
                      maxLength={80}
                      value={row.label}
                      placeholder="ex. cheveux longs"
                      onChange={(event) =>
                        updateFormula(index, { label: event.target.value })
                      }
                      className="h-11 rounded-md border border-line-strong px-3"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => removeFormula(index)}
                    aria-label={`Supprimer la formule ${index + 1}`}
                    className="grid h-11 w-11 place-items-center justify-self-start rounded-md border border-line-strong text-status-cancelled transition-colors hover:bg-status-cancelled-bg"
                  >
                    <svg aria-hidden viewBox="0 0 20 20" className="size-4">
                      <path
                        d="M5 5l10 10M15 5L5 15"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {formulaError ? (
          <p role="alert" className="mt-3 text-caption font-medium text-status-cancelled">
            {formulaError}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <button
            type="button"
            onClick={addFormula}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line-strong px-4 text-caption font-semibold transition-colors hover:bg-deep-800/[0.06]"
          >
            <svg aria-hidden viewBox="0 0 20 20" className="size-4">
              <path
                d="M10 4.5v11M4.5 10h11"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
            Ajouter une formule
          </button>

          <p className="text-caption text-ink-muted">
            Le site affichera :{" "}
            <strong className="font-semibold text-deep-800">
              {fromPrice !== null
                ? `À partir de ${formatPrice(fromPrice, "fr")}`
                : "Tarif communiqué à la confirmation"}
            </strong>
          </p>
        </div>

        <label className="mt-4 flex flex-col gap-1.5">
          <span className="text-caption font-semibold text-deep-700">
            Précision affichée sous le prix
          </span>
          <input
            type="text"
            maxLength={160}
            value={priceNote}
            onChange={(event) => setPriceNote(event.target.value)}
            placeholder="ex. équipement inclus"
            className="h-12 rounded-md border border-line-strong px-4"
          />
        </label>
      </section>

      {/* ---------------- CAPACITÉ ---------------- */}
      <Group title="Participants">
        <NumberField
          label="Places par départ"
          hint="Nombre maximum de participants sur un même créneau, toutes réservations confondues."
          value={capacity}
          min={1}
          max={200}
          onChange={setCapacity}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            label="Minimum par réservation"
            value={minParticipants}
            min={1}
            max={50}
            onChange={setMinParticipants}
          />
          <NumberField
            label="Maximum par réservation"
            value={maxParticipants}
            min={1}
            max={50}
            onChange={setMaxParticipants}
          />
        </div>
      </Group>

      {/* ---------------- HORAIRES ---------------- */}
      <Group title="Horaires">
        <label className="flex flex-col gap-1.5">
          <span className="text-caption font-semibold text-deep-700">
            Heures de départ
          </span>
          <input
            type="text"
            value={slots}
            onChange={(event) => setSlots(event.target.value)}
            placeholder="09:00, 10:30, 12:00, 15:00"
            aria-invalid={slotError ? true : undefined}
            className={cn(
              "h-12 rounded-md border px-4",
              slotError ? "border-status-cancelled" : "border-line-strong",
            )}
          />
          {slotError ? (
            <span role="alert" className="text-caption font-medium text-status-cancelled">
              {slotError}
            </span>
          ) : (
            <span className="text-caption text-ink-muted">
              Séparez les horaires par une virgule. Format 24 h : 09:00, 15:30.
            </span>
          )}
        </label>

        <fieldset>
          <legend className="text-caption font-semibold text-deep-700">
            Jours d&apos;ouverture
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {WEEKDAYS.map((day) => {
              const active = weekdays.includes(day.value);
              return (
                <label
                  key={day.value}
                  className={cn(
                    "inline-flex h-11 cursor-pointer items-center rounded-full border px-4 text-caption font-semibold transition-colors",
                    active
                      ? "border-deep-800 bg-deep-800 text-shell"
                      : "border-line-strong text-deep-700 hover:bg-deep-800/[0.06]",
                  )}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={active}
                    onChange={() =>
                      setWeekdays((current) =>
                        current.includes(day.value)
                          ? current.filter((value) => value !== day.value)
                          : [...current, day.value].sort(),
                      )
                    }
                  />
                  {day.label}
                </label>
              );
            })}
          </div>
        </fieldset>
      </Group>

      {/* ---------------- PUBLICATION ---------------- */}
      <Group title="Publication">
        <fieldset>
          <legend className="sr-only">Statut de l&apos;activité</legend>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { value: "PUBLISHED", label: "Publiée" },
                { value: "DRAFT", label: "Brouillon" },
                { value: "ARCHIVED", label: "Archivée" },
              ] as const
            ).map((option) => (
              <label
                key={option.value}
                className={cn(
                  "inline-flex h-11 cursor-pointer items-center rounded-full border px-4 text-caption font-semibold transition-colors",
                  status === option.value
                    ? "border-deep-800 bg-deep-800 text-shell"
                    : "border-line-strong text-deep-700 hover:bg-deep-800/[0.06]",
                )}
              >
                <input
                  type="radio"
                  name="status"
                  className="sr-only"
                  checked={status === option.value}
                  onChange={() => setStatus(option.value)}
                />
                {option.label}
              </label>
            ))}
          </div>
          <p className="mt-2 text-caption text-ink-muted">
            Une activité en brouillon ou archivée disparaît du site et n&apos;est
            plus réservable. Les réservations déjà prises ne sont pas modifiées.
          </p>
        </fieldset>
      </Group>

      <div className="sticky bottom-20 flex gap-3 rounded-lg border border-line bg-surface p-3 shadow-[0_-4px_20px_-12px_rgba(26, 20, 16,0.3)] lg:bottom-4">
        <button
          type="button"
          onClick={save}
          disabled={pending}
          className="h-12 flex-1 rounded-full bg-action-500 text-button font-semibold text-white transition-colors hover:bg-action-600 disabled:opacity-60"
        >
          {pending ? "Enregistrement…" : `Enregistrer ${title}`}
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-surface p-5">
      <h2 className="text-h3">{title}</h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function NumberField({
  label,
  hint,
  suffix,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  hint?: string;
  suffix?: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-caption font-semibold text-deep-700">{label}</span>
      <span className="flex items-center gap-3">
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="h-12 w-32 rounded-md border border-line-strong px-4 tabular-nums"
        />
        {suffix ? <span className="text-caption text-ink-muted">{suffix}</span> : null}
      </span>
      {hint ? <span className="text-caption text-ink-muted">{hint}</span> : null}
    </label>
  );
}

/** Résumé lisible d'une formule — réutilisé par la liste des activités. */
export function formulaSummary(formula: ActivityFormula): string {
  const duration = formatDuration(formula.durationMinutes, {
    minutes: "min",
    hours: "h",
  });
  return [duration, formula.label].filter(Boolean).join(" · ");
}
