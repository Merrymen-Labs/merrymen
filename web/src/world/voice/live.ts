/**
 * WHAT NOBODY COULD RECORD, SAID ALL THE SAME: a trade with its sum and its reason, an answer in the talk. Our server has it
 * made and hands back the sound and when each word begins; from there on it is a recording like the others. Only what the
 * agent itself has said may be asked for, and only when `allowed.ts` says yes.
 *
 * A longer text is asked for a sentence or two at a time, so that its beginning is heard at once: the next piece is fetched
 * while the one before is spoken. Whatever goes wrong, the words stand on the page, and the small sound is there as before.
 */
import { find, mayLeave, restFor, wanted } from "./allowed";
import { known, open, say as recorded, speak, type Got } from "./player";
import type { Body, Told } from "./types";

export { find, wanted } from "./allowed";
/** The server takes three hundred letters. A piece is shorter, unless one sentence is not. */
const PIECE = 180, MOST = 290, FIRST = 24;
/** Bytes of so many pieces stay here, so that "show me again" asks nobody. */
const KEPT = 24;
const END = /[.!?…]+["”’»)\]]*(?=\s+[^\p{Ll}\s]|\s*$)|[。！？]+/gu;

export type Piece = { text: string; /** How many words stand before it. */ from: number };
/** `most`: about so many letters are said, and then to the end of the sentence. */
export function pieces(text: string, most: number): Piece[] {
  const ends = [...text.matchAll(END)].map((m) => m.index + m[0].length); if ((ends.at(-1) ?? 0) < text.trimEnd().length) ends.push(text.length);
  const words = [...text.matchAll(/\S+/g)].map((m) => m.index), out: Piece[] = []; let at = 0, said = 0;
  const add = (to: number) => { const t = text.slice(at, to).replace(/\s+/g, " ").trim(); if (t) { out.push({ text: t, from: words.filter((w) => w < at).length }); said += t.length; } at = to; };
  for (let i = 0; i < ends.length && said < most;) {
    let to = ends[i++]!; const first = out.length === 0; while (i < ends.length && ends[i]! - at <= PIECE && (!first || to - at < FIRST) && said + ends[i]! - at <= most) to = ends[i++]!;
    // A sentence that is longer than the server takes is parted where somebody would draw breath.
    while (to - at > MOST) { const s = text.slice(at, at + MOST), cut = Math.max(s.lastIndexOf(", "), s.lastIndexOf("; "), s.lastIndexOf(": ")) + 1 || s.lastIndexOf(" ") || MOST; add(at + (cut > 60 ? cut : s.lastIndexOf(" ") > 0 ? s.lastIndexOf(" ") : MOST)); if (said >= most) return out; }
    if (said && said + to - at > most) break; add(to);
  } return out;
}

type Raw = { data: ArrayBuffer; words: number[] };
const raws = new Map<string, Promise<Raw | null>>();
/** One piece from the server, asked for once. */
function fetched(who: Body, text: string): Promise<Raw | null> {
  const key = `${who}:${text}`; let p = raws.get(key); if (p) return p; if (!mayLeave()) return Promise.resolve(null);
  p = (async () => {
    try {
      const r = await fetch("/api/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, figure: who }), signal: AbortSignal.timeout(15_000) });
      if (!r.ok) { const wait = Number(r.headers.get("retry-after")); if (wait > 0) restFor(wait); else if (r.status === 401 || r.status === 503) restFor(600); return null; }
      return { words: (r.headers.get("x-words") ?? "").split(",").filter(Boolean).map((ms) => Number(ms) / 1000), data: await r.arrayBuffer() };
    } catch { return null; }
  })(); raws.set(key, p); void p.then((x) => { if (!x) raws.delete(key); }); for (const old of raws.keys()) { if (raws.size <= KEPT) break; raws.delete(old); } return p;
}
async function get(who: Body, text: string): Promise<{ got: Got; secs: number; words: number[] } | null> {
  const r = await fetched(who, text), g = r && (await open(`speak:${who}:${text}`, r.data)); return g ? { got: g, secs: g.b.duration - g.from, words: r.words.map((w) => Math.max(0, w - g.from)) } : null;
}

/** Is there nothing to send, because it was recorded, or nobody to send it to? Where the owner has said yes and the server has not answered yet, it is asked for the next time. */
const here = (who: Body, text: string) => { const v = known(who); if (!v || v.lines[text] || v.same?.[text] !== undefined) return true; if (mayLeave()) return false; if (wanted()) void find(); return true; };
/** The same as the player's `say`, for any words. */
export function say(who: Body, text: string, o: Told, patience: number, most: number): () => void {
  const bits = here(who, text) ? [] : pieces(text, most); if (!bits.length) return recorded(who, text, o, patience); let over = false, stop = () => {};
  const next = (i: number) => {
    const b = bits[i], after = bits[i + 1]; if (over) return; if (!b) { over = true; o.end(); return; }
    stop = speak(async () => { const r = await get(who, b.text); if (r && after) void get(who, after.text); return r; }, { word: (n) => o.word(b.from + n), end: () => next(i + 1), none: () => { if (over) return; over = true; if (i) o.end(); else o.none(); } }, i ? 5 : patience);
  }; next(0); return () => { over = true; stop(); };
}
/** It will be said in a moment: its beginning is fetched now. */
export function ready(who: Body, text: string, most: number) { const b = here(who, text) ? undefined : pieces(text, most)[0]; if (b) void get(who, b.text); }
export const may = mayLeave;
export function forgetLiveForTest() { raws.clear(); }
