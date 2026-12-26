"use client";
/**
 * WHETHER THERE IS A YARD, AND WHAT IT SAYS. It is asked for only while this place lies open, and at most once in five
 * minutes. Where there is none, nobody asks a second time in this visit. An answer that did not come leaves the last one
 * standing, which says by itself how old it is; if there never was one, there is no word for it either.
 */
import { useEffect, useSyncExternalStore } from "react";
import { readYard, type Read } from "./yard-read";

export type YardNow = Read | { state: "asking" };
const ASKING: YardNow = { state: "asking" }, AGAIN = 5 * 60_000;
let now: YardNow = ASKING, askedAt = 0, busy = false;
const ears = new Set<() => void>(), hear = (f: () => void) => { ears.add(f); return () => void ears.delete(f); }, tell = (next: YardNow) => { now = next; for (const f of [...ears]) f(); };

async function ask(): Promise<void> {
  if (busy || now.state === "off" || (askedAt && Date.now() - askedAt < AGAIN)) return; busy = true; askedAt = Date.now(); let next: Read = { state: "unread" };
  try { const r = await fetch("/api/proving", { cache: "no-store" }); if (r.ok) next = readYard(await r.json()); } catch { /* unread */ } finally { busy = false; }
  if (next.state !== "unread" || now.state === "asking") tell(next);
}
/** Reads what is known, and asks for nothing. */
export const useYard = (): YardNow => useSyncExternalStore(hear, () => now, () => ASKING);
/** For the place itself, as long as it is open. A page that nobody looks at does not ask; it does when it is looked at again. */
export function useAskYard(): void {
  useEffect(() => {
    const go = () => { if (!document.hidden) void ask(); }, t = setInterval(go, 20_000); go(); document.addEventListener("visibilitychange", go);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", go); };
  }, []);
}
/** For tests: as after a fresh load. */
export function forgetYard(): void { now = ASKING; askedAt = 0; busy = false; }
