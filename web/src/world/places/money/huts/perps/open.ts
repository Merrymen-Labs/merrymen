/** WHAT STANDS OPEN, as one sentence, and which of the trades is looked at first. Pure, from the worker's report. */
import type { PerpsReport } from "@merrymen/core";
import { farTo, feelOf, inTrades, tradeOf, wholeBook, type Trade } from "./trade";

export type Opened = {
  /** "of it": the whole book is known. "sum": only what is in the trades. "bare": not even that was reported. */
  say: "of" | "sum" | "bare";
  many: "One" | "Two" | "Three" | "Many";
  whole: number | null;
  inIt: number | null;
  trades: Trade[];
};
export function openedOf(r: Pick<PerpsReport, "collateralMicro" | "positions">): Opened {
  const trades = r.positions.map(tradeOf), whole = wholeBook(r), inIt = inTrades(r.positions), n = trades.length;
  return { say: inIt === null ? "bare" : whole === null ? "sum" : "of", many: n <= 1 ? "One" : n === 2 ? "Two" : n === 3 ? "Three" : "Many", whole, inIt, trades };
}

/** How near a trade is to its end: 0 is there, 1 is as far as when it began, more is better. Null where that is not known. */
export function nearness(t: Trade): number | null {
  if (t.gone === null || t.began === null || t.now === null) return null;
  const all = Math.abs(t.began - t.gone); if (!all) return null;
  return farTo(t, t.gone) === null ? 0 : Math.abs(t.now - t.gone) / all;
}
/** The first one to look at is the one that is nearest to its end. Where nobody knows, the one that was named first. */
export function firstToSee(trades: readonly Trade[]): string | null {
  let best: Trade | null = null, near = Infinity;
  for (const t of trades) { const n = nearness(t); if (n !== null && n < near) { near = n; best = t; } }
  return (best && near < 0.8 ? best : trades[0])?.market ?? null;
}
export const inDanger = (t: Trade) => feelOf(t) === "afraid";
