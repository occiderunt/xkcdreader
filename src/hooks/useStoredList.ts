import { useEffect, useState } from "react";
import type { Dispatch, SetStateAction } from "react";

/**
 * A small localStorage-backed list. If storage is unavailable (for example in
 * a locked-down webview) the reader keeps working with in-memory state.
 */
export function useStoredList<T>(
  key: string,
): [T[], Dispatch<SetStateAction<T[]>>] {
  const [items, setItems] = useState<T[]>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) {
        return [];
      }
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(items));
    } catch {
      // Storage can be full or disabled. The current session still works.
    }
  }, [key, items]);

  return [items, setItems];
}
