/**
 * WHAT ONE OPEN TRADE MEANS, for somebody who never heard of leverage: what it needs to win, what is in it, what it is
 * worth, and where it ends. Read from the worker's report and from nothing else; what was not reported is null, and the
 * page says that it is not known. Pure: no clock, no request.
 */
import type { PerpsReport } from "@merrymen/core";
import { dollarsOf, number, sumOf } from "../figures";

export type Position = PerpsReport["positions"][number];
export type Trade = {
  market: string;
  /** "BTC" */
  coin: string;
  /** It wins when the price rises. Otherwise it wins when the price falls. */
  up: boolean;
  /** So many times as much as the price does. */
  times: number | null;
  /** So much of the coin, always more than nothing. */
  size: number | null;
  began: number | null;
  now: number | null;
  /** Here I get out by myself. Null: no such order was seen resting. */
  stop: number | null;
  /** Here the exchange closes it, and next to nothing is left. Null: not reported. */
  gone: number | null;
  /** Dollars: what is in it, what it has made or lost, and the two together. */
  inIt: number | null;
  made: number | null;
  worth: number | null;
  /** About what would be left if I got out exactly at the stop. A price that jumps can leave less. */
  atStop: number | null;
};

export const coinOf = (market: string) => market.replace(/-PERP$/, "");

export function tradeOf(p: Position): Trade {
  const up = p.side === "long", began = number(p.entryPrice), lot = number(p.baseAmount), size = lot === null ? null : Math.abs(lot), stop = number(p.stopTrigger);
  const inIt = dollarsOf(p.marginMicro), made = dollarsOf(p.unrealizedMicro);
  const left = inIt === null || stop === null || began === null || size === null ? null : inIt + (stop - began) * size * (up ? 1 : -1);
  return {
    market: p.market, coin: coinOf(p.market), up, times: p.leverage, size, began, now: number(p.markPrice), stop, gone: number(p.liqPrice),
    inIt, made, worth: dollarsOf(sumOf([p.marginMicro, p.unrealizedMicro])), atStop: left === null ? null : Math.max(0, left),
  };
}

/** How far the price still has to go to get there, in per cent of what it is now. Null when it is already past it, or when one of the two is not known. */
export function farTo(t: Trade, end: number | null): number | null {
  if (t.now === null || end === null || t.now <= 0) return null;
  const by = ((t.up ? t.now - end : end - t.now) / t.now) * 100;
  return by >= 0 ? by : null;
}

/** What it would be if the price stood there: plain arithmetic, before fees, and nothing that anybody promised. */
export type If = { price: number; ends: "stop" | "gone" | null; worth: number | null };
export function ifAt(t: Trade, price: number): If {
  const past = (end: number | null) => end !== null && (t.up ? price <= end : price >= end);
  if (past(t.gone)) return { price, ends: "gone", worth: null };
  if (past(t.stop)) return { price, ends: "stop", worth: t.atStop };
  return { price, ends: null, worth: t.inIt === null || t.began === null || t.size === null ? null : Math.max(0, t.inIt + (price - t.began) * t.size * (t.up ? 1 : -1)) };
}

/** All that is in the open trades together: the most that they can lose. */
export const inTrades = (list: readonly Position[]): number | null => dollarsOf(sumOf(list.map((p) => p.marginMicro)));
/** The whole practice book: what is in it, and what the open trades have made or lost since. Unknown as soon as one part of it is. */
export const wholeBook = (r: Pick<PerpsReport, "collateralMicro" | "positions"> | null): number | null => (r ? dollarsOf(sumOf([r.collateralMicro, ...r.positions.map((p) => p.unrealizedMicro)])) : null);

/**
 * THE LAND ONE TRADE STANDS ON. Left is always worse and right is always better, also for a trade that wins when the
 * price falls; how high it is, is what the trade is worth. All in shares of the picture, 0 to 1.
 */
export type Land = {
  /** Where the land breaks off. Null: nobody knows where, and it goes into the fog. */
  edge: number | null;
  began: number | null;
  stop: number | null;
  now: number | null;
  /** The more times it moves with the price, the steeper. */
  steep: number;
  share(price: number): number;
  /** And back. Null where no price is known at all. */
  price(share: number): number | null;
};
export const FROM = 0.13, TO = 0.86;
const FOG = 0.4;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function landOf(t: Trade): Land {
  const side = t.up ? 1 : -1, steep = t.times === null ? 0.45 : clamp(1 - Math.exp(-t.times / 5), 0.18, 0.95);
  const known = [t.began, t.now, t.stop, t.gone].filter((x): x is number => x !== null).map((x) => x * side);
  if (!known.length) return { edge: null, began: null, stop: null, now: null, steep, share: () => 0.5, price: () => null };
  // The cliff stands at the left. Where it is not known, the fog begins well left of everything that is.
  const low = t.gone === null ? Math.min(...known) : t.gone * side, high = Math.max(...known), from = t.gone === null ? FOG : FROM, span = Math.max(high - low, Math.abs(high) * 1e-6, 1e-12);
  const share = (x: number) => clamp(from + ((x * side - low) / span) * (TO - from)), at = (x: number | null) => (x === null ? null : share(x));
  return { edge: t.gone === null ? null : FROM, began: at(t.began), stop: at(t.stop), now: at(t.now), steep, share, price: (s) => Math.max(0, (low + ((s - from) / (TO - from)) * span) * side) };
}

/** How the one on this land feels. Near the edge is worse than a little below the beginning. */
export type Feel = "glad" | "calm" | "uneasy" | "afraid" | "lost";
export function feelOf(t: Trade): Feel {
  if (t.now === null || t.began === null || t.began <= 0) return "lost";
  const left = farTo(t, t.gone), whole = t.gone === null ? null : (Math.abs(t.began - t.gone) / t.began) * 100;
  if (t.gone !== null && (left === null || (whole !== null && left < whole * 0.35))) return "afraid";
  const by = ((t.now - t.began) / t.began) * (t.up ? 1 : -1);
  return by > 0.0005 ? "glad" : by < -0.0005 ? "uneasy" : "calm";
}
