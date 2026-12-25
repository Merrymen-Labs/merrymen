/**
 * THE VOICES, AS THEY WERE RECORDED. One at a time, everywhere. What the body does (a yell, an "ow") goes before what it
 * says; a sentence waits until the sound before it is over; and whoever is interrupted stops softly.
 *
 * This file is fetched only when somebody has sound on, and what it plays only when it is likely to be needed. Whether
 * anything may sound at all is not decided here: `kit/sound.ts` asks that first, and every word that is spoken stands on
 * the page as well.
 */
import type { Body, Line, Utter, Voice } from "./types";

const TABLES: Record<Body, () => Promise<{ voice: Voice }>> = { robin: () => import("./robin"), john: () => import("./john"), wren: () => import("./wren") };
/** How much one sound may take the word from another: what happens to a body goes before a laugh, a laugh before a hum. */
const RANK: Record<Utter, number> = { yell: 3, oof: 3, ow: 3, whoa: 3, whoaoa: 3, laugh: 2, gasping: 2, sneeze: 2, hup: 2, aha: 2, dizzy: 2, groan: 2, joy: 2, sigh: 2, pant: 2, nuh: 2, strain: 2, giggle: 1, hm: 1, huh: 1, mmm: 1, hmm: 1, oh: 1, chuckle: 1, phew: 1, hum: 0, yawn: 0 };
/** These are made with the mouth shut. */
const SHUT = new Set<string>(["hm", "mmm", "hmm", "hum", "strain"]);
/** The first thing that can be heard, by the same rule by which the files were cut: some browsers put a little silence before a sound, others do not. */
const HEARD = 0.012;
/** Seconds of sound that stay ready. A phone keeps eight megabytes for them and no more. */
const KEPT = 40, STEP = 1 / 30;

type Got = { b: AudioBuffer; from: number; loud: Float32Array };
type Now = { line: boolean; key: string; rank: number; at: number; secs: number; got: Got; off(fade: number): void };
let c: AudioContext, bus: GainNode, tell: (on: boolean) => void = () => {}, now: Now | null = null, turn = 0;
/** The one sound engine of the page, and who wants to know that somebody speaks: everything else gets quieter then. */
export function attach(engine: AudioContext, onVoice: (on: boolean) => void) { if (c === engine) return; c = engine; tell = onVoice; got.clear(); bus = c.createGain(); bus.gain.value = 0.86; bus.connect(c.destination); }

// ── what is there ───────────────────────────────────────────────────────────
const tables = new Map<Body, Voice>(), asked = new Map<Body, Promise<Voice | null>>(), bytes = new Map<string, Promise<ArrayBuffer | null>>(), got = new Map<string, Got>(), opening = new Map<string, Promise<Got | null>>();
export const table = (who: Body): Promise<Voice | null> => { let p = asked.get(who); if (!p) { p = TABLES[who]().then((m) => { tables.set(who, m.voice); return m.voice; }, () => { asked.delete(who); return null; }); asked.set(who, p); } return p; };
function load(url: string, soon = false): Promise<ArrayBuffer | null> {
  let p = bytes.get(url); if (!p) { p = fetch(url, { priority: soon ? "high" : "low" } as RequestInit).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); bytes.set(url, p); void p.then((b) => { if (!b) bytes.delete(url); }); } return p;
}
/** Opened once and kept while there is room. The browser does that beside the page, not on it. */
export function ready(url: string, data?: ArrayBuffer): Promise<Got | null> {
  const have = got.get(url); if (have) { got.delete(url); got.set(url, have); return Promise.resolve(have); }
  let p = opening.get(url); if (!p) { p = (async () => { try { const raw = data ?? (await load(url, true)); if (!raw) return null; const b = await c.decodeAudioData(raw.slice(0)), g = look(b); got.set(url, g); let all = 0; for (const [k, v] of [...got].reverse()) { all += v.b.duration; if (all > KEPT && k !== url) got.delete(k); } return g; } catch { return null; } finally { opening.delete(url); } })(); opening.set(url, p); } return p;
}
/** Where it begins, and how loud it is from one thirtieth of a second to the next: a mouth moves with that. */
function look(b: AudioBuffer): Got {
  const d = b.getChannelData(0), r = b.sampleRate; let from = 0; for (let i = 0, n = Math.min(d.length, r * 0.2); i < n; i++) if (Math.abs(d[i]!) > HEARD) { from = i / r; break; }
  const n = Math.max(1, Math.round(r * STEP)), loud = new Float32Array(Math.ceil(d.length / n)); for (let k = 0; k < loud.length; k++) { let s = 0, m = 0; for (let i = k * n; i < Math.min(d.length, (k + 1) * n); i += 4) { s += d[i]! * d[i]!; m++; } loud[k] = Math.min(1, Math.sqrt(s / Math.max(1, m)) * 5.5); } return { b, from, loud };
}

