import { IdCard } from "lucide-react";
import type { ReactNode } from "react";

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-slate-900 p-10 text-white lg:flex">
        <div
          className="absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, #4f46e5 0, transparent 45%), radial-gradient(circle at 80% 70%, #0ea5e9 0, transparent 45%)",
          }}
        />
        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
            <IdCard className="h-5 w-5" />
          </div>
          <span className="text-lg font-semibold">CardForge</span>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-3xl font-semibold leading-tight">
            Issue professional ID cards for every organization you serve.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Manage organizations, people, memberships and card designs in one
            place. Print single cards or full A4 sheets with a consistent
            template.
          </p>
        </div>

        <p className="relative text-xs text-slate-400">
          © {new Date().getFullYear()} CardForge. All rights reserved.
        </p>
      </div>

      <div className="flex w-full flex-col justify-center px-4 py-10 sm:px-8 lg:w-1/2">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <IdCard className="h-5 w-5" />
            </div>
            <span className="text-base font-semibold text-slate-900">
              CardForge
            </span>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
          )}

          <div className="mt-7">{children}</div>

          {footer && <div className="mt-6 text-sm">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
