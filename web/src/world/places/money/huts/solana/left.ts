"use client";
/** HOW LONG A PRICE STILL HOLDS. It only counts for the eye: whether it holds is asked of the desk, and never waits for this. */
import { useEffect, useState } from "react";

/** Milliseconds until then, or null where nothing runs out. */
export function useLeft(deadline: number | null): number | null {
  const [, beat] = useState(0);
  useEffect(() => { if (deadline === null || deadline <= Date.now()) return; const t = setInterval(() => { beat((n) => n + 1); if (Date.now() >= deadline) clearInterval(t); }, 500); return () => clearInterval(t); }, [deadline]);
  return deadline === null ? null : Math.max(0, deadline - Date.now());
}
