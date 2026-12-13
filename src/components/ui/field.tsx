import {
  Children,
  Fragment,
  isValidElement,
  type ChangeEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

import { cn } from "@/lib/cn";
import { SearchSelect, type SelectOption } from "./select-menu";

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium text-slate-700"
      >
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-rose-600">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

const controlClasses =
  "block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-500";

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(controlClasses, className)} {...props} />;
}

function flattenLabel(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") {
    return "";
  }

  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }

  if (Array.isArray(node)) {
    return node.map(flattenLabel).join("");
  }

  if (isValidElement<{ children?: ReactNode }>(node)) {
    return flattenLabel(node.props.children);
  }

  return "";
}

/** Turns the `<option>` children of a select into menu options. */
function collectOptions(children: ReactNode): SelectOption[] {
  const options: SelectOption[] = [];

  const walk = (nodes: ReactNode) => {
    Children.forEach(nodes, (child) => {
      if (!isValidElement(child)) {
        return;
      }

      if (child.type === Fragment) {
        walk((child.props as { children?: ReactNode }).children);
        return;
      }

      if (child.type === "option") {
        const props = child.props as {
          value?: unknown;
          children?: ReactNode;
          disabled?: boolean;
        };
        const label = flattenLabel(props.children) || String(props.value ?? "");

        options.push({
          value: props.value === undefined ? label : String(props.value),
          label,
          disabled: props.disabled,
        });
        return;
      }

      walk((child.props as { children?: ReactNode }).children);
    });
  };

  walk(children);

  return options;
}

export function Select({
  className,
  children,
  value,
  onChange,
  disabled,
  id,
  name,
  "aria-label": ariaLabel,
}: SelectHTMLAttributes<HTMLSelectElement>) {
  const options = collectOptions(children);

  return (
    <SearchSelect
      id={id}
      options={options}
      value={value === undefined ? "" : String(value)}
      disabled={disabled}
      ariaLabel={ariaLabel}
      className={className}
      onChange={(next) => {
        onChange?.({
          target: { value: next, name },
          currentTarget: { value: next, name },
        } as ChangeEvent<HTMLSelectElement>);
      }}
    />
  );
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(controlClasses, "min-h-24 resize-y", className)}
      {...props}
    />
  );
}

export function Checkbox({
  label,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-2 text-sm text-slate-700",
        className,
      )}
    >
      <input
        type="checkbox"
        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        {...props}
      />
      {label}
    </label>
  );
}
