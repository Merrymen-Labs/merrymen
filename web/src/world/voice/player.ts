/**
 * THE VOICES, AS THEY WERE RECORDED. One at a time, everywhere. What happens to the body (a yell, an "ow") goes before
 * what is said; a sentence waits until the sound before it is over; and whoever is interrupted stops softly.
 *
 * This file is fetched only when somebody has sound on, and what it plays only when it is likely to be needed. Whether
 * anything may sound at all is not decided here: `speak.ts` asks that first, and every word that is spoken stands on the
 * page as well.
 */
import type { Body, Line, Told, Utter, Voice } from "./types";

const TABLES: Record<Body, () => Promise<{ voice: Voice }>> = { robin: () => import("./robin"), john: () => import("./john"), wren: () => import("./wren") };
/** Who goes before whom. 3 happens to the body, 2 comes out of it, 1 is only a remark, 0 is passing the time. */
const RANK: Record<Utter, number> = { yell: 3, oof: 3, ow: 3, whoa: 3, whoaoa: 3, laugh: 2, gasping: 2, sneeze: 2, hup: 2, aha: 2, dizzy: 2, groan: 2, joy: 2, sigh: 2, pant: 2, nuh: 2, strain: 2, giggle: 1, hm: 1, huh: 1, mmm: 1, hmm: 1, oh: 1, chuckle: 1, phew: 1, hum: 0, yawn: 0 };
/** Where somebody has never made such a sound, this one stands in for it. */
const INSTEAD: Partial<Record<Utter, Utter>> = { whoaoa: "whoa", yell: "whoa", strain: "hup" };
/** These are made with the mouth shut, or the picture itself opens it as wide as it goes. */
const SHUT = new Set<Utter | "">(["hm", "mmm", "hmm", "hum", "strain", "yawn", "sneeze"]);
/** What nobody asked for is softer, and gives way to everything. */
const IDLE = 0.55;
/** The first thing that can be heard, by the same rule by which the files were cut: some browsers put a little silence before a sound, others do not. */
const HEARD = 0.012;
/** Seconds of opened sound that stay ready: under eight megabytes. */
const KEPT = 40;
/** How loud our recorded sentences are, by the measure in `look`. */
const LOUD = 0.13;
/** The mouth is told how loud it is so many times a second. */
const STEP = 1 / 30;
/** A sentence waits for the body at most so long, and for its own recording so long, in seconds. After that the words come without it. */
const BREATH = 0.95, PATIENCE = 0.45;

export type Got = { b: AudioBuffer; from: number; loud: Float32Array; /** How much louder or softer it is played than it is. */ level: number };
type Now = { line: boolean; key: Utter | ""; idle: boolean; rank: number; at: number; secs: number; got: Got; off(fade: number): void };
let c: AudioContext, bus: GainNode, tell: (on: boolean) => void = () => {}; const now: Now[] = [];
/** The one sound engine of the page, and who wants to know that somebody is heard: everything else gets quieter then. */
export function attach(engine: AudioContext, onVoice: (on: boolean) => void) { tell = onVoice; if (c === engine) return; c = engine; got.clear(); bus = c.createGain(); bus.gain.value = 0.86; bus.connect(c.destination); }

