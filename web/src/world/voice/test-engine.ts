/**
 * A SOUND ENGINE FOR TESTS. It makes no sound, but its clock runs, it is as strict as a real one about what it is told,
 * and it remembers who was heard from when to when. Files are made up as well: a table says how long each one is.
 */
import assert from "node:assert/strict";
import type { Line, Utter, Voice } from "./types";

export type Heard = { file: string; /** Seconds on the engine's clock. */ from: number; to: number; /** How loud, at its loudest. */ loud: number };
type Sheet = { file: string; secs: number; lead: number };

/** What an engine is told about one of its numbers, in order. */
class Param {
  value = 1; most = 0; private last = -1;
  private at(t: number, v: number) { assert.ok(Number.isFinite(t) && t >= 0 && Number.isFinite(v), "a time and a number"); this.last = Math.max(this.last, t); this.most = Math.max(this.most, v); this.value = v; return this; }
  setValueAtTime(v: number, t: number) { return this.at(t, v); }
  linearRampToValueAtTime(v: number, t: number) { assert.ok(t >= this.last - 1e-6, "a ramp goes forward"); return this.at(t, v); }
  exponentialRampToValueAtTime(v: number, t: number) { assert.ok(v > 0, "a ramp of this kind never reaches nought"); assert.ok(t >= this.last - 1e-6, "a ramp goes forward"); return this.at(t, v); }
  cancelScheduledValues(t: number) { this.last = Math.min(this.last, t); return this; }
}

export function testEngine(o: { state?: "running" | "suspended"; /** Milliseconds until it wakes. */ wakes?: number } = {}) {
  const made = { engines: 0, voices: 0, heard: [] as Heard[], opened: [] as string[], fetched: [] as string[], /** What the server is asked for a voice: `null` where it is not reached. */ server: null as null | ((init: RequestInit | undefined) => Response | Promise<Response>), asked: [] as string[], /** So many seconds every file is on its way. */ slow: 0, /** The clock of the engine, in seconds. */ now: () => 0, state: o.state ?? "running" as string };
  const born = performance.now(), clock = () => (performance.now() - born) / 1000 + 1; made.now = clock;
  const node = () => { const n = { outs: [] as unknown[], connect(to: unknown) { n.outs.push(to); return to; }, disconnect() {}, gain: new Param(), frequency: new Param(), Q: new Param(), delayTime: new Param(), type: "" }; return n; };
  const source = () => {
    let clock_: ReturnType<typeof setTimeout> | undefined, one: Heard | null = null; const s = { ...node(), buffer: null as null | { sheet?: Sheet; duration: number }, loop: false, onended: null as null | (() => void),
      start(at = 0, skip = 0) { assert.ok(at >= 0 && skip >= 0, "nothing begins before it begins"); const b = s.buffer; if (!b) return; const from = Math.max(at, clock()), to = from + b.duration - skip; if (b.sheet) { one = { file: b.sheet.file, from, to, loud: 1 }; made.heard.push(one); const g = (s.outs[0] as { gain?: Param } | undefined)?.gain; Object.defineProperty(one, "loud", { get: () => g?.most ?? 1 }); } clock_ = setTimeout(() => s.onended?.(), Math.max(0, to - clock()) * 1000); },
      stop(at = 0) { const t = Math.max(at, clock()); if (one) one.to = Math.min(one.to, Math.max(one.from, t)); clearTimeout(clock_); clock_ = setTimeout(() => s.onended?.(), Math.max(0, t - clock()) * 1000); } }; return s;
  };
  class Fake {
    get state() { return made.state; } get currentTime() { return clock(); } sampleRate = 1000; baseLatency = 0; destination = {}; constructor() { made.engines++; }
    createGain = node; createOscillator = () => ({ ...node(), start() {}, stop() {} }); createBufferSource = source; createBiquadFilter = node; createDelay = node; createDynamicsCompressor = node;
    createBuffer(_c: number, n: number) { const d = new Float32Array(n); return { duration: n / 1000, sampleRate: 1000, getChannelData: () => d }; }
    async decodeAudioData(raw: ArrayBuffer) { const sheet = JSON.parse(new TextDecoder().decode(raw)) as Sheet, d = new Float32Array(Math.round((sheet.secs + sheet.lead) * 1000)); d.fill(0.2, Math.round(sheet.lead * 1000)); made.opened.push(sheet.file); return { sheet, duration: sheet.secs + sheet.lead, sampleRate: 1000, getChannelData: () => d }; }
    resume() { return new Promise<void>((r) => setTimeout(() => { made.state = "running"; r(); }, o.wakes ?? 0)); }
  }
  Object.defineProperty(globalThis, "AudioContext", { configurable: true, writable: true, value: Fake });
  const was = globalThis.fetch, files = new Map<string, Sheet>();
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (String(url) === "/api/speak") { made.asked.push(init?.method === "POST" ? `${(JSON.parse(String(init.body)) as { text: string }).text}` : "GET"); if (!made.server) throw new TypeError("no way there"); return made.server(init); } made.fetched.push(String(url)); if (made.slow) await new Promise((r) => setTimeout(r, made.slow * 1000)); const s = files.get(String(url)); return s ? new Response(JSON.stringify(s)) : new Response("", { status: 404 }); }) as typeof fetch;
  return Object.assign(made, {
    /** From now on this file is there, and lasts so long. A decoder may put a little silence before it. */
    file(file: string, secs: number, lead = 0.02) { files.set(file, { file, secs, lead }); },
    /** What the server hands back: so long a sound, with when its words begin in milliseconds. A made voice breathes before it speaks. */
    voiced(secs: number, words: number[], lead = 0.3) { made.voices++; return new Response(JSON.stringify({ file: `made-${made.voices}`, secs, lead }), { headers: { "x-words": words.join(",") } }); },
    /** Nobody else speaks while somebody does: whoever comes next begins when the one before has nearly faded. */
    alone() { const l = [...made.heard].sort((a, b) => a.from - b.from); for (let i = 1; i < l.length; i++) assert.ok(l[i]!.from >= l[i - 1]!.to - 0.14, `${l[i]!.file} begins at ${l[i]!.from.toFixed(2)}, ${l[i - 1]!.file} is heard until ${l[i - 1]!.to.toFixed(2)}`); },
    away() { globalThis.fetch = was; delete (globalThis as Record<string, unknown>).AudioContext; },
  });
}
export type TestEngine = ReturnType<typeof testEngine>;

/** A voice of made-up files: each sound with its takes, each sentence with when its words begin. */
export function testVoice(e: TestEngine, name: string, sounds: Partial<Record<Utter, number[] | [secs: number, hit: number][]>>, lines: Record<string, { secs: number; words: number[] }> = {}, same: Record<string, Utter> = {}): Voice {
  const v: Voice = { sounds: {}, lines: {}, same, early: { sounds: Object.keys(sounds) as Utter[], lines: Object.keys(lines) } };
  for (const [k, takes] of Object.entries(sounds) as [Utter, (number | [number, number])[]][]) v.sounds[k] = takes.map((t, i) => { const file = `test:${name}/${k}-${i + 1}`, [secs, hit] = Array.isArray(t) ? t : [t]; e.file(file, secs); return hit === undefined ? [file, secs] : [file, secs, hit]; });
  Object.entries(lines).forEach(([text, l], i) => { const file = `test:${name}/line-${i + 1}`; e.file(file, l.secs); v.lines[text] = [file, l.secs, l.words] satisfies Line; }); return v;
}
