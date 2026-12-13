import { LayoutGrid, List } from "lucide-react";

import { cn } from "@/lib/cn";

export type ViewMode = "grid" | "table";

/** Segmented control that switches between card thumbnails and a table. */
export function ViewToggle({
  value,
  onChange,
}: {
  value: ViewMode;
  onChange: (value: ViewMode) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Choose how to display records"
      className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
    >
      <button
        type="button"
        onClick={() => onChange("grid")}
        aria-pressed={value === "grid"}
        title="Visual view"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition",
          value === "grid"
            ? "bg-white text-slate-900 shadow-sm"
            : "text-slate-500 hover:text-slate-800",
        )}
      >
        <LayoutGrid className="h-4 w-4" />
        <span className="hidden sm:inline">Visual</span>
      </button>
      <button
        type="button"
        onClick={() => onChange("table")}
        aria-pressed={value === "table"}
        title="Table view"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition",
          value === "table"
            ? "bg-white text-slate-900 shadow-sm"
            : "text-slate-500 hover:text-slate-800",
        )}
      >
        <List className="h-4 w-4" />
        <span className="hidden sm:inline">Table</span>
      </button>
    </div>
  );
}