// ── what is there ───────────────────────────────────────────────────────────
const tables = new Map<Body, Voice>(), asked = new Map<Body, Promise<Voice | null>>(), bytes = new Map<string, Promise<ArrayBuffer | null>>(), got = new Map<string, Got>(), opening = new Map<string, Promise<Got | null>>();
export function table(who: Body): Promise<Voice | null> {
  let p = asked.get(who); if (!p) { p = TABLES[who]().then((m) => { tables.set(who, m.voice); return m.voice; }, () => { asked.delete(who); return null; }); asked.set(who, p); } return p;
}
function load(url: string, soon = false): Promise<ArrayBuffer | null> {
  let p = bytes.get(url); if (!p) { p = fetch(url, { priority: soon ? "high" : "low" } as RequestInit).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); bytes.set(url, p); void p.then((b) => { if (!b) bytes.delete(url); }); } return p;
}
/** Opened once and kept while there is room. The browser does that beside the page, not on it. `data`: a sentence that was made just now, not one of our files. */
export function open(url: string, data?: ArrayBuffer): Promise<Got | null> {
  const have = got.get(url); if (have) { got.delete(url); got.set(url, have); return Promise.resolve(have); }
  let p = opening.get(url); if (!p) {
    p = (async () => {
      try { const raw = data ?? (await load(url, true)); if (!raw) return null; const g = look(await c.decodeAudioData(raw.slice(0)), !!data); got.set(url, g); let all = 0; for (const [k, v] of [...got].reverse()) if ((all += v.b.duration) > KEPT && k !== url) got.delete(k); return g; } catch { return null; } finally { opening.delete(url); }
    })(); opening.set(url, p);
  } return p;
}
/** Where it begins, and how loud it is from one step to the next. One of our files begins at once and is as loud as the others; what was `made` just now is brought to that. */
function look(b: AudioBuffer, made: boolean): Got {
  const d = b.getChannelData(0), r = b.sampleRate, n = Math.max(1, Math.round(r * STEP)), loud = new Float32Array(Math.ceil(d.length / n)); let from = 0; for (let i = 0; i < Math.min(d.length, r * (made ? 1 : 0.2)); i++) if (Math.abs(d[i]!) > HEARD) { from = i / r; break; }
  for (let k = 0; k < loud.length; k++) { let s = 0, m = 0; for (let i = k * n; i < Math.min(d.length, (k + 1) * n); i += 4) { s += d[i]! * d[i]!; m++; } loud[k] = Math.sqrt(s / Math.max(1, m)); }
  let level = 1; if (made) { const heard = loud.filter((x) => x > 0.01); let peak = 0; for (let i = 0; i < d.length; i += 3) peak = Math.max(peak, Math.abs(d[i]!)); if (heard.length) level = Math.min(2.5, 0.85 / Math.max(peak, 0.01), LOUD / Math.sqrt(heard.reduce((a, x) => a + x * x, 0) / heard.length)); }
  for (let k = 0; k < loud.length; k++) loud[k] = Math.min(1, loud[k]! * level * 5.5); return { b, from, loud, level };
}
/** Fetches what is likely to be heard first, three at a time and after everything else. `words`: the sentences too, for whoever reads English. */
export async function warm(who: Body, words: boolean, may: () => boolean): Promise<void> {
  const t = await table(who); if (!t || !may()) return; const s = t.early.sounds.map((k) => t.sounds[k] ?? []), list = [...s.map((l) => l[0]?.[0]), ...(words ? t.early.lines.map((l) => t.lines[l]?.[0]) : []), ...s.flatMap((l) => l.slice(1).map((q) => q[0]))].filter((u): u is string => !!u && !bytes.has(u)); let i = 0;
  const one = async (): Promise<void> => { const u = list[i++]; if (!u || !may()) return; await load(u); return one(); }; await Promise.all([one(), one(), one()]);
  if (c) for (const l of s.slice(0, 5)) if (l[0] && may()) await open(l[0][0]); /* the first touches are answered without a wait */
}

/** What somebody has recorded, once it is here. */
export const known = (who: Body): Voice | undefined => tables.get(who);
/** Fetches these sentences, as far as they were recorded, so that they come without a wait. */
export async function ready(who: Body, texts: readonly string[], may: () => boolean): Promise<void> { const t = await table(who); for (const x of texts) { const u = t?.lines[x]?.[0]; if (u && !bytes.has(u)) { if (!may()) return; await load(u); } } }

