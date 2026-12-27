"use client";
/**
 * WHO SPEAKS, AND WHEN NOBODY DOES. Whoever stands there has a voice of their own: a few hundred short sounds without a
 * word, for every language, and the sentences that never change, in English. What is spoken always stands on the page
 * too, word for word, and it is written in the tempo of the voice.
 *
 * Something real goes first. While the tab is hidden, a question is open, somebody holds the horn or stops everything,
 * nobody speaks, and whoever was speaking stops at once and softly. The player and its files come only when somebody has
 * sound on (`player.ts`); without them, and without sound, everything is simply written.
 */
import { engine, isSoundOn, softer } from "../kit/ears";
import { seedOf } from "../kit/hand";
import { english } from "./small";
import type { Body, Utter } from "./types";

type Player = typeof import("./player"); type Live = typeof import("./live");
let player: Player | null = null, live: Live | null = null, coming: Promise<Player | null> | null = null, who: Body | null = null, heardAt = -Infinity, touchedAt = -Infinity, watch: ReturnType<typeof setInterval> | undefined, waking: ReturnType<typeof setTimeout> | undefined;
const holds = new Set<symbol>(), ASKED = 'dialog[open],[role="dialog"]';
/** Something goes before every voice. */
const must = () => holds.size > 0 || (typeof document !== "undefined" && (document.hidden || document.querySelector(ASKED) !== null));
/** What nobody asked for is heard only while somebody is there: so long after their last touch. */
const THERE_MS = 150_000, touch = () => { touchedAt = performance.now(); };

const fetchPlayer = () => (coming ??= Promise.all([import("./player"), import("./live")]).then(([m, l]) => { player = m; live = l; if (l.wanted()) void l.find(); globalThis.document?.addEventListener?.("visibilitychange", () => { if (document.hidden) hush(); }); touch(); for (const e of ["pointerdown", "keydown"]) globalThis.window?.addEventListener?.(e, touch, { capture: true, passive: true }); return m; }, () => { coming = null; return null; }));
/** Somebody is heard, or nobody any more. While they are, it is asked eight times a second whether they still may. */
const onVoice = (on: boolean) => { heardAt = performance.now(); softer(on); clearInterval(watch); if (on) watch = setInterval(() => { if (must() || !isSoundOn()) hush(); }, 120); };
/** The player, when something may be heard at this moment. */
function may(): Player | null { if (!isSoundOn() || must()) return null; const x = engine(); if (!x) return null; if (x.state !== "running") try { void x.resume().catch(() => undefined); } catch { /* it stays asleep */ } if (!player) { void fetchPlayer(); return null; } player.attach(x, onVoice); return player; }

/** Whatever will probably be needed is fetched when the page has nothing better to do: only with sound on, and never where somebody saves data. */
export function wake() {
  const body = who; if (!body || !isSoundOn() || (globalThis.navigator as { connection?: { saveData?: boolean } } | undefined)?.connection?.saveData) return;
  const go = () => void fetchPlayer().then((m) => { const x = engine(); if (m && x) m.attach(x, onVoice); return m?.warm(body, english(), () => isSoundOn() && who === body && !document.hidden); }), idle = globalThis.requestIdleCallback; if (idle) idle(go, { timeout: 2500 }); else { clearTimeout(waking); waking = setTimeout(go, 400); }
}
/** These sentences will probably be said soon: they are fetched now, one after the other and after everything else. `any`: a voice is made for them where nobody recorded them, as in `babble`. */
export function ready(texts: readonly string[], body = who, any = 0) {
  if (!body || !isSoundOn() || !english()) return; if (any && live && !must()) { const x = engine(); if (x) { player!.attach(x, onVoice); for (const t of texts) live.ready(body, t, any); } }
  void fetchPlayer().then((m) => m?.ready(body, texts, () => isSoundOn() && !globalThis.document?.hidden));
}
const comes = new Set<() => void>();
/** Whose body stands there. From now on that is the voice that is heard. */
export function speaker(body: Body) { if (body === who) return; if (who) hush(); who = body; for (const go of comes) go(); wake(); }
/** A page can be there before anybody stands in it. That is waited for as long as for a first sentence, and only while the page is. */
const firstSpeaker = (signal: AbortSignal) => new Promise<void>((ok) => { const go = () => { clearTimeout(late); comes.delete(go); signal.removeEventListener("abort", go); ok(); }, late = setTimeout(go, 3000); comes.add(go); signal.addEventListener("abort", go, { once: true }); });

