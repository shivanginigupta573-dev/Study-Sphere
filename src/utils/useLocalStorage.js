import { useEffect, useState } from "react";

export default function useLocalStorage(key, initial) {
  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Keep the in-memory state when storage is unavailable or full.
    }
  }, [key, state]);

  useEffect(() => {
    const readExternalValue = (event) => {
      if (event?.key && event.key !== key) return;
      try {
        const raw = localStorage.getItem(key);
        setState(raw ? JSON.parse(raw) : initial);
      } catch {
        setState(initial);
      }
    };

    window.addEventListener("storage", readExternalValue);
    window.addEventListener("study-sphere-data-updated", readExternalValue);
    return () => {
      window.removeEventListener("storage", readExternalValue);
      window.removeEventListener("study-sphere-data-updated", readExternalValue);
    };
  }, [key, initial]);

  return [state, setState];
}