// ── one at a time ───────────────────────────────────────────────────────────
const top = (): Now | undefined => now[now.length - 1], left = (n: Now) => n.at + n.secs - c.currentTime;
function begin(g: Got, o: { line: boolean; key: Utter | ""; idle?: boolean; rank: number; secs: number; /** Seconds until it begins. */ wait?: number; /** So much of it is left out. */ skip?: number; end?: () => void }): Now {
  const src = c.createBufferSource(), v = c.createGain(), full = (o.idle ? IDLE : 1) * g.level, skip = o.skip ?? 0, at = c.currentTime + (o.wait ?? 0), rise = skip ? 0.03 : 0.006; let over = false; src.buffer = g.b; src.connect(v); v.connect(bus);
  v.gain.setValueAtTime(0.0001, at); v.gain.exponentialRampToValueAtTime(full, at + rise); src.start(at, Math.max(0, g.from + skip - 0.004));
  const gone = () => { over = true; clearTimeout(clock); const i = now.indexOf(me); if (i >= 0) now.splice(i, 1); if (!now.length) tell(false); o.end?.(); };
  const me: Now = { line: o.line, key: o.key, idle: o.idle ?? false, rank: o.rank, at: at - skip, secs: o.secs, got: g, off(fade) { if (over) return; const t = c.currentTime; try { v.gain.cancelScheduledValues(t); v.gain.setValueAtTime(t < at ? 0.0001 : t < at + rise ? Math.max(0.0001, v.gain.value) : full, t); v.gain.exponentialRampToValueAtTime(0.0001, t + fade); src.stop(t + fade + 0.01); } catch { /* it had not begun */ } gone(); } };
  // An engine that falls asleep never says that a sound is over, so the clock says it too.
  const clock = setTimeout(() => { if (!over) gone(); }, (at - c.currentTime + o.secs - skip) * 1000 + 600); src.onended = () => { try { v.disconnect(); } catch { /* gone already */ } if (!over) gone(); }; if (!now.length) tell(true); now.push(me); return me;
}
let lines = 0, utters = 0, idly = -1, coming = -1, soon: Promise<unknown> | null = null;
/** Whoever is heard now stops, within a breath, and what was about to begin does not. */
export function quiet(fade = 0.07) { lines++; utters++; for (const n of [...now]) n.off(fade); }
/** Only what nobody had asked for. */
export function rest() { if (idly === utters) utters++; for (const n of [...now]) if (n.idle) n.off(0.15); }
export const sounding = () => now.length > 0;
/** How far open a mouth is for what is heard now, 0 to 1. -1: nothing is heard, or it is made with the mouth shut. Whoever is about to say something keeps it shut until they do. */
export function mouth(): number { let m = coming === lines ? 0 : -1; for (const n of now) { const t = c.currentTime - n.at; if (t >= 0 && !SHUT.has(n.key)) m = Math.max(m, n.got.loud[Math.floor((t + n.got.from) / STEP)] ?? 0); } return m; }

const last = new Map<string, number>();
/** A take that was not the one before; if one of the others is here already, that one. */
function take(id: string, list: readonly { 0: string }[]): number {
  const was = last.get(id), all = list.map((_, i) => i).filter((i) => i !== was || list.length === 1), here = all.filter((i) => bytes.has(list[i]![0])), among = here.length ? here : all, i = among[Math.floor(Math.random() * among.length)]!; last.set(id, i); return i;
}
/** Does what is heard now give way to that? */
function gives(n: Now, key: Utter): boolean {
  const r = RANK[key], since = c.currentTime - n.at; if (n.line) return r === 3 && since > 0.25; if (left(n) < 0.12) return true; if (n.key === key) return r === 3 && since > 0.5; return r > n.rank || n.rank === 0 || (r === n.rank && since > 0.35);
}
/** `hit`: in so many seconds it bursts, and the breath before that comes earlier. `idle`: nobody asked for it. False when nothing will be heard. */
export function utter(who: Body, key: Utter, { hit, idle = false, late = 0.2 }: { hit?: number; idle?: boolean; /** So long it may take to come, in seconds. */ late?: number } = {}): boolean {
  const all = tables.get(who)?.sounds, other = INSTEAD[key], list = all?.[key] ?? (other && all?.[other]); if (!list?.length) { void table(who); return false; } const n = top(); if (n && (idle || !gives(n, key))) return false;
  const [file, secs, burst = 0] = list[take(`${who}:${key}`, list)]!, at = c.currentTime, mine = ++utters; if (idle) idly = mine;
  const p = open(file).then((g) => {
    const was = c.currentTime - at, m = top(); if (!g || mine !== utters || was > Math.max(late, hit ?? 0) || (m && (idle || !gives(m, key)))) return; const wait = hit === undefined ? 0 : hit - was - burst;
    for (const q of [...now]) q.off(0.05); begin(g, { line: false, key, idle, rank: idle ? 0 : RANK[key], secs, wait: Math.max(0, wait), skip: Math.max(0, -wait) });
  }); if (RANK[key] > 1 && !idle) { soon = p; void p.then(() => { if (soon === p) soon = null; }); } return true;
}

