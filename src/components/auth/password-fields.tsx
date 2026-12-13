import { Circle, CircleCheck, CircleX } from "lucide-react";
import { useId } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

import { Field } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { cn } from "@/lib/cn";
import { PASSWORD_RULES } from "@/lib/password";

/**
 * Live checklist for the password policy. Matched rules turn green with a
 * check icon; the rest stay muted so the user can see what is still missing.
 */
export function PasswordRequirements({
  value,
  id,
}: {
  value: string;
  id?: string;
}) {
  return (
    <ul id={id} className="space-y-1 pt-0.5" aria-live="polite">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(value);

        return (
          <li
            key={rule.id}
            className={cn(
              "flex items-center gap-1.5 text-xs",
              met ? "text-emerald-600" : "text-slate-500",
            )}
          >
            {met ? (
              <CircleCheck
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <Circle
                className="h-3.5 w-3.5 shrink-0 text-slate-300"
                aria-hidden="true"
              />
            )}
            {rule.label}
          </li>
        );
      })}
    </ul>
  );
}

/** Password input with the policy checklist underneath it. */
export function PasswordField({
  id,
  label = "Password",
  registration,
  value,
  error,
}: {
  id: string;
  label?: string;
  registration: UseFormRegisterReturn;
  value: string;
  error?: string;
}) {
  const requirementsId = useId();

  return (
    <Field label={label} htmlFor={id} error={error}>
      <PasswordInput
        id={id}
        autoComplete="new-password"
        aria-describedby={requirementsId}
        {...registration}
      />
      <PasswordRequirements id={requirementsId} value={value} />
    </Field>
  );
}

/** Confirmation input that reports live whether the two passwords match. */
export function ConfirmPasswordField({
  id,
  label = "Confirm password",
  registration,
  value,
  password,
  error,
}: {
  id: string;
  label?: string;
  registration: UseFormRegisterReturn;
  value: string;
  password: string;
  error?: string;
}) {
  const matchId = useId();
  const matches = value === password;
  const showMatch = value.length > 0 && !error;

  return (
    <Field label={label} htmlFor={id} error={error}>
      <PasswordInput
        id={id}
        autoComplete="new-password"
        aria-describedby={showMatch ? matchId : undefined}
        {...registration}
      />
      {showMatch && (
        <p
          id={matchId}
          aria-live="polite"
          className={cn(
            "flex items-center gap-1.5 text-xs",
            matches ? "text-emerald-600" : "text-rose-600",
          )}
        >
          {matches ? (
            <CircleCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <CircleX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          {matches ? "Passwords match." : "Passwords do not match."}
        </p>
      )}
    </Field>
  );
}
