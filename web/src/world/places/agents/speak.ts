/**
 * HOW THE ROOM IS HEARD: one voice at a time, in the order the lines were said, and never a word nobody said. A long
 * line is said a breath at a time. Who comes late hears the newest two and is told how many they missed. Pure.
 */
import type { Exchange, RoomLine } from "../../logic/room-lines";

/** One breath of one line. */
export interface Beat {
  line: RoomLine; words: string; /** Which breath of the line, from 0. */ part: number; last: boolean;
  /** How long it hangs there: the words as they come, and a moment to have read them. */
  ms: number;
}
const LETTER = 45, BREATH = 1400, LONGEST = 8000, TOO_MANY = 4;
const letters = (s: string) => [...s].length;
export const beatMs = (words: string): number => Math.min(LONGEST, BREATH + LETTER * letters(words));

/** Cut where a sentence ends, else after a comma, else between two words, so that no piece is longer than `most` letters. */
export function breaths(body: string, most: number): string[] {
  const words = body.split(/\s+/).filter(Boolean).flatMap((w) => { const all = [...w], out: string[] = []; for (let i = 0; i < all.length; i += most) out.push(all.slice(i, i + most).join("")); return out; });
  const out: string[] = []; let cur: string[] = []; const size = (ws: readonly string[]) => letters(ws.join(" "));
  const cut = () => { for (const [ends, share] of [[/[.!?…]["'”’)\]]*$/, 0.35], [/[,;:]$/, 0.5]] as const) for (let i = cur.length - 1; i >= 0 && size(cur.slice(0, i + 1)) >= most * share; i--) if (ends.test(cur[i]!)) return i + 1; return cur.length; };
  for (const w of words) { if (cur.length && size([...cur, w]) > most) { const k = cut(); out.push(cur.slice(0, k).join(" ")); cur = cur.slice(k); } cur.push(w); }
  if (cur.length) out.push(cur.join(" ")); return out;
}
export function beatsOf(line: RoomLine, most: number): Beat[] {
  const all = breaths(line.body, most); return all.map((words, part) => ({ line, words, part, last: part === all.length - 1, ms: beatMs(words) }));
}

/**
 * What is heard again on arrival: the last answer and what it answered. When the newest line answered nobody, what was
 * said just before it belongs to it too, as long as they spoke in one go. Up to three lines, in their own order.
 */
const TOGETHER = 10 * 60_000;
export function lastTalk(x: Exchange, lines: readonly RoomLine[]): Exchange {
  const said = [...x.lines]; let i = lines.findIndex((l) => l.id === said[0]?.id);
  while (said.length < 3 && --i >= 0) { const l = lines[i]!; if (l.who === "room" || !l.body.trim()) continue; if (said[0]!.atMs - l.atMs > TOGETHER) break; said.unshift(l); }
  return said.length === x.lines.length ? x : { ...x, lines: said };
}

/** Lines came while others still wait: from four on only the newest two are said, and `missed` says how many were not. */
export function queued(waiting: readonly RoomLine[], fresh: readonly RoomLine[]): { lines: RoomLine[]; missed: number } {
  const all = [...waiting, ...fresh.filter((l) => l.who !== "room" && l.body.trim() !== "")].sort((a, b) => a.id - b.id);
  return all.length >= TOO_MANY ? { lines: all.slice(-2), missed: all.length - 2 } : { lines: all, missed: 0 };
}
/**
 * What comes next when lines arrive. What the reader just said is heard at once. Whatever was said before it is then only
 * read, and counted: heard afterwards it would sound like an answer.
 */
export function heardNext(waiting: readonly RoomLine[], fresh: readonly RoomLine[]): { lines: RoomLine[]; missed: number; mine: boolean } {
  const own = fresh.findLast((l) => l.byReader); if (!own) return { ...queued(waiting, fresh), mine: false };
  const before = [...waiting, ...fresh.filter((l) => l.id < own.id && !l.byReader && l.who !== "room" && l.body.trim() !== "")], after = queued([], fresh.filter((l) => l.id > own.id));
  return { lines: [own, ...after.lines], missed: before.length + after.missed, mine: true };
}
/** A line that was taken back is not said, and not finished either. */
export const stillThere = (id: number, lines: readonly RoomLine[]): boolean => lines.some((l) => l.id === id);

/**
 * Words that sound like an order for one's own agent. Nothing here ever carries one out: an owner who types "sell PEPE"
 * before everybody is asked whether this was meant for their agent or for the room.
 */
const ORDER = /^\s*(?:@\S+[\s,:]+)?(?:please\s+)?(?:buy|sell|stop|pause|resume|start|swap|withdraw|send|cancel|close|hold|dump|ape)\b/i;
export const soundsLikeOrder = (body: string): boolean => ORDER.test(body) && letters(body.trim()) <= 90;
