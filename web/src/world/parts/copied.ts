"use client";
/** Copy one text, and say truthfully whether it was copied: an address that only seems to be on the clipboard sends money to the wrong place. */
import { useEffect, useState } from "react";

export type Copied = "" | "copied" | "notCopied";
export function useCopied(value: string): { is: Copied; copy: () => void } {
  const [is, set] = useState<Copied>(""); useEffect(() => set(""), [value]); useEffect(() => { if (!is) return; const t = setTimeout(() => set(""), is === "copied" ? 1600 : 12_000); return () => clearTimeout(t); }, [is]);
  const copy = async () => { try { if (!navigator.clipboard?.writeText) throw new Error("no clipboard here"); await navigator.clipboard.writeText(value); set("copied"); } catch { set("notCopied"); } };
  return { is, copy: () => void copy() };
}
