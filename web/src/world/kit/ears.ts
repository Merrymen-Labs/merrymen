"use client";
/**
 * WHETHER ANYTHING MAY SOUND, and the one sound engine of the page. Off until the owner switches it on (the same key as
 * before), and never before a first touch: a browser makes no sound until then, and a page that tries is a rude page.
 */
import { useSyncExternalStore } from "react";

const SOUND_KEY = "merrymen.sound", heard = new Set<() => void>();
/** In a private window, where data of sites is blocked and in some previews a browser throws instead of answering. Then it is as if nothing had been chosen. */
function stored<T>(f: (s: Storage) => T, none: T): T { try { const s = globalThis.localStorage as Storage | undefined; return s ? f(s) : none; } catch { return none; } }
/** Only an explicit yes is one. */
export const isSoundOn = () => stored((s) => s.getItem(SOUND_KEY) === "on", false);
/** False when the choice could not be kept. */
export function keepSound(on: boolean): boolean { const kept = stored((s) => { if (on) s.setItem(SOUND_KEY, "on"); else s.removeItem(SOUND_KEY); return true; }, false); for (const f of [...heard]) f(); return kept; }
export function onSoundChange(f: () => void) { if (!heard.size) heed("addEventListener"); heard.add(f); const g = (e: StorageEvent) => { if (e.key === SOUND_KEY || e.key === null) f(); }; globalThis.window?.addEventListener?.("storage", g); return () => { heard.delete(f); if (!heard.size) heed("removeEventListener"); globalThis.window?.removeEventListener?.("storage", g); }; }
export function useSound(): boolean { return useSyncExternalStore(onSoundChange, isSoundOn, () => false); }

const GESTURES = ["pointerdown", "pointerup", "touchend", "click", "keydown"], TOUCHES = [...GESTURES, "mousedown", "mouseup"], LOUD = 0.42, SOFT = 0.24;
/**
 * Every touch and every key starts the engine, or starts it again: on a phone a finger that goes down is not yet allowed
 * to, only one that goes up is, and a phone that was in a pocket puts it to sleep. So no attempt is the last one. It
 * listens on the way down, so that a control which keeps its click to itself counts too. With sound off nothing starts.
 */
const rouse = () => { if (!isSoundOn()) return; const x = engine(); if (x && x.state !== "running") try { void x.resume().catch(() => undefined); } catch { /* the next one may */ } };
function heed(how: "addEventListener" | "removeEventListener") { for (const k of GESTURES) globalThis.document?.[how]?.(k, rouse, { capture: true, passive: true }); }
function touched(): boolean { const w = globalThis.window as (Window & { event?: Event }) | undefined, a = (globalThis.navigator as Navigator | undefined)?.userActivation; return a ? a.hasBeenActive : TOUCHES.includes(w?.event?.type ?? ""); }
let c: AudioContext | null = null, out: GainNode | null = null;
/** The engine, from the first touch on. It may still be asleep. */
export function engine(): AudioContext | null {
  if (c) return c; const w = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }, Make = w.AudioContext ?? w.webkitAudioContext; if (!Make || !touched()) return null;
  try { c = new Make(); out = c.createGain(); out.gain.value = LOUD; const lim = c.createDynamicsCompressor(); out.connect(lim); lim.connect(c.destination); } catch { c = null; } return c;
}
/** Where the sounds that are made go, and the evening. Voices go past it. */
export const made = (): GainNode => out!;
/** While somebody speaks, everything else is quieter. */
export function softer(on: boolean) { if (!c || !out) return; try { const t = c.currentTime; out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(on ? SOFT : LOUD, t + (on ? 0.08 : 0.4)); } catch { /* then it stays as it is */ } }
export function forgetEngineForTest() { c = null; out = null; }
