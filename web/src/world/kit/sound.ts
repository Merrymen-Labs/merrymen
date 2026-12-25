"use client";
/**
 * NO RECORDINGS: every sound is made here, at the moment something is touched.
 *
 * Off until the owner switches it on (the same key as before), never before a first touch, and never late: nothing is
 * planned on a sound engine that is not running, so a tap is heard now or not at all. More and less money sound the
 * same on purpose, and nothing is ever told by sound alone. `bell` is for a real trade that the chain has confirmed.
 */
import { useSyncExternalStore } from "react";
import { SOUND_KEY, readSoundOn, writeSoundOn } from "@/terminal/chime";
import { seedOf } from "./hand";

const store = () => globalThis.localStorage, heard = new Set<() => void>();
export const isSoundOn = () => readSoundOn(store);
/** Call it from the touch itself: that is the one moment a browser lets sound begin. False when the choice could not be kept. */
export function setSound(on: boolean): boolean { const kept = writeSoundOn(on, store); for (const f of [...heard]) f(); if (on) play("tick"); else hush(); return kept; }
function listen(f: () => void) { heard.add(f); const g = (e: StorageEvent) => { if (e.key === SOUND_KEY || e.key === null) f(); }; globalThis.window?.addEventListener?.("storage", g); return () => { heard.delete(f); globalThis.window?.removeEventListener?.("storage", g); }; }
export function useSound(): boolean { return useSyncExternalStore(listen, isSoundOn, () => false); }

let c: AudioContext | null = null, out: GainNode, noise: AudioBuffer;
const TOUCHES = ["pointerdown", "pointerup", "touchend", "click", "keydown", "mousedown", "mouseup"];
/** Has somebody touched the page yet? Without that a browser makes no sound, and a page that tries is a rude page. */
function touched(): boolean { const w = globalThis.window as (Window & { event?: Event }) | undefined, a = (globalThis.navigator as Navigator | undefined)?.userActivation; return a ? a.hasBeenActive : TOUCHES.includes(w?.event?.type ?? ""); }
function engine(): AudioContext | null {
  if (c) return c; const w = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }, Make = w.AudioContext ?? w.webkitAudioContext; if (!Make || !touched()) return null;
  try {
    c = new Make(); out = c.createGain(); out.gain.value = 0.42; const lim = c.createDynamicsCompressor(); out.connect(lim); lim.connect(c.destination);
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch { c = null; } return c;
}
export function forgetSoundForTest() { c = null; }

function env(t: number, a: number, peak: number, d: number) { const g = c!.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out); return g; }
function osc(type: OscillatorType, f0: number, f1: number, t: number, a: number, peak: number, d: number, via?: AudioNode) { const o = c!.createOscillator(), g = env(t, a, peak, d); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + d); if (via) { o.connect(via); via.connect(g); } else o.connect(g); o.start(t); o.stop(t + a + d + 0.05); return o; }
function hiss(t: number, dur: number, peak: number, f: number, q = 1, f1 = f, type: BiquadFilterType = "bandpass") { const s = c!.createBufferSource(), b = c!.createBiquadFilter(), g = env(t, Math.min(0.02, dur * 0.3), peak, dur); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); s.connect(b); b.connect(g); s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.05); }

