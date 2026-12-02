"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { routes } from "@/config/routes";
import { findFormula } from "@/config/activities";
import { findHomeZone, homeZones } from "@/config/home-visit";
import { computeDeposit } from "@/features/booking/deposit";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/lib/format";
import { unitLabel } from "@/features/activities/components/FormulaPriceList";
import { isSenegalMobile } from "@/lib/phone";
import { todayISO, formatDuration } from "@/lib/date";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/Field";
import { Alert } from "@/components/ui/Feedback";
import { ErrorState, SlotsSkeleton } from "@/components/ui/States";
import { SmartImage } from "@/components/ui/SmartImage";
import { DatePicker } from "@/features/availability/components/DatePicker";
import { TimeSlotGrid } from "@/features/availability/components/TimeSlots";
import { BookingStepper } from "./BookingStepper";
import { BookingSummary } from "./BookingSummary";
import type { ActivityView } from "@/features/activities/view";
import type { DayAvailability, Locale, PaymentMethodId } from "@/types";
import type { PaymentMethodDescriptor } from "@/features/payments/types";

/**
 * =============================================================================
 * TUNNEL DE RÉSERVATION
 * =============================================================================
 *
 * Cinq étapes, pas huit. Le brief énumère huit moments du parcours ; les
 * regrouper là où l'utilisateur les vit comme une seule décision réduit
 * l'abandon sans rien retirer :
 *
 *   1. Activité
 *   2. Date et créneau      (choisir un jour sans voir l'heure n'a pas de sens)
 *   3. Participants         (+ options, quand le client en aura activé)
 *   4. Vos informations
 *   5. Récapitulatif et paiement
 *
 * Invariants tenus à chaque instant :
 *   - le récapitulatif (activité, date, horaire, participants, prix) est
 *     toujours visible ;
 *   - impossible d'avancer tant que l'étape courante n'est pas valide ;
 *   - impossible de choisir un créneau que le serveur n'a pas déclaré libre ;
 *   - le serveur revalide tout à l'écriture, y compris la capacité.
 * =============================================================================
 */

type StepId = "activity" | "date" | "participants" | "details" | "summary";

/* Pas d'étape « participants » : une réservation = une cliente dans l'agenda. */
const STEPS: StepId[] = ["activity", "date", "details", "summary"];

interface BookingFlowProps {
  views: ActivityView[];
  paymentMethods: PaymentMethodDescriptor[];
}

interface CustomerState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country: string;
  notes: string;
  reminderOptIn: boolean;
}

