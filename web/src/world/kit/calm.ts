"use client";
/**
 * CALM: the phone asks for less motion, or the owner does. Then nothing travels and nothing swings; things only fade.
 * And DEAF: what has just been drawn takes no touch that was meant for what stood there before it.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

/** The owner's own switch, kept in this browser. Anything but "on" follows the phone. */
export const CALM_KEY = "merrymen.calm";
const ASK = "(prefers-reduced-motion: reduce)", heard = new Set<() => void>();
const own = () => { try { return globalThis.localStorage?.getItem(CALM_KEY) === "on"; } catch { return false; } };
const phone = () => { try { return globalThis.window?.matchMedia?.(ASK).matches ?? false; } catch { return false; } };
/** The stylesheet follows the same answer: this is how it hears of it. */
function show() { try { const on = read(), el = globalThis.document?.documentElement; if (el && on !== el.hasAttribute("data-calm")) el.toggleAttribute("data-calm", on); } catch { /* no page here */ } }
function listen(f: () => void) {
  heard.add(f); show(); let q: MediaQueryList | undefined; const g = () => { show(); f(); }; try { q = globalThis.window?.matchMedia?.(ASK); q?.addEventListener?.("change", g); } catch { /* an old browser */ }
  const other = (e: StorageEvent) => { if (e.key === CALM_KEY || e.key === null) { show(); f(); } }; globalThis.window?.addEventListener?.("storage", other);
  return () => { heard.delete(f); q?.removeEventListener?.("change", g); globalThis.window?.removeEventListener?.("storage", other); };
}
const read = () => own() || phone();
export function useCalm(): boolean { return useSyncExternalStore(listen, read, () => false); }
/** For drawing that is not React. */
export const isCalm = read;
/** True when the choice was kept; false when this browser would not take it. */
export function setCalm(on: boolean): boolean {
  let kept = false; try { const s = globalThis.localStorage; if (s) { if (on) s.setItem(CALM_KEY, "on"); else s.removeItem(CALM_KEY); kept = true; } } catch { /* a private window */ }
  show(); for (const f of [...heard]) f(); return kept;
}

/** A way of moving that is drawn point by point, `linear(…)`, came with iOS 17.2; a phone that does not know it refuses the whole movement. There the thing goes the `plain` way. */
export const curve = (drawn: string, plain: string): string => { try { return globalThis.CSS?.supports?.("transition-timing-function", drawn) ? drawn : plain; } catch { return plain; } };

let slow = 1;
/** A test that is about something else need not wait a second for every bow: 0 opens all ears at once, 1 is how it is. */
export function deafnessForTest(k: number) { slow = k; }

/** True for the first `ms` after a thing appeared, and again whenever `key` changes. */
export function useDeaf(asked: number, key: unknown = ""): boolean {
  const ms = asked * slow, [open, set] = useState<unknown>(ms > 0 ? undefined : { key });
  useEffect(() => { if (ms <= 0) { set({ key }); return; } const t = setTimeout(() => set({ key }), ms); return () => clearTimeout(t); }, [ms, key]);
  return ms > 0 && !(typeof open === "object" && open !== null && Object.is((open as { key: unknown }).key, key));
}
/** The same, for a part that asks at the moment it is touched and need not be drawn again when its ears open. */
export function useEars(asked: number, key: unknown = ""): RefObject<{ deaf: boolean }> {
  const ms = asked * slow, r = useRef<{ key: unknown; deaf: boolean }>({ key: r0, deaf: ms > 0 });
  if (!Object.is(r.current.key, key)) r.current = { key, deaf: ms > 0 };
  useEffect(() => { const it = r.current; if (!it.deaf) return; const t = setTimeout(() => { it.deaf = false; }, ms); return () => clearTimeout(t); }, [ms, key]);
  return r;
}
const r0 = {};
