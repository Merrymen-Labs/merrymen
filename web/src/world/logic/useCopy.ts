"use client";

/** Copy one text, and say so for a moment. A blocked clipboard says nothing: the text stays selectable. */
import { useState } from "react";

export function useCopy(value: string) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 1200);
    } catch {
      /* clipboard blocked — user can select manually */
    }
  };
  return { done, copy };
}
