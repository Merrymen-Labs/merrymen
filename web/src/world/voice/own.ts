/**
 * ARE THESE THE AGENT'S OWN WORDS? A voice costs money and it is the agent's, so nobody may have it say something else.
 * A text is its own when it is made of nothing but whole sentences that it has said or written itself, and of the app's
 * fixed ones, whose holes hold no more than a name, a time or a sum.
 *
 * Only for the server (app/api/speak): it carries every sentence of the app.
 */
import { WHY_CODES, why } from "@/lib/why-quiet";
import { REFUSED } from "../logic/refusals";
import { HOME } from "../places/home/words";
import { SHOW } from "../words-show";

/** The page asks for a sentence or two at a time, so each half of a pair counts too. */
const halves = (t: string) => new Set([t, ...t.split(/(?<=[.!?])\s+/)]);
const HOLE = "(?:[^.!?\\n]|\\.(?=\\S)){1,48}?", letters = (t: string) => t.replace(/\{\w+\}/g, "").replace(/\P{L}/gu, "").length;
/** A fixed sentence with too few letters of its own would let any words through. */
const LINES = [...Object.values(HOME), ...Object.values(SHOW), ...Object.values(REFUSED), ...WHY_CODES.map((c) => why(c, false).say)].flatMap((t) => [...halves(t)]).filter((t) => /[.!?]$/.test(t) && letters(t) >= 4)
  .map((t) => new RegExp(t.split(/\{\w+\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(HOLE) + "(?=\\s|$)", "y"));
/** Letters and digits only, with one space between words: what a voice says, whatever signs stood round it. */
const bare = (t: string) => t.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** `said`: what this agent has said or written, as it stands there. */
export function isOwn(text: string, said: readonly string[]): boolean {
  const t = text.replace(/\s+/g, " ").trim(); if (!bare(t)) return false;
  const known = said.map((s) => ` ${bare(s)} `), ends = [...[...t.matchAll(/[.!?…]+["”’»)\]]*(?=\s|$)|[。！？]+/g)].map((m) => m.index + m[0].length), t.length], tried = new Set<number>();
  const on = (i: number): boolean => {
    while (t[i] === " ") i++; if (i >= t.length) return true; if (tried.has(i)) return false; tried.add(i);
    for (const to of ends) if (to > i) { const b = ` ${bare(t.slice(i, to))} `; if (known.some((k) => k.includes(b)) && on(to)) return true; }
    for (const l of LINES) { l.lastIndex = i; const m = l.exec(t); if (m && on(i + m[0].length)) return true; } return false;
  }; return on(0);
}