/** Fetches what is likely to be heard first, a few at a time and after everything else. `words`: the sentences too, for whoever reads English. */
export async function warm(who: Body, words: boolean, may: () => boolean) {
  const t = await table(who); if (!t) return; const s = t.early.sounds.map((k) => t.sounds[k] ?? []), list = [...s.map((l) => l[0]?.[0]), ...(words ? t.early.lines.map((l) => t.lines[l]?.[0]) : []), ...s.flatMap((l) => l.slice(1).map((q) => q[0]))].filter((u): u is string => !!u && !bytes.has(u)); let i = 0;
  const one = async (): Promise<void> => { const u = list[i++]; if (!u || !may()) return; await load(u); return one(); }; await Promise.all([one(), one(), one()]);
  // The very first touches are answered without a wait.
  if (c) for (const l of s.slice(0, 5)) if (l[0] && may()) await ready(l[0][0]);
}

// ── one at a time ───────────────────────────────────────────────────────────
const left = (n: Now) => n.at + n.secs - c.currentTime;
function begin(g: Got, o: { line: boolean; key: string; rank: number; wait?: number; skip?: number; secs: number; end?: () => void }): Now {
  const src = c.createBufferSource(), v = c.createGain(), skip = o.skip ?? 0, at = c.currentTime + (o.wait ?? 0); src.buffer = g.b; src.connect(v); v.connect(bus); v.gain.setValueAtTime(0.0001, at); v.gain.exponentialRampToValueAtTime(1, at + (skip ? 0.03 : 0.006)); src.start(at, Math.max(0, g.from + skip - 0.004)); let over = false;
  const done = () => { if (over) return; over = true; clearTimeout(last); if (now === me) { now = null; tell(false); } try { v.disconnect(); } catch { /* gone already */ } o.end?.(); }, me: Now = { line: o.line, key: o.key, rank: o.rank, at: at - skip, secs: o.secs, got: g, off(fade) { if (over) return; const t = c.currentTime; try { v.gain.cancelScheduledValues(t); v.gain.setValueAtTime(Math.max(0.0001, t < at ? 0.0001 : v.gain.value), t); v.gain.exponentialRampToValueAtTime(0.0001, t + fade); src.stop(t + fade + 0.01); } catch { /* it had not begun */ } over = true; clearTimeout(last); if (now === me) { now = null; tell(false); } o.end?.(); } };
  // An engine that falls asleep never says that a sound is over, so the clock says it too.
  const last = setTimeout(done, (at - c.currentTime + o.secs - skip) * 1000 + 700); src.onended = done; now = me; tell(true); return me;
}
/** Whoever speaks now stops, within a breath. */
export function quiet(fade = 0.07) { turn++; now?.off(fade); }
export const sounding = () => now !== null;
/** How far open a mouth should be for what is heard now, 0 to 1; -1 when nothing is heard or it is made with the mouth shut. */
export function mouth(): number { if (!now || SHUT.has(now.key)) return -1; const t = c.currentTime - now.at; return t < 0 ? 0 : now.got.loud[Math.floor((t + now.got.from) / STEP)] ?? 0; }

