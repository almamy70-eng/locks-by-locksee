"use client";

import { useActionState, useState } from "react";
import {
  cancelMfaAction,
  loginAction,
  verifyCodeAction,
} from "@/features/admin/actions";

/**
 * Connexion à l'administration, en une ou deux étapes.
 *
 * Le mot de passe ne transite jamais par du JavaScript applicatif : le
 * formulaire poste vers une Server Action, qui vérifie à temps constant et pose
 * un cookie httpOnly. Rien n'est stocké côté navigateur.
 *
 * Si la double authentification est activée pour le rôle, un second écran
 * demande le code de l'application d'authentification. `initialStep` permet
 * d'y revenir directement après un rechargement de la page.
 */
export function LoginForm({ initialStep = "password" }: { initialStep?: "password" | "code" }) {
  const [step, setStep] = useState(initialStep);
  return step === "code" ? (
    <CodeForm onExpired={() => setStep("password")} />
  ) : (
    <PasswordForm onCode={() => setStep("code")} />
  );
}

const inputClass =
  "h-12 w-full rounded-md border border-line-strong bg-surface px-4 transition-colors focus:border-action-500";
const buttonClass =
  "h-12 w-full rounded-full bg-deep-800 text-button font-semibold text-shell transition-colors hover:bg-deep-700 disabled:opacity-60";

function ErrorLine({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-caption font-medium text-status-cancelled">
      {message}
    </p>
  );
}

function PasswordForm({ onCode }: { onCode: () => void }) {
  const [state, formAction, pending] = useActionState(
    async (prev: { error?: string; step?: "code" } | undefined, data: FormData) => {
      const next = await loginAction(prev, data);
      if (next.step === "code") onCode();
      return next;
    },
    {},
  );

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="admin-password" className="text-caption font-semibold text-deep-700">
          Mot de passe
        </label>
        <input
          id="admin-password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          autoFocus
          aria-invalid={state?.error ? true : undefined}
          aria-describedby={state?.error ? "admin-password-error" : undefined}
          className={inputClass}
        />
      </div>

      <ErrorLine id="admin-password-error" message={state?.error} />

      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}

function CodeForm({ onExpired }: { onExpired: () => void }) {
  const [state, formAction, pending] = useActionState(
    async (prev: { error?: string } | undefined, data: FormData) => {
      const next = await verifyCodeAction(prev, data);
      if (next.expired) onExpired();
      return next;
    },
    {},
  );

  return (
    <div className="mt-6 space-y-4">
      <form action={formAction} className="space-y-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="admin-code" className="text-caption font-semibold text-deep-700">
            Code de vérification
          </label>
          <p className="text-caption text-ink-muted">
            Ouvrez votre application d&apos;authentification et saisissez le code à six
            chiffres affiché pour Locks By Locksee.
          </p>
          <input
            id="admin-code"
            name="code"
            type="text"
            inputMode="numeric"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            required
            autoComplete="one-time-code"
            autoFocus
            aria-invalid={state?.error ? true : undefined}
            aria-describedby={state?.error ? "admin-code-error" : undefined}
            className={`${inputClass} text-center font-mono text-lg tracking-[0.4em]`}
          />
        </div>

        <ErrorLine id="admin-code-error" message={state?.error} />

        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Vérification…" : "Valider"}
        </button>
      </form>

      <form action={cancelMfaAction} className="text-center">
        <button
          type="submit"
          className="text-caption text-ink-muted underline underline-offset-2 hover:text-deep-700"
        >
          Revenir au mot de passe
        </button>
      </form>
    </div>
  );
}
