"use client";

import { useId } from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Champs de formulaire du Design System.
 *
 * Chaque champ garantit, sans que l'appelant ait à y penser :
 *   - un <label> réellement associé (jamais un simple placeholder),
 *   - l'aide et l'erreur reliées par aria-describedby,
 *   - aria-invalid en cas d'erreur,
 *   - une hauteur de 48 px (cible tactile confortable),
 *   - une taille de police ≥ 16 px pour empêcher le zoom automatique iOS.
 */

const controlBase =
  "w-full rounded-md border bg-surface px-4 text-ink " +
  "placeholder:text-ink-muted/60 " +
  "transition-[border-color,box-shadow] duration-200 " +
  "disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-70";

const controlState = (invalid?: boolean) =>
  invalid
    ? "border-status-cancelled focus:border-status-cancelled"
    : "border-line-strong hover:border-clay-400 focus:border-action-500";

interface FieldShellProps {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  optionalLabel?: string;
  className?: string;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
}

export function Field({
  label,
  hint,
  error,
  required,
  optionalLabel,
  className,
  children,
}: FieldShellProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-caption font-semibold text-deep-700">
        {label}
        {!required && optionalLabel ? (
          <span className="ml-1.5 font-normal text-ink-muted">({optionalLabel})</span>
        ) : null}
      </label>

      {children({ id, describedBy, invalid: Boolean(error) })}

      {hint && !error ? (
        <p id={hintId} className="text-caption text-ink-muted">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="text-caption font-medium text-status-cancelled"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

type InputProps = Omit<ComponentPropsWithoutRef<"input">, "id" | "className"> & {
  label: string;
  hint?: string;
  error?: string;
  optionalLabel?: string;
  className?: string;
};

export function Input({
  label,
  hint,
  error,
  optionalLabel,
  className,
  required,
  ...props
}: InputProps) {
  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      required={required}
      optionalLabel={optionalLabel}
      className={className}
    >
      {({ id, describedBy, invalid }) => (
        <input
          id={id}
          required={required}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cn(controlBase, controlState(invalid), "h-12")}
          {...props}
        />
      )}
    </Field>
  );
}

type TextareaProps = Omit<ComponentPropsWithoutRef<"textarea">, "id" | "className"> & {
  label: string;
  hint?: string;
  error?: string;
  optionalLabel?: string;
  className?: string;
};

export function Textarea({
  label,
  hint,
  error,
  optionalLabel,
  className,
  required,
  rows = 4,
  ...props
}: TextareaProps) {
  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      required={required}
      optionalLabel={optionalLabel}
      className={className}
    >
      {({ id, describedBy, invalid }) => (
        <textarea
          id={id}
          rows={rows}
          required={required}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cn(controlBase, controlState(invalid), "py-3 leading-relaxed")}
          {...props}
        />
      )}
    </Field>
  );
}

type SelectProps = Omit<ComponentPropsWithoutRef<"select">, "id" | "className"> & {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  options: { value: string; label: string }[];
};

export function Select({
  label,
  hint,
  error,
  className,
  options,
  required,
  ...props
}: SelectProps) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {({ id, describedBy, invalid }) => (
        <div className="relative">
          <select
            id={id}
            required={required}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            className={cn(
              controlBase,
              controlState(invalid),
              "h-12 appearance-none pr-11",
            )}
            {...props}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <svg
            aria-hidden
            viewBox="0 0 20 20"
            className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-ink-muted"
          >
            <path
              d="M5 8l5 5 5-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}
    </Field>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  name,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  name?: string;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        name={name}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-5 shrink-0 cursor-pointer accent-action-500"
      />
      <label htmlFor={id} className="cursor-pointer text-body leading-snug">
        {label}
      </label>
    </div>
  );
}
