import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { SearchSelect, type SelectOption } from "./select-menu";

/**
 * Toolbar that sits above a list: the search field takes its own row and the
 * filters / view switches move to a second row with compact widths.
 */
export function TableToolbar({
  search,
  filters,
  actions,
  className,
}: {
  search?: ReactNode;
  filters?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const hasBottomRow = Boolean(filters || actions);

  return (
    <div className={cn("border-b border-slate-200 px-5 py-4", className)}>
      {search && <div className="max-w-xl">{search}</div>}

      {hasBottomRow && (
        <div
          className={cn(
            "flex flex-wrap items-center gap-2",
            search ? "mt-3" : undefined,
          )}
        >
          {filters}
          {actions && (
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {actions}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Compact searchable dropdown for toolbars, capped on wider screens. */
export function FilterSelect({
  options,
  value,
  onChange,
  placeholder,
  ariaLabel,
  className,
}: {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <SearchSelect
      options={options}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      ariaLabel={ariaLabel}
      className={cn("w-full sm:w-52", className)}
    />
  );
}
