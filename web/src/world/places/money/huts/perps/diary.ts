/**
 * WHAT WAS RECORDED, as a diary: day by day, newest first, each line with what is known of its cause. A sum is made only
 * when every part of it was reported and nothing was cut off. Pure.
 */
import type { PerpsActivityItem, PerpsActivityResponse } from "@/lib/perps-activity";
import { nights } from "../../../../logic/at";
import { dollarsOf } from "../figures";
import { coinOf } from "./trade";

export type Cause = "exchange" | "settled" | "byStop" | "noNote" | "byYou" | "notMine";
export type Line =
  | { kind: "fill"; id: string; atMs: number; coin: string; up: boolean; what: "open" | "add" | "reduce" | "close" | "reverse" | "some"; /** Closed by the exchange, not by the agent. */ taken: boolean; cause: Cause | null; /** Undefined where nothing was closed, null where the result was not reported. */ result: number | null | undefined; size: string; price: string; fee: number | null }
  | { kind: "funding"; id: string; atMs: number; coin: string; hours: number; paid: number | null };
export type Day = { atMs: number; ago: number; lines: Line[] };
type Fill = Extract<PerpsActivityItem, { kind: "fill" }>;

/** Only the causes the worker writes down have a sentence. For its own order there is nothing to add; another word is not guessed at. */
export function causeOf(f: Pick<Fill, "attribution" | "tradeType">): Cause | null {
  if (f.tradeType === "market-settlement") return "settled";
  if (f.tradeType === "liquidation" || f.tradeType === "deleverage") return "exchange";
  return ({ "venue-forced": "exchange", "venue-stop": "byStop", "orphan-order": "noNote", "owner-recover": "byYou", "venue-unknown": "notMine" } as Record<string, Cause>)[f.attribution] ?? null;
}
const ends = (f: Fill) => f.effect === "reduce" || f.effect === "close" || f.effect === "reverse";
function lineOf(f: Fill): Line {
  const cause = causeOf(f);
  return { kind: "fill", id: f.id, atMs: f.timeMs, coin: coinOf(f.market), up: f.side === "long", what: f.effect === "unknown" ? "some" : f.effect, taken: cause === "exchange", cause, result: ends(f) ? dollarsOf(f.realizedMicro) : undefined, size: f.sizeExact, price: f.priceExact, fee: dollarsOf(f.feeMicro) };
}
/** Funding comes every hour: what one market paid or got in a day is one line. */
export function diaryOf(items: readonly PerpsActivityItem[], nowMs: number): Day[] {
  const days: Day[] = [], paid = new Map<string, { line: Extract<Line, { kind: "funding" }>; sum: bigint }>();
  for (const i of [...items].sort((a, b) => b.timeMs - a.timeMs)) {
    const ago = nights(i.timeMs, nowMs); let d = days[days.length - 1]; if (!d || d.ago !== ago) { d = { atMs: i.timeMs, ago, lines: [] }; days.push(d); }
    if (i.kind === "fill") { d.lines.push(lineOf(i)); continue; }
    const key = `${ago}:${i.market}`, was = paid.get(key);
    if (was) { was.sum += BigInt(i.paymentMicro); was.line.hours++; was.line.paid = dollarsOf(was.sum.toString()); }
    else { const line = { kind: "funding" as const, id: `day:${i.id}`, atMs: i.timeMs, coin: coinOf(i.market), hours: 1, paid: dollarsOf(i.paymentMicro) }; paid.set(key, { line, sum: BigInt(i.paymentMicro) }); d.lines.push(line); }
  }
  return days;
}

export type Sums = { ended: number; prices: number; fees: number; funding: number; total: number };
export type NoSum = "missing" | "cut" | "no-result";
/** A recorded gain does not contain its fee (worker/src/perps/paper.ts), so the fees come off here, once. */
export function sumsOf(a: Pick<PerpsActivityResponse, "items" | "unknownRows" | "truncated">): Sums | NoSum {
  if (a.unknownRows > 0) return "missing"; if (a.truncated) return "cut";
  let prices = 0n, fees = 0n, funding = 0n, ended = 0;
  for (const i of a.items) {
    if (i.kind === "funding") { funding += BigInt(i.paymentMicro); continue; }
    fees += BigInt(i.feeMicro); if (i.effect === "unknown" || (ends(i) && i.realizedMicro === null)) return "no-result";
    if (i.realizedMicro !== null) prices += BigInt(i.realizedMicro); if (i.effect === "close" || i.effect === "reverse") ended++;
  }
  const all = [prices, fees, funding, prices - fees + funding].map((n) => dollarsOf(n.toString())); if (all.some((n) => n === null)) return "no-result";
  return { ended, prices: all[0]!, fees: all[1]!, funding: all[2]!, total: all[3]! };
}
