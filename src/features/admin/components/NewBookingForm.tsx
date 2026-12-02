"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createBookingAction } from "@/features/admin/actions";
import { Input, Select, Checkbox } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Field";
import { Alert } from "@/components/ui/Feedback";
import { adminRoutes } from "@/config/routes";
import { formatPrice } from "@/lib/format";
import { formatDuration } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { ActivityFormula } from "@/types";

/**
 * Saisie d'une réservation prise au téléphone, sur WhatsApp ou au comptoir.
 *
 * Sans cet écran, la disponibilité affichée en ligne serait fausse : la plupart
 * des demandes arrivent par téléphone, et le site continuerait de vendre des
 * places déjà attribuées.
 *
 * Le formulaire est pensé pour être rempli **pendant** l'appel : les champs
 * sont dans l'ordre où la conversation se déroule (quelle activité, quand,
 * combien de personnes, puis qui), et seuls le nom et le téléphone sont
 * obligatoires. Demander une adresse e-mail au téléphone fait perdre du temps,
 * et beaucoup de clients n'en donnent pas.
 */

export interface BookableActivity {
  id: string;
  title: string;
  slotTimes: string[];
  minParticipants: number;
  maxParticipantsPerBooking: number;
  capacityPerSlot: number;
  formulas: ActivityFormula[];
}

/** L'administration est en français uniquement : pas de dictionnaire ici. */
const DURATION_LABELS = { minutes: "min", hours: "h" };

const ERRORS: Record<string, string> = {
  unauthorized: "Session expirée. Reconnectez-vous.",
  invalid_payload: "Un champ est incomplet ou mal rempli.",
  activity_not_found: "Cette activité n'existe plus.",
  formula_not_found: "Cette formule n'existe plus. Rechargez la page.",
  unknown_slot_time:
    "Cet horaire de départ n'est pas configuré pour l'activité. Ajoutez-le d'abord dans la fiche activité.",
  participants_out_of_range:
    "Cette activité ne part pas avec aussi peu de participants.",
};

/** Total affiché pendant la saisie. Le montant qui fait foi est recalculé côté serveur. */
function totalFor(formula: ActivityFormula | undefined, participants: number) {
  if (!formula) return null;
  return formula.unit === "per_person"
    ? formula.price * participants
    : formula.price;
}

function formulaLabel(formula: ActivityFormula) {
  const duration = formatDuration(formula.durationMinutes, DURATION_LABELS);
  const price = formatPrice(formula.price, "fr");
  const unit = {
    per_person: "par personne",
    per_vehicle: "par véhicule",
    per_boat: "par pirogue",
    per_group: "par groupe",
  }[formula.unit];
  return `${formula.label ?? duration} — ${price} ${unit}`;
}