/** A sound without a word: a laugh, a yell, a sigh. `hit`: in so many seconds it bursts, and the breath before that comes earlier. `idle`: nobody asked for it, so it is soft, gives way, and is not made for an empty chair. True when it will be heard. */
export function utter(name: Utter, o: { hit?: number; body?: Body; idle?: boolean } = {}): boolean {
  if (o.idle && performance.now() - touchedAt > THERE_MS) return false;
  const p = may(), body = o.body ?? who, x = p && engine(); if (!p || !x || !body) return false; if (x.state === "running") { const will = p.utter(body, name, o); if (will) heardAt = performance.now(); return will; } if (o.idle) return false;
  const asked = performance.now(); try { void x.resume().then(() => { if (x.state === "running" && performance.now() - asked < 180 && !must()) p.utter(body, name, o); }, () => undefined); } catch { /* it stays quiet */ } return false;
}
/** The first sign of life, a moment after somebody has switched sound on: as soon as there is a voice. */
export function giggle() { const b = who; if (b && isSoundOn()) void fetchPlayer().then((m) => m?.table(b)).then(() => setTimeout(() => { const p = may(); if (p && b === who) p.utter(b, "giggle", { late: 2 }); }, 350)); }
/** What he did by himself is over, and so is what was heard of it. */
export function rest() { player?.rest(); }
/** A short word that is drawn in big letters. Where nobody has recorded it, a sound that means the same. */
export function shout(text: string, instead?: Utter) { const p = may(), b = who; if (p && !english()) { if (instead) utter(instead); return; } if (p && b) p.say(b, text, { word() {}, end() {}, none(cry) { if (instead && !cry) utter(instead); } }); }
/** How far open a mouth is for what is heard now, 0 to 1. -1: nothing is heard. */
export const mouth = (): number => player?.mouth() ?? -1;
/** Until the returned function is called, nobody speaks: a signature, the horn in somebody's hand, Stop. */
export function silence(): () => void { const k = Symbol(); holds.add(k); hush(); return () => { holds.delete(k); }; }

