/**
 * THE CONVERSATION, CUT INTO TURNS: what a person said, and what was answered or happened after it. Pure.
 *
 * A turn is one clean hill. It begins with somebody's words, or with a yes they drew. An order stands in it once, where
 * it was last heard of, and its receipt tells the rest.
 */
import type { ChatMessage } from "@/terminal/account";
import { nights } from "../../../logic/at";
import { NOT_KNOWN_PLACED, lostId } from "../../../parts/order-facts";

/** What the conversation keeps for a yes (logic/confirmWith.ts). What came of it says the same, and better. */
export const YES = "✓ Confirmed";
/** After so long the last thing said is history: whoever comes back finds a clean hill, and the rest above it. */
export const COLD_MS = 6 * 3_600_000;

export type Piece =
  | { kind: "said"; m: ChatMessage }
  /** An answer that never came. */
  | { kind: "lost"; m: ChatMessage }
  | { kind: "order"; id: string; m: ChatMessage }
  /** Something the agent bought or sold by itself. */
  | { kind: "trade"; m: ChatMessage };
export interface Turn { key: string; atMs: number | null; ask: ChatMessage | null; pieces: Piece[] }

export function turnsOf(messages: readonly ChatMessage[]): Turn[] {
  const last = new Map<string, number>(); messages.forEach((m, i) => { if (m.order) last.set(m.order.id, i); });
  const all: Turn[] = [], open = (key: string, atMs: number | null, ask: ChatMessage | null) => { const t: Turn = { key, atMs, ask, pieces: [] }; all.push(t); return t; };
  messages.forEach((m, i) => {
    if (m.role === "owner") { open(m.id, m.at, m.text.trim() === YES ? null : m); return; }
    const t = all.at(-1) ?? open(`before-${m.id}`, m.at, null);
    if (m.order) { if (last.get(m.order.id) === i) t.pieces.push({ kind: "order", id: m.order.id, m }); return; }
    // An order nobody can say of whether it was placed is an order too, and not an answer.
    if (m.role === "agent" && m.text.startsWith(NOT_KNOWN_PLACED)) { t.pieces.push({ kind: "order", id: lostId(m), m }); return; }
    t.pieces.push({ kind: m.role === "event" ? "trade" : m.failed ? "lost" : "said", m });
  });
  // A yes whose order is told further down leaves nothing here.
  return all.filter((t) => t.ask || t.pieces.length);
}

/**
 * Does a new hill begin although nothing new was said? `open`: an order is under way that nobody has heard the end of.
 * What the agent bought and sold by itself in between is not talk: whoever comes back after a night of it finds a clean
 * hill, and all of it above.
 */
export function isCold(turns: readonly Turn[], nowMs: number, open: boolean): boolean {
  if (open) return false; const talk = turns.flatMap((t) => [...(t.ask ? [t.ask.at] : []), ...t.pieces.filter((p) => p.kind !== "trade").map((p) => p.m.at)]);
  // A line without a time is not called old.
  if (talk.length && talk.at(-1) === null) return false; return nowMs - Math.max(0, ...talk.map((at) => at ?? 0)) > COLD_MS;
}

/** The day that is written above a turn: only where another one begins. */
export function dayOf(turns: readonly Turn[], i: number, nowMs: number): number | null {
  const at = turns[i]?.atMs ?? null; if (at === null) return null; const before = turns.slice(0, i).reverse().find((t) => t.atMs !== null)?.atMs ?? null;
  return before === null ? (nights(at, nowMs) > 0 ? at : null) : nights(before, at) > 0 ? at : null;
}

// ── an answer ────────────────────────────────────────────────────────────────

/** A longer first sentence is not said big: it would fill the hill. */
export const BIGGEST = 150;
/** After these a dot ends no sentence. */
const SHORT = new Set(["e.g", "i.e", "vs", "approx", "ca", "etc", "mr", "mrs", "ms", "dr", "st", "a.m", "p.m", "u.s", "u.k", "inc", "corp", "co", "ltd"]);
const END = /([.!?…]+["”’»)\]*_]*(?=\s|$))|([。！？]+[」』”）*_]*)/gu;

/** Letters without the signs some minds put round them. An unfinished pair is still on its way. */
const bare = (s: string) => s.replace(/`+/g, "").replace(/^\s{0,3}#{1,6}\s+/, "").replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, "$2").replace(/\*\*|__/g, "");

export function answerOf(text: string): { head: string; rest: string[] } {
  const parts = text.replace(/\r/g, "").split(/\n+/).map((s) => s.trim()).filter(Boolean); if (!parts.length) return { head: "", rest: [] };
  const [first, ...rest] = parts as [string, ...string[]]; if (/^([-*•]|\d+[.)])\s/.test(first)) return { head: "", rest: parts };
  for (const m of first.matchAll(END)) {
    const to = m.index + m[0].length, said = first.slice(0, to), after = first.slice(to).trimStart(), word = /(\S+?)[.!?…]+\S*$/.exec(said)?.[1]?.toLowerCase().replace(/^[("“‘]+/, "") ?? "";
    // "$5 vs. Nvidia", "9 a.m. today", "J. Smith", "No. 5": the sentence goes on.
    if (m[1] && after && /^\.+/.test(m[1]) && (SHORT.has(word) || /^\p{L}$/u.test(word) || /^\p{Ll}/u.test(after) || (/^(no|nr)$/.test(word) && /^\d/.test(after)))) continue;
    return said.length > BIGGEST ? { head: "", rest: parts } : { head: bare(said), rest: after ? [after, ...rest] : rest };
  }
  // No end yet, or none at all: a short line is a sentence too.
  return first.length > BIGGEST ? { head: "", rest: parts } : { head: bare(first), rest };
}

export type Ink = { text: string; heavy: boolean };
/** One paragraph: whether it is one of a list, and which of its words are heavy. */
export function inkOf(line: string): { item: boolean; words: Ink[] } {
  const item = /^[-*•]\s+/.test(line), s = line.replace(/^[-*•]\s+/, "").replace(/^\s{0,3}#{1,6}\s+/, "").replace(/`+/g, ""), words: Ink[] = []; let at = 0;
  for (const m of s.matchAll(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g)) { if (m.index > at) words.push({ text: s.slice(at, m.index), heavy: false }); words.push({ text: m[2]!, heavy: true }); at = m.index + m[0].length; }
  if (at < s.length) words.push({ text: s.slice(at).replace(/\*\*|__/g, ""), heavy: false }); return { item, words: words.filter((w) => w.text) };
}

/** What a voice reader hears, and what is copied: the words without the signs. */
export const plainAnswer = (text: string) => text.replace(/\r/g, "").split("\n").map((l) => { const { item, words } = inkOf(l.trim()); return (item ? "- " : "") + words.map((w) => w.text).join(""); }).join("\n").trim();

// ── how he is, in one word ───────────────────────────────────────────────────
/** The same choice as merryman/mood.ts `wordOf`, as a key of the talk's own words. */
export function stateKey(state: string | null | undefined, o: { recovery?: boolean; expired?: boolean; needsOwner?: boolean } = {}): "stPaused" | "stNeeds" | "stTrading" | "stPractising" | "stWaking" | "stAsleep" | "stWaiting" | "stResting" | "stReady" {
  if (o.recovery) return "stPaused"; if (o.expired) return "stNeeds";
  switch (state) { case "live": return "stTrading"; case "paper": return "stPractising"; case "checking": return "stWaking"; case "not-running": return "stAsleep"; case "blocked": return o.needsOwner ? "stNeeds" : "stWaiting"; case "idle": return "stResting"; default: return "stReady"; }
}