const last = new Map<string, number>();
/** A take that was not the one before; if one of the others is here already, that one. */
function take(id: string, list: { 0: string }[]): number {
  const was = last.get(id), all = list.map((_, i) => i).filter((i) => i !== was || list.length === 1), here = all.filter((i) => bytes.has(list[i]![0])), from = here.length ? here : all, i = from[Math.floor(Math.random() * from.length)]!; last.set(id, i); return i;
}
/** Does what sounds now give way to that? */
const gives = (n: Now, key: Utter) => { const r = RANK[key], since = c.currentTime - n.at; if (n.line) return r === 3 && since > 0.25; if (n.key === key) return r === 3 && since > 0.5; return r > n.rank || n.rank === 0 || left(n) < 0.12 || (r === n.rank && since > 0.35); };
/** `hit`: in so many seconds it bursts, and the breath before it comes earlier. False when nothing will be heard. */
export function utter(who: Body, key: Utter, hit?: number): boolean {
  const list = tables.get(who)?.sounds[key]; if (!list?.length) { void table(who); return false; } if (now && !gives(now, key)) return false;
  const i = take(`${who}:${key}`, list), [file, secs, burst = 0] = list[i]!, at = c.currentTime, mine = ++turn;
  void ready(file).then((g) => {
    const late = c.currentTime - at; if (!g || mine !== turn || late > Math.max(0.2, hit ?? 0)) return; const wait = hit === undefined ? 0 : hit - late - burst;
    now?.off(0.05); begin(g, { line: false, key, rank: RANK[key], wait: Math.max(0, wait), skip: Math.max(0, -wait), secs });
  }); return true;
}

export type Told = { /** The word with this number begins. */ word(i: number): void; end(): void; /** It could not be fetched in time: the words come without it. */ none(): void };
/** Speaks a sentence that was recorded, word for word as it stands on the page. Null when there is no such recording. */
export function say(who: Body, text: string, o: Told): (() => void) | null {
  const line = tables.get(who)?.lines[text]; if (!line) { void table(who); return null; } return speak(line, () => ready(line[0]), 0.45, o);
}
/** The same with a recording that comes from somewhere else. It may be so late, in seconds, before the words come without it. */
export function speak([, secs, words]: Line, get: () => Promise<Got | null>, patience: number, o: Told): () => void {
  let over = false, timer: ReturnType<typeof setTimeout> | undefined, me: Now | null = null; const mine = ++turn, stop = () => { if (over) return; over = true; clearTimeout(timer); me?.off(0.08); };
  const give = setTimeout(() => { if (over || me) return; over = true; o.none(); }, patience * 1000);
  void get().then((g) => {
    if (over) return; clearTimeout(give); if (!g || (mine !== turn && now?.line)) { over = true; o.none(); return; }
    // What the body did just now is heard first; then the sentence. A sound that had hardly begun gives way.
    const n = now, rest = n ? left(n) : 0, wait = n && !n.line && c.currentTime - n.at > 0.12 && rest > 0 ? Math.min(rest + 0.03, 0.95) : 0; if (n && (n.line || !wait)) n.off(0.05); else if (n && rest > wait) setTimeout(() => n.off(0.12), Math.max(0, wait - 0.12) * 1000);
    // Headphones without a cord are a little behind; the letters wait for them.
    const lag = Math.min(0.35, (c as { outputLatency?: number }).outputLatency || c.baseLatency || 0) || 0; let i = 0; me = begin(g, { line: true, key: "", rank: 4, wait, secs, end: () => { if (over) return; over = true; clearTimeout(timer); while (i < words.length) o.word(i++); o.end(); } }); const at = me.at + lag;
    const next = () => { if (over) return; const t = c.currentTime - at; while (i < words.length && words[i]! <= t + 0.02) o.word(i++); if (i < words.length) timer = setTimeout(next, Math.min(500, Math.max(8, (words[i]! - t) * 1000))); }; next();
  }); return () => { clearTimeout(give); stop(); };
}
export function forgetVoicesForTest() { now = null; turn = 0; tables.clear(); asked.clear(); bytes.clear(); got.clear(); opening.clear(); last.clear(); c = undefined as unknown as AudioContext; }
/** For tests: other tables than the recorded ones. */
export function tableForTest(who: Body, v: Voice) { tables.set(who, v); asked.set(who, Promise.resolve(v)); }