/** What each thing sounds like. `k` is how hard, 0 to 1. */
const MADE = {
  tick: (t: number, k: number) => { osc("triangle", 1150 + k * 300, 700 + k * 180, t, 0.001, 0.12, 0.035); },
  clack: (t) => { osc("triangle", 430, 290, t, 0.001, 0.2, 0.05); hiss(t, 0.025, 0.2, 1900, 1.4); osc("triangle", 340, 240, t + 0.085, 0.001, 0.12, 0.05); hiss(t + 0.085, 0.02, 0.11, 1500, 1.4); },
  creak: (t, k) => { osc("sawtooth", 60 + k * 70, 64 + k * 76, t, 0.01, 0.03, 0.09); osc("sawtooth", 71 + k * 70, 78 + k * 76, t + 0.07, 0.01, 0.022, 0.07); },
  twang: (t, k) => {
    const f = 92 + k * 110, s = c!.createBufferSource(), d = c!.createDelay(0.05), back = c!.createGain(), lp = c!.createBiquadFilter(), g = env(t, 0.002, 0.5, 0.75); s.buffer = noise; d.delayTime.setValueAtTime(1 / f, t); d.delayTime.linearRampToValueAtTime(1 / (f * 0.94), t + 0.5); back.gain.value = 0.965; lp.type = "lowpass"; lp.frequency.value = 2600;
    s.connect(d); d.connect(lp); lp.connect(back); back.connect(d); lp.connect(g); s.start(t); s.stop(t + 0.012); setTimeout(() => { back.disconnect(); d.disconnect(); lp.disconnect(); }, 1300);
  },
  paper: (t) => { hiss(t, 0.13, 0.09, 2300, 0.7, 5200); hiss(t + 0.07, 0.09, 0.06, 4200, 0.9, 2600); },
  knock: (t) => { for (const [at, v] of [[0, 1], [0.12, 0.72]] as const) { osc("sine", 225, 118, t + at, 0.002, 0.4 * v, 0.08); hiss(t + at, 0.02, 0.2 * v, 1100, 1); } },
  stamp: (t) => { osc("sine", 150, 58, t, 0.002, 0.5, 0.13); hiss(t, 0.05, 0.26, 620, 0.8); hiss(t + 0.09, 0.05, 0.05, 3000, 1); },
  scratch: (t) => { hiss(t, 0.05 + Math.random() * 0.04, 0.09, 3600 + Math.random() * 1500, 3); },
  whoosh: (t) => { hiss(t, 0.42, 0.13, 380, 0.7, 1900); },
  bell: (t) => { [1, 2.01, 2.42, 3.02, 4.21].forEach((m, i) => osc("sine", 415 * m, 415 * m, t, 0.002, 0.24 / (i + 1), 1.7 / (1 + i * 0.5))); hiss(t, 0.02, 0.2, 5000, 1); },
  thud: (t) => { osc("sine", 190, 58, t, 0.003, 0.55, 0.2); hiss(t, 0.05, 0.3, 1400, 0.8); osc("triangle", 640, 610, t + 0.01, 0.002, 0.08, 0.3); },
  boots: (t) => { for (const [at, f] of [[0, 760], [0.17, 640]] as const) { hiss(t + at, 0.04, 0.09, f, 1); osc("sine", 120, 74, t + at, 0.002, 0.12, 0.05); } },
  wood: (t, k) => { osc("triangle", 780 + k * 260, 560 + k * 200, t, 0.001, 0.2, 0.055); hiss(t, 0.016, 0.12, 2300, 1.6); },
  dull: (t) => { osc("sine", 170, 108, t, 0.003, 0.2, 0.07); },
  leaf: (t) => { hiss(t, 0.12, 0.05, 5200, 0.8, 3300); hiss(t + 0.06, 0.1, 0.035, 6400, 1, 4000); },
  stone: (t) => { osc("triangle", 330, 212, t, 0.001, 0.2, 0.045); hiss(t, 0.02, 0.18, 3300, 2.2); },
  flint: (t) => { hiss(t, 0.022, 0.2, 6400, 3); hiss(t + 0.11, 0.026, 0.24, 5600, 3); for (let i = 0; i < 5; i++) hiss(t + 0.15 + Math.random() * 0.22, 0.014, 0.08, 3000 + Math.random() * 4000, 5); },
  rustle: (t) => { for (let i = 0; i < 3; i++) hiss(t + i * 0.055, 0.06, 0.07, 2600 + i * 700, 1.1, 3900 + i * 300); },
  snap: (t) => { osc("square", 980, 520, t, 0.001, 0.07, 0.016); hiss(t, 0.018, 0.2, 2900, 2); osc("triangle", 460, 400, t + 0.02, 0.001, 0.1, 0.05); },
  cloth: (t) => { hiss(t, 0.2, 0.08, 620, 0.6, 1500); hiss(t + 0.13, 0.08, 0.07, 1500, 0.8, 800); },
} satisfies Record<string, (t: number, k: number) => void>;
export type SoundName = keyof typeof MADE;

