import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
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
import { Spinner } from "@/components/ui/spinner";
import { apiErrorMessage } from "@/lib/api";
import { titleCase } from "@/lib/format";
import { passwordSchema } from "@/lib/password";
import { acceptInvite, fetchInvitePreview } from "@/lib/queries";

const schema = z
  .object({
    firstName: z.string().trim().min(1, "Enter your first name.").max(100),
    lastName: z.string().trim().max(100).optional(),
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your password."),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

type FormValues = z.infer<typeof schema>;

export function AcceptInvitePage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const navigate = useNavigate();
  const { completeSignIn } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const preview = useQuery({
    queryKey: ["invite-preview", token],
    queryFn: () => fetchInvitePreview(token),
    enabled: token.length >= 20,
    retry: false,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: "",
      lastName: "",
      password: "",
      confirmPassword: "",
    },
  });

  const password = watch("password");
  const confirmPassword = watch("confirmPassword");

  useEffect(() => {
    if (preview.data) {
      reset({
        firstName: preview.data.firstName ?? "",
        lastName: preview.data.lastName ?? "",
        password: "",
        confirmPassword: "",
      });
    }
  }, [preview.data, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setError(null);

    try {
      const result = await acceptInvite({
        token,
        firstName: values.firstName,
        lastName: values.lastName || undefined,
        password: values.password,
      });

      await completeSignIn(result.accessToken);
      navigate("/", { replace: true });
    } catch (submitError) {
      setError(apiErrorMessage(submitError, "Unable to accept the invitation."));
    }
  });

  if (!token) {
    return (
      <AuthLayout title="Invitation link incomplete">
        <Alert>
          This invitation link is missing its token. Ask your administrator to
          send a new invitation.
        </Alert>
        <p className="mt-4 text-sm text-slate-500">
          <Link
            to="/login"
            className="font-medium text-indigo-600 hover:text-indigo-500"
          >
            Go to sign in
          </Link>
        </p>
      </AuthLayout>
    );
  }

  if (preview.isLoading) {
    return (
      <AuthLayout title="Checking invitation">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <Spinner className="text-indigo-600" />
          Validating your invitation…
        </div>
      </AuthLayout>
    );
  }

  if (preview.isError || !preview.data) {
    return (
      <AuthLayout title="Invitation unavailable">
        <Alert>
          {apiErrorMessage(
            preview.error,
            "This invitation is invalid or has expired.",
          )}
        </Alert>
        <p className="mt-4 text-sm text-slate-500">
          <Link
            to="/login"
            className="font-medium text-indigo-600 hover:text-indigo-500"
          >
            Go to sign in
          </Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={`Join ${preview.data.tenantName}`}
      subtitle={`You have been invited as ${titleCase(preview.data.role)}.`}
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
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <p className="text-slate-500">Invitation sent to</p>
          <p className="mt-0.5 font-medium text-slate-900">
            {preview.data.email}
          </p>
        </div>

        {error && <Alert>{error}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="First name"
            htmlFor="firstName"
            error={errors.firstName?.message}
          >
            <Input id="firstName" autoComplete="given-name" {...register("firstName")} />
          </Field>

          <Field
            label="Last name"
            htmlFor="lastName"
            error={errors.lastName?.message}
          >
            <Input id="lastName" autoComplete="family-name" {...register("lastName")} />
          </Field>
        </div>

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
          Accept invitation
        </Button>
      </form>
    </AuthLayout>
  );
}
