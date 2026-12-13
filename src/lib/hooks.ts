import { useEffect, useState } from "react";

export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebounced(value), delayMs);

    return () => window.clearTimeout(timeout);
  }, [value, delayMs]);

  return debounced;
}

/**
 * Remembers a small UI preference (for example grid vs table) across reloads.
 * Storage failures are ignored so private browsing modes keep working.
 */
export function useStoredPreference<T extends string>(
  key: string,
  initial: T,
): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      return (window.localStorage.getItem(key) as T | null) ?? initial;
    } catch {
      return initial;
    }
  });

  const update = (next: T) => {
    setValue(next);

    try {
      window.localStorage.setItem(key, next);
    } catch {
      // Preference is not worth surfacing an error for.
    }
  };

  return [value, update];
}