/** Makes the sound now, or not at all. True when it was made. It never throws. */
export function play(name: SoundName, k = 0.5): boolean {
  if (!isSoundOn()) return false; const x = engine(); if (!x) return false;
  const go = () => { try { MADE[name](x.currentTime, k); return true; } catch { return false; } };
  if (x.state === "running") return go();
  // The very first one waits the blink an engine needs to start. Later than that it would no longer belong to the touch.
  const asked = performance.now(); try { void x.resume().then(() => { if (x.state === "running" && performance.now() - asked < 180 && isSoundOn()) go(); }, () => undefined); } catch { /* it stays quiet */ } return false;
}

// ── a little voice ─────────────────────────────────────────────────────────
/** Words cut where a mouth would cut them: a short group of letters with one open sound in it. */
export function syllables(text: string): { at: number; len: number; rest: number; up: boolean }[] {
  const out: { at: number; len: number; rest: number; up: boolean }[] = [], asks = /[?？]\s*["”)]?\s*$/.test(text);
  for (const m of text.matchAll(/[\p{L}\p{M}\p{N}’']+/gu)) {
    const w = m[0], n = Math.max(1, Math.min(4, Math.round([...w].length / 3))), end = m.index + w.length, after = /^[.!?…。！？]/.test(text.slice(end)) ? 230 : /^[,;:、，]/.test(text.slice(end)) ? 130 : 34;
    for (let i = 0; i < n; i++) { const a = Math.floor((w.length * i) / n), b = Math.floor((w.length * (i + 1)) / n); out.push({ at: m.index + a, len: b - a, rest: i === n - 1 ? after : 0, up: false }); }
  }
  if (asks) for (const s of out.slice(-2)) s.up = true; return out;
}
let talking: (() => void) | null = null;
/** Stops the voice, whoever is talking. */
export function hush() { talking?.(); }
/**
 * A soft little voice that says nothing: one short round sound for each group of letters, its pitch from a seed, so
 * everybody keeps their own. The words themselves are always on the screen. `onSyllable` is told each group as it
 * comes, also when the sound is off, so a mouth and the letters can move with it. Returns the way to stop it.
 */
export function babble(text: string, o: { seed?: string | number; pitch?: number; pace?: number; onSyllable?: (at: number, len: number) => void; onEnd?: () => void } = {}): () => void {
  talking?.(); const list = syllables(text), seed = typeof o.seed === "number" ? o.seed : seedOf(o.seed ?? "robin"), base = o.pitch ?? 158 + (seed % 97) * 1.75, pace = (o.pace ?? 1) * (78 + (seed % 5) * 4); let i = 0, timer: ReturnType<typeof setTimeout> | undefined, over = false;
  const stop = () => { if (over) return; over = true; clearTimeout(timer); if (talking === stop) talking = null; };
  const next = () => {
    if (over) return; const s = list[i++]; if (!s) { stop(); o.onEnd?.(); return; }
    o.onSyllable?.(s.at, s.len);
    if (isSoundOn()) { const x = engine(); if (x?.state === "running") try { const f = base * (0.92 + ((seed * (i + 3) * 7) % 23) / 100 - (i / Math.max(8, list.length)) * 0.09 + (s.up ? 0.26 : 0)), b = x.createBiquadFilter(); b.type = "bandpass"; b.Q.value = 2.2; b.frequency.value = 520 + ((seed + i * 131) % 900); osc("sawtooth", f, f * (s.up ? 1.12 : 0.93), x.currentTime, 0.008, 0.13, 0.062, b); } catch { /* quiet */ } else if (x) void x.resume().catch(() => undefined); }
    timer = setTimeout(next, pace + s.rest);
  };
  talking = stop; timer = setTimeout(next, 0); return stop;
}
