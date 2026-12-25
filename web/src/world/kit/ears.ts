"use client";
/**
 * WHETHER ANYTHING MAY SOUND, and the one sound engine of the page. Off until the owner switches it on (the same key as
 * before), and never before a first touch: a browser makes no sound until then, and a page that tries is a rude page.
 */
import { useSyncExternalStore } from "react";
import { SOUND_KEY, readSoundOn, writeSoundOn } from "@/terminal/chime";

const store = () => globalThis.localStorage, heard = new Set<() => void>();
export const isSoundOn = () => readSoundOn(store);
/** False when the choice could not be kept. */
export function keepSound(on: boolean): boolean { const kept = writeSoundOn(on, store); for (const f of [...heard]) f(); return kept; }
export function onSoundChange(f: () => void) { heard.add(f); const g = (e: StorageEvent) => { if (e.key === SOUND_KEY || e.key === null) f(); }; globalThis.window?.addEventListener?.("storage", g); return () => { heard.delete(f); globalThis.window?.removeEventListener?.("storage", g); }; }
export function useSound(): boolean { return useSyncExternalStore(onSoundChange, isSoundOn, () => false); }

const TOUCHES = ["pointerdown", "pointerup", "touchend", "click", "keydown", "mousedown", "mouseup"], LOUD = 0.42, SOFT = 0.24;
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
