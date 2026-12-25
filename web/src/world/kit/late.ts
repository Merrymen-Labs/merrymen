"use client";
import { useEffect, useState } from "react";

/** How long something may be read before it is said that it takes long. Nobody should have to wonder whether the page has stopped. */
export const SLOW_MS = 6_000;
/** True once this has gone on for that long; from the start again when it begins anew. */
export function useLate(on = true, ms = SLOW_MS): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => { if (!on) return; const t = setTimeout(() => setLate(true), ms); return () => { clearTimeout(t); setLate(false); }; }, [on, ms]);
  return on && late;
}