export function NewBookingForm({
  activities,
  today,
}: {
  activities: BookableActivity[];
  today: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [activityId, setActivityId] = useState(activities[0]?.id ?? "");
  const activity = activities.find((a) => a.id === activityId);

  const [formulaId, setFormulaId] = useState(activity?.formulas[0]?.id ?? "");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState(activity?.slotTimes[0] ?? "");
  const [participants, setParticipants] = useState("2");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");

  const [status, setStatus] = useState<"CONFIRMED" | "PENDING">("CONFIRMED");
  const [paymentStatus, setPaymentStatus] = useState<"UNPAID" | "PAID">("UNPAID");
  const [notifyCustomer, setNotifyCustomer] = useState(false);

  /* Le dépassement de capacité n'est pas proposé d'emblée : il n'apparaît que
     lorsque le conflit se produit réellement. Une case cochée par habitude
     supprimerait tout le bénéfice du contrôle. */
  const [overbookOffer, setOverbookOffer] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const formula = activity?.formulas.find((f) => f.id === formulaId);
  const count = Number.parseInt(participants, 10);
  const validCount = Number.isInteger(count) && count > 0;
  /* Simple multiplication : la mémoriser coûterait plus cher que la refaire,
     et empêchait le compilateur React d'optimiser le composant. */
  const total = validCount ? totalFor(formula, count) : null;

  /** Changer d'activité réinitialise formule et horaire : ils lui appartiennent. */
  function onActivityChange(id: string) {
    const next = activities.find((a) => a.id === id);
    setActivityId(id);
    setFormulaId(next?.formulas[0]?.id ?? "");
    setTime(next?.slotTimes[0] ?? "");
    setOverbookOffer(null);
    setError(null);
  }

  function submit(allowOverbooking: boolean) {
    setError(null);

    if (!activity || !formula) {
      setError("Choisissez une activité et une formule.");
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setError("Le prénom et le nom sont nécessaires pour retrouver le client.");
      return;
    }
    if (!phone.trim()) {
      setError("Le téléphone est le seul moyen de rappeler le client.");
      return;
    }
    if (!validCount) {
      setError("Indiquez le nombre de participants.");
      return;
    }

    startTransition(async () => {
      const result = await createBookingAction({
        activityId,
        formulaId,
        date,
        time,
        participants: count,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        email: email.trim() || null,
        notes: notes.trim(),
        status,
        paymentMethod: "on_site",
        paymentStatus,
        allowOverbooking,
        notifyCustomer: notifyCustomer && email.trim().length > 0,
      });

      if (result.ok) {
        router.push(adminRoutes.booking(result.id));
        router.refresh();
        return;
      }

      if (result.error === "slot_full") {
        setOverbookOffer(result.remaining ?? 0);
        return;
      }
      setError(ERRORS[result.error] ?? "L'enregistrement a échoué.");
    });
  }

  if (activities.length === 0) {
    return (
      <Alert tone="warning">
        Aucune activité n&apos;est configurée. Créez-en une avant d&apos;enregistrer
        une réservation.
      </Alert>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit(false);
      }}
      className="space-y-8"
    >
      {/* ---------------------------------------------------- la prestation */}
      <fieldset className="space-y-4">
        <legend className="text-h3">Le rendez-vous</legend>

        <Select
          label="Activité"
          value={activityId}
          onChange={(e) => onActivityChange(e.target.value)}
          options={activities.map((a) => ({ value: a.id, label: a.title }))}
        />

        {activity && activity.formulas.length > 0 ? (
          <Select
            label="Formule"
            hint="C'est elle qui fixe la durée et le tarif."
            value={formulaId}
            onChange={(e) => {
              setFormulaId(e.target.value);
              setOverbookOffer(null);
            }}
            options={activity.formulas.map((f) => ({
              value: f.id,
              label: formulaLabel(f),
            }))}
          />
        ) : (
          <Alert tone="warning">
            Cette activité n&apos;a aucune formule tarifaire. Ajoutez-en une dans
            sa fiche avant de pouvoir la vendre.
          </Alert>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Date"
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setOverbookOffer(null);
            }}
          />

          {activity && activity.slotTimes.length > 0 ? (
            <Select
              label="Départ"
              value={time}
              onChange={(e) => {
                setTime(e.target.value);
                setOverbookOffer(null);
              }}
              options={activity.slotTimes.map((t) => ({ value: t, label: t }))}
            />
          ) : (
            <Input
              label="Départ"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              placeholder="09:00"
            />
          )}

          <Input
            label="Participants"
            type="number"
            inputMode="numeric"
            min={activity?.minParticipants ?? 1}
            /* Le plafond « par réservation » ne vaut que pour le site : au
               téléphone, un groupe de dix reste un seul client. */
            max={activity?.capacityPerSlot ?? 50}
            value={participants}
            onChange={(e) => {
              setParticipants(e.target.value);
              setOverbookOffer(null);
            }}
          />
        </div>

        {total !== null ? (
          <p className="rounded-md bg-sand-100 px-4 py-3 text-body">
            Total à encaisser :{" "}
            <strong className="tabular-nums">{formatPrice(total, "fr")}</strong>
          </p>
        ) : null}
      </fieldset>

      {/* -------------------------------------------------------- le client */}
      <fieldset className="space-y-4">
        <legend className="text-h3">Le client</legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Prénom"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            autoComplete="off"
            required
          />
          <Input
            label="Nom"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            autoComplete="off"
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Téléphone"
            type="tel"
            inputMode="tel"
            hint="Le numéro sur lequel le rappeler le jour même."
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            autoComplete="off"
            required
          />
          <Input
            label="E-mail"
            type="email"
            optionalLabel="facultatif"
            hint="Sans e-mail, aucune confirmation écrite ne part — c'est normal."
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="off"
          />
        </div>

        <Textarea
          label="Notes"
          optionalLabel="facultatif"
          hint="Ce qui a été convenu au téléphone : langue parlée, transport, retard annoncé…"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </fieldset>

      {/* ------------------------------------------------------- règlement */}
      <fieldset className="space-y-4">
        <legend className="text-h3">État</legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Statut de la réservation"
            hint="« En attente » si le client doit rappeler pour confirmer."
            value={status}
            onChange={(e) => setStatus(e.target.value as "CONFIRMED" | "PENDING")}
            options={[
              { value: "CONFIRMED", label: "Confirmée" },
              { value: "PENDING", label: "En attente" },
            ]}
          />
          <Select
            label="Paiement"
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value as "UNPAID" | "PAID")}
            options={[
              { value: "UNPAID", label: "À régler sur place" },
              { value: "PAID", label: "Déjà réglé" },
            ]}
          />
        </div>

        {email.trim() ? (
          <Checkbox
            label="Envoyer la confirmation par e-mail au client"
            checked={notifyCustomer}
            onChange={setNotifyCustomer}
          />
        ) : null}
      </fieldset>

      {/* --------------------------------------------- conflit de capacité */}
      {overbookOffer !== null ? (
        <Alert tone="warning">
          <p className="font-semibold">
            {overbookOffer === 0
              ? "Ce départ est complet."
              : `Il ne reste que ${overbookOffer} place(s) sur ce départ.`}
          </p>
          <p className="mt-1">
            Vous demandez {validCount ? count : "?"} place(s). Si vous disposez
            réellement du matériel nécessaire, vous pouvez passer outre — le
            dépassement sera enregistré dans le journal.
          </p>
          <button
            type="button"
            onClick={() => submit(true)}
            disabled={pending}
            className={cn(
              "mt-3 h-11 rounded-full bg-deep-800 px-5 text-caption font-semibold text-shell",
              "transition-colors hover:bg-deep-700 disabled:opacity-60",
            )}
          >
            Enregistrer malgré tout
          </button>
        </Alert>
      ) : null}

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={pending || !formula}
          className={cn(
            "h-12 rounded-full bg-action-500 px-6 text-body font-semibold text-shell",
            "transition-colors hover:bg-action-600 disabled:opacity-60",
          )}
        >
          {pending ? "Enregistrement…" : "Enregistrer la réservation"}
        </button>
        <button
          type="button"
          onClick={() => router.push(adminRoutes.bookings)}
          className="h-12 rounded-full border border-line-strong px-6 text-body font-semibold transition-colors hover:bg-deep-800/[0.06]"
        >
          Annuler
        </button>
      </div>
    </form>
  );
}
