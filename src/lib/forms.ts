import type { AddressInput } from "@/types/api";

/**
 * Multipart forms only carry strings. Objects are JSON encoded and empty values
 * are dropped so the server sees the same payload as a JSON request.
 */
export function appendFormValue(
  form: FormData,
  key: string,
  value: unknown,
): void {
  if (value === undefined || value === null || value === "") {
    return;
  }

  if (typeof value === "object") {
    form.append(key, JSON.stringify(value));
    return;
  }

  form.append(key, String(value));
}

export function buildFormData(
  fields: Record<string, unknown>,
  file?: { field: string; file: File | null },
): FormData {
  const form = new FormData();

  for (const [key, value] of Object.entries(fields)) {
    appendFormValue(form, key, value);
  }

  if (file?.file) {
    form.append(file.field, file.file);
  }

  return form;
}

/** Removes blank address fields so `{}` becomes `undefined`. */
export function compactAddress(
  address: AddressInput,
): AddressInput | undefined {
  const entries = Object.entries(address).filter(
    ([, value]) => value !== undefined && value !== null && value !== "",
  );

  if (entries.length === 0) {
    return undefined;
  }

  return Object.fromEntries(entries) as AddressInput;
}
