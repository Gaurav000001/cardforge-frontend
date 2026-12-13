import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { titleCase } from "@/lib/format";

type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warning: "bg-amber-50 text-amber-700 ring-amber-200",
  danger: "bg-rose-50 text-rose-700 ring-rose-200",
  info: "bg-indigo-50 text-indigo-700 ring-indigo-200",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const tone: BadgeTone =
    status === "active" || status === "published"
      ? "success"
      : status === "draft"
        ? "info"
        : status === "inactive" || status === "revoked"
          ? "danger"
          : status === "replaced" || status === "expired"
            ? "warning"
            : "neutral";

  return <Badge tone={tone}>{titleCase(status)}</Badge>;
}

export function RoleBadge({ role }: { role: string }) {
  const tone: BadgeTone =
    role === "owner" ? "info" : role === "admin" ? "warning" : "neutral";

  return <Badge tone={tone}>{titleCase(role)}</Badge>;
}
