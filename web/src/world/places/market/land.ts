/**
 * THE PRICES OF ONE WINDOW AS LAND: one place for every bar, a hole where nothing was traded, and the agents that say
 * when they got in. Pure. What is not known is null, and nothing is drawn or said across a hole.
 */
import { withGaps, type Bar, type Seat } from "@/terminal/bars";

export interface Land {
  /** One entry for each step of time. Null: nobody traded, so nobody knows a price. */
  line: ({ t: number; v: number } | null)[];
  bars: (Bar | null)[];
  /** The first and the last bar that is known, the dearest and the cheapest moment, as places in the line. */
  first: number; last: number; hi: number; lo: number;
  holes: number;
  /** From the first bar's open to the last close, in per cent. Null: there is only one, or it began at nothing. */
  change: number | null;
}

export function landOf(bars: readonly Bar[]): Land | null {
  if (!bars.length) return null;
  const all = withGaps(bars).data.map((b): Bar | null => (b.close === undefined ? null : (b as Bar)));
  const known = all.flatMap((b, i) => (b ? [i] : [])), first = known[0]!, last = known.at(-1)!;
  let hi = first, lo = first, holes = 0;
  all.forEach((b, i) => { if (!b) { if (all[i - 1]) holes++; return; } if (b.close > all[hi]!.close) hi = i; if (b.close < all[lo]!.close) lo = i; });
  const from = all[first]!.open, to = all[last]!.close;
  return { line: all.map((b) => (b ? { t: b.time, v: b.close } : null)), bars: all, first, last, hi, lo, holes, change: known.length > 1 && from > 0 ? ((to - from) / from) * 100 : null };
}

/** In a low window the sign that stops everything hangs over the newest price. The land ends before it: `free` is the part of the width that nobody walks on. */
export function endsEarlier(land: Land, free: number): Land {
  const more = Math.round((land.line.length * free) / (1 - free)); return more > 0 && land.line.length > 1 ? { ...land, line: [...land.line, ...Array.from({ length: more }, () => null)] } : land;
}

/** The bar that is nearest to a place on the land, 0 at its left end and 1 at its right. Never a hole. */
export function nearest(land: Land, at: number): number {
  const want = Math.max(0, Math.min(1, at)) * (land.line.length - 1); let best = land.last, far = Infinity;
  land.line.forEach((p, i) => { const d = Math.abs(i - want); if (p && d < far) { far = d; best = i; } }); return best;
}
/** One bar further, over a hole if there is one, and never beyond an end. */
export function stepped(land: Land, from: number, by: number): number {
  let i = from, left = Math.abs(by); const way = Math.sign(by); while (left > 0) { let j = i + way; while (j >= 0 && j < land.line.length && !land.line[j]) j += way; if (j < 0 || j >= land.line.length) break; i = j; left--; } return i;
}
/** Where a bar stands, for the picture. */
export const placeOf = (land: Land, i: number): number => (land.line.length > 1 ? i / (land.line.length - 1) : 0);

export const FLAG = "who:";
/** An entry that is no settled trade is never drawn as one: practice, an estimate from before the trade, or nobody knows. */
export const isPractice = (s: Pick<Seat, "paper" | "basisSource">): boolean => s.paper || s.basisSource !== "receipt";
/** Who got in while this window was open, one flag each. */
export function flagsOf(land: Land | null, seats: readonly Seat[]): { t: number; id: string; practice: boolean }[] {
  if (!land) return []; const from = land.line[land.first]!.t, step = land.line.length > 1 ? Math.max(0, (land.line[land.last]!.t - from) / Math.max(1, land.last - land.first)) : 0, to = land.line[land.last]!.t + step;
  return seats.filter((s) => s.time >= from && s.time <= to && s.price > 0).map((s) => ({ t: s.time, id: FLAG + s.slug, practice: isPractice(s) }));
}
