import { useEffect, useRef, useState } from "react";

export function useAutosave<T>(
  value: T,
  onSave: (val: T) => Promise<void>,
  delay = 800,
  enabled = true
) {
  const [status, setStatus] = useState<"Saved" | "Saving..." | "Error">("Saved");
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (!enabled) return;
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    setStatus("Saving...");
    const timer = setTimeout(async () => {
      try {
        await onSave(value);
        setStatus("Saved");
      } catch {
        setStatus("Error");
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [value, delay, enabled, onSave]);

  return status;
}
