import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export interface PasswordRule {
  id: string;
  /** Text shown in the live checklist under the password field. */
  label: string;
  /** Validation message used when the rule is not met. */
  message: string;
  test: (value: string) => boolean;
}

/**
 * Mirrors `cardforge-backend/src/modules/auth/password-policy.ts`, which is the
 * authoritative check. The frontend keeps its own copy so forms can validate
 * without a round trip and render the checklist; both lists must stay identical.
 */
export const PASSWORD_RULES: readonly PasswordRule[] = [
  {
    id: "length",
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    message: `Use at least ${PASSWORD_MIN_LENGTH} characters.`,
    test: (value) => value.length >= PASSWORD_MIN_LENGTH,
  },
  {
    id: "lowercase",
    label: "One lowercase letter",
    message: "Include at least one lowercase letter.",
    test: (value) => /[a-z]/.test(value),
  },
  {
    id: "uppercase",
    label: "One uppercase letter",
    message: "Include at least one uppercase letter.",
    test: (value) => /[A-Z]/.test(value),
  },
  {
    id: "number",
    label: "One number",
    message: "Include at least one number.",
    test: (value) => /[0-9]/.test(value),
  },
  {
    id: "special",
    label: "One special character",
    message: "Include at least one special character.",
    test: (value) => /[^A-Za-z0-9\s]/.test(value),
  },
];

export function isPasswordValid(value: string): boolean {
  return (
    value.length <= PASSWORD_MAX_LENGTH &&
    PASSWORD_RULES.every((rule) => rule.test(value))
  );
}

export const passwordSchema = z
  .string()
  .max(
    PASSWORD_MAX_LENGTH,
    `Use at most ${PASSWORD_MAX_LENGTH} characters.`,
  )
  .superRefine((value, ctx) => {
    const unmet = PASSWORD_RULES.filter((rule) => !rule.test(value));

    if (unmet.length === 0) {
      return;
    }

    // A short password already fails the first rule; reporting every character
    // class on top of that hides the message the user needs to act on.
    const reported =
      value.length < PASSWORD_MIN_LENGTH ? unmet.slice(0, 1) : unmet;

    for (const rule of reported) {
      ctx.addIssue({ code: "custom", message: rule.message });
    }
  });
