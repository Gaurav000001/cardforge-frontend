import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, MailCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";

import { useAuth } from "@/auth/auth-context";
import {
  ConfirmPasswordField,
  PasswordField,
} from "@/components/auth/password-fields";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/page-header";
import { apiErrorMessage } from "@/lib/api";
import { passwordSchema } from "@/lib/password";
import {
  requestSignup,
  resendSignupCode,
  verifySignupCode,
} from "@/lib/queries";

const schema = z
  .object({
    tenantName: z
      .string()
      .trim()
      .min(2, "Enter your company or vendor name.")
      .max(150),
    firstName: z.string().trim().min(1, "Enter your first name.").max(100),
    lastName: z.string().trim().max(100).optional(),
    email: z.string().trim().email("Enter a valid email address."),
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your password."),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

type FormValues = z.infer<typeof schema>;

export function SignupPage() {
  const { completeSignIn } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      tenantName: "",
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const password = watch("password");
  const confirmPassword = watch("confirmPassword");

  useEffect(() => {
    if (resendIn <= 0) {
      return;
    }

    const timer = window.setInterval(
      () => setResendIn((value) => Math.max(0, value - 1)),
      1000,
    );

    return () => window.clearInterval(timer);
  }, [resendIn]);

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    setNotice(null);

    try {
      const result = await requestSignup({
        tenantName: values.tenantName,
        firstName: values.firstName,
        lastName: values.lastName || undefined,
        email: values.email,
        password: values.password,
      });

      setPendingEmail(result.email);
      setResendIn(60);
    } catch (submitError) {
      setError(apiErrorMessage(submitError, "Unable to create your account."));
    }
  });

  const onVerify = async (event: FormEvent) => {
    event.preventDefault();

    if (!pendingEmail) {
      return;
    }

    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code from your email.");
      return;
    }

    setError(null);
    setVerifying(true);

    try {
      const result = await verifySignupCode(pendingEmail, code);

      await completeSignIn(result.accessToken);
      navigate("/", { replace: true });
    } catch (verifyError) {
      setError(apiErrorMessage(verifyError, "Unable to verify the code."));
    } finally {
      setVerifying(false);
    }
  };

  const onResend = async () => {
    if (!pendingEmail) {
      return;
    }

    setError(null);
    setNotice(null);
    setResending(true);

    try {
      await resendSignupCode(pendingEmail);
      setResendIn(60);
      setNotice("A new code has been sent to your email address.");
    } catch (resendError) {
      setError(apiErrorMessage(resendError, "Unable to resend the code."));
    } finally {
      setResending(false);
    }
  };

  if (pendingEmail) {
    return (
      <AuthLayout
        title="Verify your email"
        subtitle={`We sent a 6-digit code to ${pendingEmail}.`}
        footer={
          <button
            type="button"
            onClick={() => {
              setPendingEmail(null);
              setCode("");
              setError(null);
              setNotice(null);
            }}
            className="inline-flex items-center gap-1.5 font-medium text-indigo-600 hover:text-indigo-500"
          >
            <ArrowLeft className="h-4 w-4" />
            Use a different email
          </button>
        }
      >
        <form onSubmit={onVerify} className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
            <MailCheck className="mt-0.5 h-5 w-5 shrink-0" />
            <p>
              Enter the code below. It expires in 10 minutes. If you are
              running the backend with the console mailer, the code is printed
              in the backend terminal.
            </p>
          </div>

          {error && <Alert>{error}</Alert>}
          {notice && <Alert tone="success">{notice}</Alert>}

          <Field label="Verification code" htmlFor="code">
            <Input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className="text-center text-lg tracking-[0.45em]"
              placeholder="000000"
            />
          </Field>

          <Button
            type="submit"
            className="w-full"
            loading={verifying}
            disabled={code.length !== 6}
          >
            Verify and continue
          </Button>

          <div className="text-center text-sm text-slate-500">
            Didn&apos;t receive it?{" "}
            <button
              type="button"
              onClick={() => void onResend()}
              disabled={resendIn > 0 || resending}
              className="font-medium text-indigo-600 hover:text-indigo-500 disabled:text-slate-400"
            >
              {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
            </button>
          </div>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Set up your vendor workspace and start issuing cards."
      footer={
        <p className="text-slate-500">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-medium text-indigo-600 hover:text-indigo-500"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {error && <Alert>{error}</Alert>}

        <Field
          label="Company name"
          htmlFor="tenantName"
          error={errors.tenantName?.message}
          hint="This appears as your workspace name."
        >
          <Input
            id="tenantName"
            placeholder="Acme ID Solutions"
            autoComplete="organization"
            {...register("tenantName")}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="First name"
            htmlFor="firstName"
            error={errors.firstName?.message}
          >
            <Input
              id="firstName"
              autoComplete="given-name"
              {...register("firstName")}
            />
          </Field>

          <Field
            label="Last name"
            htmlFor="lastName"
            error={errors.lastName?.message}
          >
            <Input
              id="lastName"
              autoComplete="family-name"
              {...register("lastName")}
            />
          </Field>
        </div>

        <Field label="Email address" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            {...register("email")}
          />
        </Field>

        <PasswordField
          id="password"
          registration={register("password")}
          value={password}
          error={errors.password?.message}
        />

        <ConfirmPasswordField
          id="confirmPassword"
          registration={register("confirmPassword")}
          value={confirmPassword}
          password={password}
          error={errors.confirmPassword?.message}
        />

        <Button type="submit" className="w-full" loading={isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