/** Speaks a sentence that was recorded, word for word as it stands on the page. Returns how to stop. `patience`: how long it may take to come, in seconds. */
export function say(who: Body, text: string, o: Told, patience = PATIENCE): () => void {
  const t = tables.get(who), line = t?.lines[text]; if (!line && (t || patience <= PATIENCE)) { const cry = t?.same?.[text]; if (!t) void table(who); o.none(cry !== undefined && utter(who, cry)); return () => {}; }
  return speak(async () => { const l = line ?? (await table(who))?.lines[text], g = l && (await open(l[0])); return l && g ? { got: g, secs: l[1], words: l[2] } : null; }, o, patience);
}
/** The same with a recording from anywhere. */
export function speak(get: () => Promise<{ got: Got; secs: number; words: number[] } | null>, o: Told, patience: number): () => void {
  const mine = ++lines; let over = false, me: Now | null = null, timer: ReturnType<typeof setTimeout> | undefined; coming = mine; const none = () => { if (over || me) return; over = true; coming = -1; clearTimeout(give); o.none(); }, give = setTimeout(none, patience * 1000);
  void (async () => {
    const r = await get().catch(() => null); if (soon) await Promise.race([soon, new Promise((f) => setTimeout(f, 150))]); if (r && c.state !== "running") await Promise.race([Promise.resolve(c.resume()).catch(() => undefined), new Promise((f) => setTimeout(f, 200))]); if (over) return; if (!r || mine !== lines || c.state !== "running") return none(); clearTimeout(give);
    // What the body did just now is heard first. A remark that has only just begun gives way, because the sentence says it better.
    const n = top(), rest = n ? left(n) : 0, waits = !!n && !n.line && rest > 0 && (n.rank > 1 || (n.rank === 1 && c.currentTime - n.at > 0.3)), wait = waits ? Math.min(rest + 0.04, BREATH) : 0;
    for (const q of [...now]) if (!waits) q.off(0.06); else if (left(q) > wait) setTimeout(() => q.off(0.12), Math.max(0, wait - 0.12) * 1000);
    let i = 0; me = begin(r.got, { line: true, key: "", rank: 4, secs: r.secs, wait, end: () => { if (coming === mine) coming = -1; if (over) return; over = true; clearTimeout(timer); o.end(); } });
    // Headphones without a cord are a little behind, and the letters wait for them.
    const at = me.at + (Math.min(0.35, (c as { outputLatency?: number }).outputLatency || c.baseLatency || 0) || 0), next = () => { if (over) return; const t = c.currentTime - at; while (i < r.words.length && r.words[i]! <= t + 0.02) o.word(i++); if (i < r.words.length) timer = setTimeout(next, Math.min(500, Math.max(8, (r.words[i]! - t) * 1000))); }; next();
  })(); return () => { if (over) return; over = true; if (coming === mine) coming = -1; clearTimeout(give); clearTimeout(timer); me?.off(0.08); };
}

export function forgetVoicesForTest() { for (const n of [...now]) n.off(0); now.length = 0; lines = utters = 0; soon = null; tables.clear(); asked.clear(); bytes.clear(); got.clear(); opening.clear(); last.clear(); c = undefined as unknown as AudioContext; }
/** For tests: another table than the recorded one. */
export function tableForTest(who: Body, v: Voice) { tables.set(who, v); asked.set(who, Promise.resolve(v)); }
