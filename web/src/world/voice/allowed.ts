"use client";
/**
 * MAY A SENTENCE BE SENT AWAY TO GET ITS VOICE? What was recorded needs nobody. Everything else goes through our server
 * (`/api/speak`) to the company that made the voices, and for that two must have said yes: whoever runs this server, and
 * the owner, who has read the company's name first. The owner's yes belongs to that name: another company asks anew.
 */
import { useEffect, useSyncExternalStore } from "react";
import { english } from "./small";

const KEY = "merrymen.speak", ASK_AGAIN_MS = 60_000;
type Can = { on: boolean; service: string | null };
let can: Can | null = null, asking: Promise<void> | null = null, askedAt = -Infinity, restsTill = -Infinity;
const ears = new Set<() => void>(), tellAll = () => { for (const f of [...ears]) f(); };
const agreedTo = (): string | null => { try { return globalThis.localStorage?.getItem(KEY) || null; } catch { return null; } };

/** What this server can do. Asked once; an answer that never came is asked for again, but not all the time. */
export function find(): Promise<void> {
  if (can || performance.now() - askedAt < ASK_AGAIN_MS) return asking ?? Promise.resolve(); askedAt = performance.now();
  return (asking = (async () => {
    try { const r = await fetch("/api/speak", { signal: AbortSignal.timeout(8_000) }), b = r.ok ? ((await r.json()) as (Partial<Can> & { why?: unknown }) | null) : null; if (b && typeof b.on === "boolean" && b.why !== "speak-resting" /* that passes */) { can = { on: b.on, service: typeof b.service === "string" ? b.service : null }; tellAll(); } } catch { /* not read: then nothing is sent */ } finally { asking = null; }
  })());
}
/** The owner has said yes to somebody, on another day perhaps. Only then is the server asked by itself. */
export const wanted = () => agreedTo() !== null;
export const mayLeave = () => english() && !!can?.on && can.service !== null && agreedTo() === can.service && performance.now() > restsTill;
/** The server, or the company behind it, has had enough for so long. */
export function restFor(seconds: number) { restsTill = Math.max(restsTill, performance.now() + seconds * 1000); }
/** False when this browser keeps nothing: then it stays off. */
export function agree(yes: boolean): boolean { try { if (yes && can?.service) localStorage.setItem(KEY, can.service); else localStorage.removeItem(KEY); } catch { /* a private window */ } tellAll(); return agreedTo() !== null; }

const hear = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; }, now = () => (english() && can?.on && can.service ? `${agreedTo() === can.service ? "+" : "-"}${can.service}` : "");
/** `service` is null where nobody could give a voice to a new sentence: then there is nothing to ask the owner. */
export function useAllowed(): { service: string | null; yes: boolean } { useEffect(() => { void find(); }, []); const s = useSyncExternalStore(hear, now, () => ""); return { service: s.slice(1) || null, yes: s[0] === "+" }; }
export function forgetAllowedForTest() { can = null; asking = null; askedAt = restsTill = -Infinity; ears.clear(); }
