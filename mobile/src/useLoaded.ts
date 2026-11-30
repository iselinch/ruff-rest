import { useEffect, useState } from "react";

/** Loads once, and again when `key` changes. Null until the first answer. */
export function useLoaded<T>(load: () => Promise<T>, key = ""): T | null {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    let current = true;
    load().then((loaded) => {
      if (current) setValue(loaded);
    });
    return () => {
      current = false;
    };
    // `key` says when to load again; `load` is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return value;
}