// ── sentences ─────────────────────────────────────────────────────────────
/** Words cut where a mouth would cut them: a short group of letters with one open sound in it. */
export function syllables(text: string): { at: number; len: number; rest: number; up: boolean }[] {
  const out: { at: number; len: number; rest: number; up: boolean }[] = [], asks = /[?？]\s*["”)]?\s*$/.test(text);
  for (const m of text.matchAll(/[\p{L}\p{M}\p{N}’']+/gu)) {
    const w = m[0], n = Math.max(1, Math.min(4, Math.round([...w].length / 3))), end = m.index + w.length, after = /^[.!?…。！？]/.test(text.slice(end)) ? 230 : /^[,;:、，]/.test(text.slice(end)) ? 130 : 34;
    for (let i = 0; i < n; i++) { const a = Math.floor((w.length * i) / n), b = Math.floor((w.length * (i + 1)) / n); out.push({ at: m.index + a, len: b - a, rest: i === n - 1 ? after : 0, up: false }); }
  }
  if (asks) for (const s of out.slice(-2)) s.up = true; return out;
}
let talking: { stop(): void; end(): void } | null = null;
/** Whoever talks stops, softly, and what they were saying stands there whole. */
export function hush() { talking?.end(); player?.quiet(); }
/** Nothing small is added to a sentence nobody recorded when something was heard so short a while ago. */
const REST_MS = 6000;
const remark = (text: string): Utter => (/[?？]\s*["”)]?\s*$/.test(text) ? "hm" : /[!！]\s*["”)]?\s*$/.test(text) ? "oh" : seedOf(text) % 2 ? "mmm" : "hmm");

/**
 * Says these words. If they were recorded in the voice of whoever stands there, they are spoken, and `onSyllable` is told
 * each word as it begins; if not, or without sound, they come at a pace of their own, so that a mouth and the letters can
 * move with them. One at a time: whoever was talking stops first. Returns the way to stop it.
 */
export function babble(text: string, o: {
  /** The same name always writes at the same pace. */
  seed?: string | number; pace?: number;
  /** Whose voice, where it is not the one who stands there: somebody else at the fire. */
  body?: Body;
  /** How long the voice may take to come, in seconds, where the words stand on the page already. */
  patience?: number;
  /** These are the agent's own words to its owner: where nobody recorded them and the owner has said yes, about so many letters of them are given a voice now (`live.ts`). */
  any?: number;
  onSyllable?: (at: number, len: number) => void; /** `cut`: it was made to stop before its end. */ onEnd?: (cut: boolean) => void;
} = {}): () => void {
  talking?.stop(); let p = may(); const body = o.body ?? who; let over = false, timer: ReturnType<typeof setTimeout> | undefined, voice = () => {};
  const stop = () => { if (over) return; over = true; clearTimeout(timer); voice(); if (talking === me) talking = null; }, finish = (cut: boolean) => { if (over) return; stop(); o.onEnd?.(cut); }, end = () => finish(false), me = { stop, end: () => finish(true) }; talking = me;
  const write = (cry?: boolean) => {
    if (over) return; const list = syllables(text), seed = typeof o.seed === "number" ? o.seed : seedOf(o.seed ?? "robin"), pace = (o.pace ?? 1) * (78 + (seed % 5) * 4); let i = 0;
    const next = () => { if (over) return; const s = list[i++]; if (!s) { end(); return; } o.onSyllable?.(s.at, s.len); timer = setTimeout(next, pace + s.rest); }; timer = setTimeout(next, 0);
    if (p && body && !cry && performance.now() - heardAt > REST_MS) utter(remark(text), { body });
  };
  const start = (patience?: number) => { if (over) return; if (!p || !body || !english()) return write(); const at = [...text.matchAll(/\S+/g)]; const told = { word(i: number) { const w = at[i]; if (w && !over) o.onSyllable?.(w.index, w[0].length); }, end, none: write }; voice = o.any && live ? live.say(body, text, told, patience ?? 0.45, o.any) : p.say(body, text, told, patience); };
  // Whoever has only just switched sound on has no player yet. Where the words stand there already, it is waited for.
  if (p || !o.patience || !body || !isSoundOn() || must() || !engine()) start(o.patience); else {
    const till = performance.now() + o.patience * 1000; let begun = false; const go = () => { if (begun || over) return; begun = true; clearTimeout(timer); p = may(); start(Math.max(0.1, (till - performance.now()) / 1000)); }; timer = setTimeout(go, o.patience * 1000); void fetchPlayer().then(go);
  }
  return stop;
}
/** Would a sentence that nobody recorded be heard now as well? */
export const speaksAll = () => isSoundOn() && !!live?.may() && !must();
/** The same for a page that has only just opened: the voice and the answer whether it may be used are waited for. It asks nobody for a yes and gives none. */
export async function readyForSentence(signal: AbortSignal): Promise<boolean> {
  const may = () => !signal.aborted && isSoundOn() && english() && !must(); if (!may() || !engine()) return false; if (!who) await firstSpeaker(signal);
  const body = who; if (!body || !may()) return false; await fetchPlayer(); if (body !== who || !may() || !live?.wanted()) return false;
  await live.find(); return may() && body === who && speaksAll();
}
/** When what is being said now is over, or has gone on for longer than a sentence does. */
export const spoken = (): Promise<void> => new Promise((ok) => { const it = talking, till = performance.now() + 9000, look = () => { if (!it || talking !== it || performance.now() > till) ok(); else setTimeout(look, 90); }; look(); });
export function forgetVoiceForTest() { talking?.stop(); clearInterval(watch); clearTimeout(waking); player?.forgetVoicesForTest(); live?.forgetLiveForTest(); talking = null; player = live = null; coming = null; who = null; holds.clear(); heardAt = touchedAt = -Infinity; }