export function BookingFlow({ views, paymentMethods }: BookingFlowProps) {
  const { dict, locale, href } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();

  /* ---------------------------------------------------------------- état */

  /**
   * Pré-remplissage depuis l'URL (?activite=quad&date=…&heure=…).
   *
   * Calculé une seule fois, à l'initialisation de l'état plutôt que dans un
   * effet : le premier rendu affiche déjà la bonne étape, sans passage par un
   * écran intermédiaire ni rendu en cascade.
   */
  const initial = useMemo(() => {
    const slug = searchParams.get("activite");
    const preselected = slug
      ? views.find((item) => item.activity.slug === slug)
      : undefined;

    if (!preselected) {
      return {
        activityId: null as string | null,
        formulaId: null as string | null,
        date: null as string | null,
        time: null as string | null,
        participants: 1,
        step: 0,
        slug: null as string | null,
      };
    }

    const urlDate = searchParams.get("date");
    const urlTime = searchParams.get("heure");

    return {
      activityId: preselected.activity.id,
      // La formule la moins chère est présélectionnée : le visiteur voit
      // immédiatement un prix cohérent et change s'il veut une sortie plus longue.
      formulaId: cheapestFormulaId(preselected),
      date: urlDate,
      time: urlTime,
      participants: preselected.activity.minParticipants,
      // On entre directement à l'étape utile.
      step: urlDate && urlTime ? 2 : 1,
      slug: preselected.activity.slug,
    };
    // Les paramètres d'URL ne changent pas pendant la vie du tunnel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [step, setStep] = useState(initial.step);
  const [maxReached, setMaxReached] = useState(initial.step);

  const [activityId, setActivityId] = useState<string | null>(initial.activityId);
  const [formulaId, setFormulaId] = useState<string | null>(initial.formulaId);
  const [date, setDate] = useState<string | null>(initial.date);
  const [time, setTime] = useState<string | null>(initial.time);
  const [participants, setParticipants] = useState(initial.participants);
  /** À domicile : zone choisie (null = au salon) et adresse. */
  const [atHome, setAtHome] = useState(false);
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [homeAddress, setHomeAddress] = useState("");
  const zone = atHome ? findHomeZone(zoneId) : null;

  const [customer, setCustomer] = useState<CustomerState>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    country: "",
    notes: "",
    reminderOptIn: false,
  });

  const availableMethods = paymentMethods.filter((method) => method.available);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>(
    availableMethods[0]?.id ?? "on_site",
  );

  /**
   * Un moyen de paiement choisi peut devenir impossible APRÈS coup : le client
   * sélectionne Wave, revient corriger son numéro et saisit un indicatif
   * étranger.
   *
   * Le repli est CALCULÉ, pas corrigé dans l'état : remettre `paymentMethod` à
   * « sur place » ferait perdre le choix du client dès qu'il repasse par un
   * numéro incomplet en cours de frappe. Ici, Wave redevient sélectionné de
   * lui-même si le numéro redevient éligible.
   */
  const phoneBlocks = (method: PaymentMethodDescriptor) =>
    method.available &&
    method.requiresSenegalPhone &&
    customer.phone.trim().length > 0 &&
    !isSenegalMobile(customer.phone);

  const selectedBlocked = paymentMethods.some(
    (method) => method.id === paymentMethod && phoneBlocks(method),
  );
  const effectivePaymentMethod: PaymentMethodId = selectedBlocked
    ? "on_site"
    : paymentMethod;

  const [days, setDays] = useState<DayAvailability[] | null>(null);
  // Une activité pré-sélectionnée déclenche une requête dès le montage : l'état
  // part donc directement sur « chargement ».
  const [loadingDays, setLoadingDays] = useState(Boolean(initial.activityId));
  const [availabilityError, setAvailabilityError] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  /** Champ leurre : rempli uniquement par des robots. */
  const [honeypot, setHoneypot] = useState("");

  const view = useMemo(
    () => views.find((item) => item.activity.id === activityId) ?? null,
    [views, activityId],
  );

  /* ------------------------------------------------ chargement des créneaux */

  /** Requête seule : n'écrit l'état qu'une fois la réponse obtenue. */
  const fetchAvailability = useCallback(
    async (id: string, formula: string | null, zoneParam: string | null) => {
    try {
      /* La formule porte la durée : un horaire libre pour un soin d'1 h 30 ne
         l'est pas forcément pour une pose d'une journée. */
      const formulaParam = formula ? `&formulaId=${encodeURIComponent(formula)}` : "";
      // À domicile, le trajet aller-retour doit tenir lui aussi.
      const zoneQuery = zoneParam ? `&zoneId=${encodeURIComponent(zoneParam)}` : "";
      const response = await fetch(
        `/api/availability?activityId=${encodeURIComponent(id)}${formulaParam}${zoneQuery}&from=${todayISO()}&days=90`,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error(String(response.status));
      const data = (await response.json()) as { days: DayAvailability[] };
      setDays(data.days);
      setAvailabilityError(false);
    } catch {
      setAvailabilityError(true);
      setDays(null);
    } finally {
      setLoadingDays(false);
    }
  },
    [],
  );

  /** Rechargement déclenché par l'utilisateur : l'état « chargement » est voulu. */
  const loadAvailability = useCallback(
    async (id: string) => {
      setLoadingDays(true);
      setAvailabilityError(false);
      await fetchAvailability(id, formulaId, zone?.id ?? null);
    },
    [fetchAvailability, formulaId, zone],
  );

  useEffect(() => {
    if (!activityId) return;
    let cancelled = false;

    void (async () => {
      if (cancelled) return;
      await fetchAvailability(activityId, formulaId, zone?.id ?? null);
    })();

    return () => {
      cancelled = true;
    };
  }, [activityId, formulaId, zone, fetchAvailability]);

  /* Mesure d'entrée dans le tunnel depuis un lien pré-rempli. */
  useEffect(() => {
    if (initial.slug) {
      track({ name: "begin_booking", activity: initial.slug, source: "url" });
    }
    // Une seule fois, au montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedDay = useMemo(
    () => days?.find((day) => day.date === date) ?? null,
    [days, date],
  );

  const selectedSlot = useMemo(
    () => selectedDay?.slots.find((slot) => slot.time === time) ?? null,
    [selectedDay, time],
  );

  /* ------------------------------------------------------------- calculs */

  /** Formule choisie : c'est elle qui porte la durée et le prix réellement vendus. */
  const formula = useMemo(
    () => (view ? findFormula(view.activity, formulaId) : null),
    [view, formulaId],
  );

  const total = useMemo(() => {
    if (!formula) return null;
    const base =
      formula.unit === "per_person" ? formula.price * participants : formula.price;
    return base + (zone?.fee ?? 0);
  }, [formula, participants, zone]);

  /** Même calcul que le serveur (features/booking/deposit.ts) : affichage seulement. */
  const onlineDeposit =
    total !== null && effectivePaymentMethod !== "on_site" ? computeDeposit(total) : null;

  /* ------------------------------------------------------------ validation */

  const validateStep = useCallback(
    (index: number): boolean => {
      const next: Record<string, string> = {};
      const id = STEPS[index];

      if (id === "activity") {
        if (!activityId) next.activity = dict.booking.validation.activityRequired;
        else if (!formulaId) next.formula = dict.booking.validation.formulaRequired;
      }

      if (id === "date") {
        if (atHome && !zone) next.zone = dict.booking.validation.zoneRequired;
        if (atHome && homeAddress.trim().length < 5)
          next.address = dict.booking.validation.addressRequired;
        if (!date) next.date = dict.booking.validation.dateRequired;
        else if (!time) next.time = dict.booking.validation.timeRequired;
        else if (!selectedSlot?.available)
          next.time = dict.booking.validation.slotUnavailable;
      }

      if (id === "details") {
        if (customer.firstName.trim().length < 2)
          next.firstName = dict.booking.validation.firstNameRequired;
        if (customer.lastName.trim().length < 2)
          next.lastName = dict.booking.validation.lastNameRequired;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(customer.email.trim()))
          next.email = dict.booking.validation.emailInvalid;
        if (!/^\+?[0-9][0-9\s().-]{6,19}$/.test(customer.phone.trim()))
          next.phone = dict.booking.validation.phoneInvalid;
        if (customer.country.trim().length < 2)
          next.country = dict.booking.validation.countryRequired;
      }

      setErrors(next);
      return Object.keys(next).length === 0;
    },
    [
      activityId,
      formulaId,
      date,
      time,
      selectedSlot,
      customer,
      dict,
      atHome,
      zone,
      homeAddress,
    ],
  );

  const goTo = (index: number) => {
    setStep(index);
    setMaxReached((current) => Math.max(current, index));
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const goNext = () => {
    if (!validateStep(step)) return;

    const id = STEPS[step];
    if (id === "date" && view && date && time) {
      track({ name: "select_slot", activity: view.activity.slug, date, time });
    }
    if (id === "details" && view) {
      track({ name: "enter_details", activity: view.activity.slug });
    }

    goTo(Math.min(step + 1, STEPS.length - 1));
  };

  /* -------------------------------------------------------------- envoi */

  const submit = async () => {
    if (!view || !date || !time) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activityId: view.activity.id,
          formulaId,
          date,
          time,
          participants,
          options: [],
          customer: {
            firstName: customer.firstName.trim(),
            lastName: customer.lastName.trim(),
            email: customer.email.trim(),
            phone: customer.phone.trim(),
            country: customer.country.trim(),
            locale: locale as Locale,
            notes: customer.notes.trim() || undefined,
            reminderOptIn: customer.reminderOptIn,
          },
          paymentMethod: effectivePaymentMethod,
          homeVisit: zone ? { zoneId: zone.id, address: homeAddress.trim() } : undefined,
          website: honeypot,
        }),
      });

      if (response.status === 409) {
        setSubmitError(dict.booking.validation.slotUnavailable);
        track({ name: "booking_error", reason: "slot_unavailable" });
        await loadAvailability(view.activity.id);
        setTime(null);
        goTo(1);
        return;
      }

      if (response.status === 429) {
        setSubmitError(dict.booking.validation.rateLimited);
        track({ name: "booking_error", reason: "rate_limited" });
        return;
      }

      if (!response.ok) {
        /* Les refus liés au paiement se corrigent sur cette même étape, en
           changeant de moyen : on les nomme précisément plutôt que d'afficher
           « réessayez », qui laisserait le client refaire la même chose. */
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;

        const paymentErrors: Record<string, string> = {
          payment_phone_not_eligible: dict.booking.payment.phoneNotEligible,
          payment_method_unavailable: dict.booking.payment.methodUnavailable,
          payment_amount_not_configured: dict.booking.payment.methodUnavailable,
          payment_provider_error: dict.booking.payment.providerError,
        };

        const known = body?.error ? paymentErrors[body.error] : undefined;
        setSubmitError(known ?? dict.booking.validation.generic);
        track({
          name: "booking_error",
          reason: body?.error ?? `http_${response.status}`,
        });
        return;
      }

      const data = (await response.json()) as {
        reference: string;
        paymentRequired: boolean;
      };

      track({
        name: "confirm_booking",
        activity: view.activity.slug,
        participants,
        value: total,
        reference: data.reference,
      });

      router.push(
        href(
          data.paymentRequired
            ? routes.bookingPayment(data.reference)
            : routes.bookingConfirmation(data.reference),
        ),
      );
    } catch {
      setSubmitError(dict.states.networkBody);
      track({ name: "booking_error", reason: "network" });
    } finally {
      setSubmitting(false);
    }
  };

  /* --------------------------------------------------------------- rendu */

  const stepLabels = [
    dict.booking.steps.activity,
    dict.booking.steps.date,
    dict.booking.steps.details,
    dict.booking.steps.summary,
  ];

  const currentId = STEPS[step];
  const questions = dict.booking.questions;
  const question = {
    activity: questions.activity,
    date: questions.date,
    participants: questions.participants,
    details: questions.details,
    summary: questions.summary,
  }[currentId];

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
      <div className="lg:col-span-7 xl:col-span-8">
        <BookingStepper
          steps={stepLabels}
          current={step}
          maxReached={maxReached}
          onJump={goTo}
          stepLabel={dict.booking.stepLabel}
          ofLabel={dict.booking.stepOf}
        />

        {/* Récapitulatif compact : sur mobile, la colonne latérale est en bas. */}
        <BookingSummary
          compact
          className="mt-6 lg:hidden"
          formula={formula}
          view={view}
          date={date}
          time={time}
          participants={participants}
          total={total}
          zone={zone}
        />

        <h2 className="mt-8 text-h2">{question}</h2>

        <div className="mt-6">
          {currentId === "activity" ? (
            <ActivityStep
              views={views}
              selected={activityId}
              formulaId={formulaId}
              onSelectFormula={(value) => {
                setFormulaId(value);
                setErrors({});
              }}
              onSelect={(id) => {
                setActivityId(id);
                setLoadingDays(true);
                const chosen = views.find((item) => item.activity.id === id);
                if (chosen) {
                  setFormulaId(cheapestFormulaId(chosen));
                  setParticipants(chosen.activity.minParticipants);
                  track({
                    name: "begin_booking",
                    activity: chosen.activity.slug,
                    source: "flow",
                  });
                }
                setDate(null);
                setTime(null);
                setErrors({});
              }}
              error={errors.activity ?? errors.formula}
            />
          ) : null}

          {currentId === "date" ? (
            <div className="space-y-6">
              <PlaceChoice
                atHome={atHome}
                zoneId={zoneId}
                address={homeAddress}
                errors={errors}
                onPlace={(home) => {
                  setAtHome(home);
                  // Le trajet change les horaires possibles : on rechoisit l'heure.
                  setTime(null);
                  setLoadingDays(true);
                  setErrors({});
                }}
                onZone={(value) => {
                  setZoneId(value);
                  setTime(null);
                  setLoadingDays(true);
                  setErrors({});
                }}
                onAddress={setHomeAddress}
              />
              {loadingDays ? (
                <>
                  <div className="h-72 rounded-lg border border-line bg-surface" />
                  <SlotsSkeleton />
                </>
              ) : availabilityError ? (
                <ErrorState
                  title={dict.availability.loadError}
                  body={dict.states.networkBody}
                  action={
                    <Button
                      variant="outline"
                      onClick={() => activityId && void loadAvailability(activityId)}
                    >
                      {dict.common.retry}
                    </Button>
                  }
                />
              ) : days ? (
                <>
                  <div>
                    <p className="mb-3 text-caption text-ink-muted">
                      {dict.booking.hints.date}
                    </p>
                    <DatePicker
                      days={days}
                      value={date}
                      onSelect={(value) => {
                        setDate(value);
                        setTime(null);
                        setErrors({});
                        if (view) {
                          track({
                            name: "select_date",
                            activity: view.activity.slug,
                            date: value,
                          });
                        }
                      }}
                    />
                    {errors.date ? (
                      <p role="alert" className="mt-2 text-caption text-status-cancelled">
                        {errors.date}
                      </p>
                    ) : null}
                  </div>

                  {selectedDay ? (
                    <div>
                      <h3 className="text-h3">{questions.time}</h3>
                      <p className="mt-1 mb-3 text-caption text-ink-muted">
                        {dict.booking.hints.time}
                      </p>
                      <TimeSlotGrid
                        slots={selectedDay.slots}
                        value={time}
                        onSelect={(value) => {
                          setTime(value);
                          setErrors({});
                        }}
                        requiredSeats={participants}
                      />
                      {errors.time ? (
                        <p
                          role="alert"
                          className="mt-2 text-caption text-status-cancelled"
                        >
                          {errors.time}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>
          ) : null}

          {currentId === "details" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={dict.booking.fields.firstName}
                autoComplete="given-name"
                required
                value={customer.firstName}
                error={errors.firstName}
                onChange={(event) =>
                  setCustomer({ ...customer, firstName: event.target.value })
                }
              />
              <Input
                label={dict.booking.fields.lastName}
                autoComplete="family-name"
                required
                value={customer.lastName}
                error={errors.lastName}
                onChange={(event) =>
                  setCustomer({ ...customer, lastName: event.target.value })
                }
              />
              <Input
                label={dict.booking.fields.email}
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                hint={dict.booking.fields.emailHint}
                value={customer.email}
                error={errors.email}
                onChange={(event) =>
                  setCustomer({ ...customer, email: event.target.value })
                }
              />
              <Input
                label={dict.booking.fields.phone}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                hint={dict.booking.fields.phoneHint}
                value={customer.phone}
                error={errors.phone}
                onChange={(event) =>
                  setCustomer({ ...customer, phone: event.target.value })
                }
              />
              <Input
                label={dict.booking.fields.country}
                autoComplete="country-name"
                required
                value={customer.country}
                error={errors.country}
                onChange={(event) =>
                  setCustomer({ ...customer, country: event.target.value })
                }
              />
              <Select
                label={dict.booking.fields.language}
                value={locale}
                onChange={() => undefined}
                options={[
                  { value: "fr", label: "Français" },
                  { value: "en", label: "English" },
                ]}
              />
              <Textarea
                className="sm:col-span-2"
                label={dict.booking.fields.notes}
                optionalLabel={dict.common.optional}
                placeholder={dict.booking.fields.notesPlaceholder}
                value={customer.notes}
                onChange={(event) =>
                  setCustomer({ ...customer, notes: event.target.value })
                }
              />
              {view?.activity.retwistAfterDays ? (
                <div className="sm:col-span-2">
                  <Checkbox
                    label={dict.booking.fields.reminderOptIn}
                    checked={customer.reminderOptIn}
                    onChange={(reminderOptIn) => setCustomer({ ...customer, reminderOptIn })}
                  />
                </div>
              ) : null}

              {/* Piège à robots — masqué visuellement et aux lecteurs d'écran. */}
              <div aria-hidden className="hidden">
                <label>
                  Website
                  <input
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(event) => setHoneypot(event.target.value)}
                  />
                </label>
              </div>

              <p className="text-caption text-ink-muted sm:col-span-2">
                {dict.booking.hints.details}
              </p>
            </div>
          ) : null}

          {currentId === "summary" ? (
            <div className="space-y-6">
              <BookingSummary
                formula={formula}
                view={view}
                date={date}
                time={time}
                participants={participants}
                total={total}
                zone={zone}
                deposit={onlineDeposit}
              />

              <Card className="p-5">
                <h3 className="text-h3">{questions.payment}</h3>
                <p className="mt-1 text-caption text-ink-muted">
                  {paymentMethods.some((method) => method.id !== "on_site")
                    ? dict.booking.hints.payment
                    : dict.booking.hints.paymentOnSite}
                </p>

                <ul className="mt-4 space-y-2">
                  {paymentMethods.map((method) => {
                    const labels: Record<PaymentMethodId, string> = {
                      on_site: dict.booking.payment.onSite,
                      wave: dict.booking.payment.wave,
                      orange_money: dict.booking.payment.orangeMoney,
                    };
                    const available: Record<PaymentMethodId, string> = {
                      on_site: dict.booking.payment.onSiteDescription,
                      wave: dict.booking.payment.waveDescription,
                      orange_money: dict.booking.payment.orangeMoneyDescription,
                    };
                    const description = method.available
                      ? available[method.id]
                      : dict.booking.payment.unavailableDescription;

                    /* Wave envoie la demande de paiement sur un mobile
                       sénégalais. Le dire ICI, avec le numéro déjà saisi,
                       évite au visiteur étranger de choisir un moyen qui sera
                       refusé à la validation. */
                    const phoneBlocked = phoneBlocks(method);
                    const selectable = method.available && !phoneBlocked;

                    return (
                      <li key={method.id}>
                        <label
                          className={cn(
                            "flex cursor-pointer items-start gap-3 rounded-md border p-4 transition-colors",
                            effectivePaymentMethod === method.id
                              ? "border-action-500 bg-action-50"
                              : "border-line-strong hover:border-clay-400",
                            !selectable &&
                              "cursor-not-allowed border-line bg-surface-muted/60 opacity-70",
                          )}
                        >
                          <input
                            type="radio"
                            name="payment"
                            className="mt-1 size-5 accent-action-500"
                            checked={effectivePaymentMethod === method.id}
                            disabled={!selectable}
                            onChange={() => {
                              setPaymentMethod(method.id);
                              track({
                                name: "select_payment_method",
                                method: method.id,
                              });
                            }}
                          />
                          <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="text-body font-semibold">
                                {labels[method.id]}
                              </span>
                              {!method.available ? (
                                <span className="rounded-full bg-sand-200 px-2 py-0.5 text-[0.6875rem] font-semibold text-sand-700">
                                  {dict.booking.payment.unavailable}
                                </span>
                              ) : null}
                            </span>
                            <span className="mt-1 block text-caption text-ink-muted">
                              {phoneBlocked
                                ? dict.booking.payment.phoneNotEligible
                                : description}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </Card>

              {submitError ? (
                <Alert tone="danger" title={dict.states.errorTitle}>
                  {submitError}
                </Alert>
              ) : null}

              <Button
                variant="action"
                size="lg"
                fullWidth
                disabled={submitting}
                onClick={() => void submit()}
              >
                {submitting
                  ? dict.booking.payment.submitting
                  : dict.booking.payment.submit}
              </Button>
            </div>
          ) : null}
        </div>

        {/* -------- Navigation -------- */}
        {currentId !== "summary" ? (
          <div className="mt-10 flex items-center justify-between gap-4 border-t border-line pt-6">
            <Button
              variant="ghost"
              onClick={() => goTo(Math.max(step - 1, 0))}
              disabled={step === 0}
            >
              {dict.common.previous}
            </Button>
            <Button variant="action" size="lg" onClick={goNext}>
              {dict.common.continue}
            </Button>
          </div>
        ) : (
          <div className="mt-8 border-t border-line pt-6">
            <Button variant="ghost" onClick={() => goTo(step - 1)}>
              {dict.common.previous}
            </Button>
          </div>
        )}
      </div>

      {/* -------- Colonne récapitulative (desktop) -------- */}
      <aside className="hidden lg:col-span-5 lg:block xl:col-span-4">
        <div className="sticky top-28 space-y-4">
          {view ? (
            <div className="overflow-hidden rounded-lg">
              <SmartImage
                media={view.activity.cover}
                ratio="16/9"
                sizes="(max-width: 1024px) 100vw, 33vw"
              />
            </div>
          ) : null}
          <BookingSummary
            formula={formula}
            view={view}
            date={date}
            time={time}
            participants={participants}
            total={total}
            zone={zone}
            deposit={onlineDeposit}
          />
          {total !== null ? (
            <p className="px-1 text-caption text-ink-muted">
              {formatPrice(total, locale)}
            </p>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

/** Formule la moins chère d'une activité — présélection par défaut. */
function cheapestFormulaId(view: ActivityView): string | null {
  const formulas = view.activity.formulas;
  if (formulas.length === 0) return null;
  return formulas.reduce((min, f) => (f.price < min.price ? f : min)).id;
}

function ActivityStep({
  views,
  selected,
  onSelect,
  formulaId,
  onSelectFormula,
  error,
}: {
  views: ActivityView[];
  selected: string | null;
  onSelect: (id: string) => void;
  formulaId: string | null;
  onSelectFormula: (id: string) => void;
  error?: string;
}) {
  const { dict, locale } = useI18n();
  const current = views.find((view) => view.activity.id === selected) ?? null;

  return (
    <div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {views.map((view) => {
          const active = selected === view.activity.id;
          const price = formatPrice(view.activity.pricing.amount, locale);

          return (
            <li key={view.activity.id}>
              <button
                type="button"
                onClick={() => onSelect(view.activity.id)}
                aria-pressed={active}
                className={cn(
                  "flex w-full gap-4 rounded-lg border p-3 text-left transition-[border-color,background-color,transform,box-shadow]",
                  active
                    ? "border-action-500 bg-action-50 shadow-[0_10px_28px_-16px_rgba(138, 100, 22,0.8)]"
                    : "border-line-strong bg-surface hover:-translate-y-0.5 hover:border-clay-400",
                )}
              >
                <div className="w-24 shrink-0 overflow-hidden rounded-md">
                  <SmartImage
                    media={view.activity.cover}
                    ratio="1/1"
                    sizes="96px"
                  />
                </div>
                <span className="min-w-0 flex-1">
                  <span className="block text-h3 text-[1.0625rem]">
                    {view.content.title}
                  </span>
                  <span className="mt-1 block line-clamp-2 text-caption text-ink-muted">
                    {view.content.shortDescription}
                  </span>
                  <span className="mt-2 block text-caption font-semibold text-deep-800">
                    {price
                      ? `${dict.common.from} ${price}`
                      : dict.common.priceOnRequest}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {/* -------- Formules de l'activité choisie -------- */}
      {current && current.activity.formulas.length > 0 ? (
        <div className="mt-8">
          <h3 className="text-h3">{dict.booking.questions.formula}</h3>
          <p className="mt-1 mb-3 text-caption text-ink-muted">
            {dict.booking.hints.formula}
          </p>

          <ul className="grid gap-2 sm:grid-cols-2">
            {current.activity.formulas.map((item) => {
              const active = formulaId === item.id;
              const duration = formatDuration(item.durationMinutes, {
                minutes: dict.common.minutes,
                hours: dict.common.hours,
              });

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelectFormula(item.id)}
                    aria-pressed={active}
                    className={cn(
                      "flex w-full items-center justify-between gap-4 rounded-md border px-4 py-3 text-left transition-[border-color,background-color,transform]",
                      active
                        ? "border-action-500 bg-action-50"
                        : "border-line-strong bg-surface hover:-translate-y-0.5 hover:border-clay-400",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block text-body font-semibold tabular-nums">
                        {duration}
                      </span>
                      {item.label ? (
                        <span className="block text-caption text-ink-muted">
                          {item.label}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-body font-semibold tabular-nums text-deep-800">
                        {formatPrice(item.price, locale)}
                      </span>
                      <span className="block text-caption text-ink-muted">
                        {unitLabel(item.unit, dict)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-3 text-caption text-status-cancelled">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */

/** Au salon ou à domicile : la zone fixe les frais et le trajet bloqué. */
function PlaceChoice({
  atHome,
  zoneId,
  address,
  errors,
  onPlace,
  onZone,
  onAddress,
}: {
  atHome: boolean;
  zoneId: string | null;
  address: string;
  errors: Record<string, string>;
  onPlace: (home: boolean) => void;
  onZone: (zoneId: string | null) => void;
  onAddress: (value: string) => void;
}) {
  const { dict, locale } = useI18n();
  const place = dict.booking.place;
  const options = [
    { home: false, label: place.salon, hint: place.salonHint },
    { home: true, label: place.home, hint: place.homeHint },
  ];

  return (
    <fieldset>
      <legend className="text-h3">{place.title}</legend>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <label
            key={option.label}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-md border p-4 transition-colors",
              atHome === option.home
                ? "border-action-500 bg-action-50"
                : "border-line-strong hover:border-clay-400",
            )}
          >
            <input
              type="radio"
              name="place"
              className="mt-1 size-5 accent-action-500"
              checked={atHome === option.home}
              onChange={() => onPlace(option.home)}
            />
            <span>
              <span className="block text-body font-semibold">{option.label}</span>
              <span className="mt-1 block text-caption text-ink-muted">{option.hint}</span>
            </span>
          </label>
        ))}
      </div>

      {atHome ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Select
            label={place.zone}
            value={zoneId ?? ""}
            error={errors.zone}
            onChange={(event) => onZone(event.target.value || null)}
            options={[
              { value: "", label: place.zonePlaceholder },
              ...homeZones.map((z) => ({
                value: z.id,
                label: `${z.label} (${z.hint}) · +${formatPrice(z.fee, locale)}`,
              })),
            ]}
          />
          <Input
            label={place.address}
            autoComplete="street-address"
            placeholder={place.addressPlaceholder}
            value={address}
            error={errors.address}
            onChange={(event) => onAddress(event.target.value)}
          />
          <p className="text-caption text-ink-muted sm:col-span-2">{place.travelHint}</p>
        </div>
      ) : null}
    </fieldset>
  );
}
