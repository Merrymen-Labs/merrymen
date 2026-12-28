"use client";
/**
 * WHETHER THERE IS A YARD, AND WHAT IT SAYS: the ways of trading coins, and the record of the futures exchange. Each is
 * asked for by itself, only while this place lies open, and at most once in five minutes. Where there is none, nobody asks
 * a second time in this visit. An answer that did not come leaves the last one standing, which says by itself how old it
 * is; if there never was one, there is no word for it either.
 */
import { useEffect, useSyncExternalStore } from "react";
import { readRecord, type RecordRead } from "./record-read";
import { readYard, type Read } from "./yard-read";

export type YardNow = Read | { state: "asking" };
export type RecordNow = RecordRead | { state: "asking" };
const AGAIN = 5 * 60_000;
function kept<T extends { state: string }>(url: string, read: (raw: unknown) => T | { state: "unread" }) {
  type Now = T | { state: "unread" } | { state: "asking" }; const ASKING: Now = { state: "asking" }; let now: Now = ASKING, askedAt = 0, busy = false;
  const ears = new Set<() => void>(), hear = (f: () => void) => { ears.add(f); return () => void ears.delete(f); }, tell = (next: Now) => { now = next; for (const f of [...ears]) f(); };
  return {
    /** Reads what is known, and asks for nothing. */
    use: (): Now => useSyncExternalStore(hear, () => now, () => ASKING),
    ask: async (): Promise<void> => {
      if (busy || now.state === "off" || (askedAt && Date.now() - askedAt < AGAIN)) return; busy = true; askedAt = Date.now(); let next: Now = { state: "unread" };
      try { const r = await fetch(url, { cache: "no-store" }); if (r.ok) next = read(await r.json()); } catch { /* unread */ } finally { busy = false; }
      if (next.state !== "unread" || now.state === "asking") tell(next);
    },
    forget: () => { now = ASKING; askedAt = 0; busy = false; },
  };
}
const ways = kept<Read>("/api/proving", readYard), record = kept<RecordRead>("/api/proving/record", readRecord);
export const useYard = (): YardNow => ways.use();
export const useRecord = (): RecordNow => record.use();
/** There is a yard as soon as one of the two answers. Null: not known yet. */
export const useAnyYard = (): boolean | null => { const a = useYard().state, b = useRecord().state; return a === "on" || b === "on" ? true : a === "asking" || b === "asking" ? null : false; };
/** For the place itself, as long as it is open. A page that nobody looks at does not ask; it does when it is looked at again. */
export function useAskYard(): void {
  useEffect(() => {
    const go = () => { if (!document.hidden) { void ways.ask(); void record.ask(); } }, t = setInterval(go, 20_000); go(); document.addEventListener("visibilitychange", go);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", go); };
  }, []);
}
/** For tests: as after a fresh load. */
export function forgetYard(): void { ways.forget(); record.forget(); }
