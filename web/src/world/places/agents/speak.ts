/**
 * HOW THE ROOM IS HEARD: one voice at a time, in the order the lines were said, and never a word nobody said. A long
 * line is said a breath at a time. Who comes late hears the newest two and is told how many they missed. Pure.
 */
import { lastExchange, type Exchange, type RoomLine } from "../../logic/room-lines";

/** One breath of one line. */
export interface Beat {
  line: RoomLine; words: string; /** Which breath of the line, from 0. */ part: number; last: boolean;
  /** How long it hangs there: the words as they come, and a moment to have read them. */
  ms: number;
}
const LETTER = 45, BREATH = 1400, LONGEST = 8000, TOO_MANY = 4;
const letters = (s: string) => [...s].length;
export const beatMs = (words: string): number => Math.min(LONGEST, BREATH + LETTER * letters(words));

const STOP = /[.!?…]["'”’)\]]*$/, PAUSE = /[,;:]$/, ALONE = 14;
/** Cut where a sentence ends, else after a comma, else between two words, so that no piece is longer than `most` letters. No last word is left to hang there alone. */
export function breaths(body: string, most: number): string[] {
  const words = body.split(/\s+/).filter(Boolean).flatMap((w) => { const all = [...w], out: string[] = []; for (let i = 0; i < all.length; i += most) out.push(all.slice(i, i + most).join("")); return out; });
  const out: string[] = []; let cur: string[] = []; const size = (ws: readonly string[]) => letters(ws.join(" "));
  const cut = () => { for (const [ends, share] of [[STOP, 0.35], [PAUSE, 0.5]] as const) for (let i = cur.length - 1; i >= 0 && size(cur.slice(0, i + 1)) >= most * share; i--) if (ends.test(cur[i]!)) return i + 1; return cur.length; };
  for (const w of words) { if (cur.length && size([...cur, w]) > most) { const k = cut(); out.push(cur.slice(0, k).join(" ")); cur = cur.slice(k); } cur.push(w); }
  if (cur.length) out.push(cur.join(" "));
  const last = out.at(-1), before = out.at(-2); if (!last || !before || letters(last) >= ALONE || STOP.test(before)) return out;
  // The two of them are shared out anew: after a comma if there is one, else as near to the middle as it goes.
  const ws = `${before} ${last}`.split(" "), half = size(ws) / 2, off = (i: number) => Math.abs(size(ws.slice(0, i)) - half) - (PAUSE.test(ws[i - 1]!) || STOP.test(ws[i - 1]!) ? most * 0.4 : 0);
  const at = ws.map((_, i) => i).filter((i) => i > 0 && size(ws.slice(0, i)) <= most && size(ws.slice(i)) <= most).sort((a, b) => off(a) - off(b))[0];
  return at === undefined ? out : [...out.slice(0, -2), ws.slice(0, at).join(" "), ws.slice(at).join(" ")];
}
export function beatsOf(line: RoomLine, most: number): Beat[] {
  const all = breaths(line.body, most); return all.map((words, part) => ({ line, words, part, last: part === all.length - 1, ms: beatMs(words) }));
}

/**
 * What is heard again on arrival: the last answer and what it answered. When the newest line answered nobody, what was
 * said just before it belongs to it too, as long as they spoke in one go. Up to three lines, in their own order.
 *
 * One voice alone is no talk. Then the last time somebody was answered is told first, and after it all that was said
 * since: nothing in between is left out, every line carries its own hour, and it stays short enough to be listened to.
 */
const TOGETHER = 10 * 60_000, BACK = 3 * 3_600_000, MOST = 5;
export function lastTalk(x: Exchange, lines: readonly RoomLine[]): Exchange {
  const all = lines.filter((l) => l.who !== "room" && l.body.trim() !== ""), said = [...x.lines], end = all.findIndex((l) => l.id === said.at(-1)?.id); let i = all.findIndex((l) => l.id === said[0]?.id);
  while (said.length < 3 && --i >= 0) { const l = all[i]!; if (said[0]!.atMs - l.atMs > TOGETHER) break; said.unshift(l); }
  if (said.length === 1 && end > 0) {
    const last = all[end]!, k = all.slice(0, end).findLastIndex((l) => l.who === "agent" && l.quote?.kind === "here" && last.atMs - l.atMs <= BACK);
    const told = k < 0 ? [] : [...(lastExchange(all.slice(0, k + 1), last.atMs)?.lines ?? []), ...all.slice(k + 1, end + 1)]; if (told.length > 2 && told.length <= MOST) return { ...x, lines: told };
  }
  return said.length === x.lines.length ? x : { ...x, lines: said };
}

/** Lines came while others still wait: from four on only the newest two are said, and `missed` says how many were not. What is still `told` from the arrival is no crowd, and is told to its end. */
export function queued(waiting: readonly RoomLine[], fresh: readonly RoomLine[], told = 0): { lines: RoomLine[]; missed: number } {
  const all = [...waiting, ...fresh.filter((l) => l.who !== "room" && l.body.trim() !== "")].sort((a, b) => a.id - b.id);
  return all.length - told >= TOO_MANY ? { lines: all.slice(-2), missed: all.length - 2 } : { lines: all, missed: 0 };
}
/**
 * What comes next when lines arrive. What the reader just said is heard at once. Whatever was said before it is then only
 * read, and counted: heard afterwards it would sound like an answer.
 */
export function heardNext(waiting: readonly RoomLine[], fresh: readonly RoomLine[], told = 0): { lines: RoomLine[]; missed: number; mine: boolean } {
  const own = fresh.findLast((l) => l.byReader); if (!own) return { ...queued(waiting, fresh, told), mine: false };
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
