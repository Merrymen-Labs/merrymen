/**
 * ALL TRADES, DAY BY DAY. Pure.
 *
 * The same coin turned back for the same reason twenty times a day is one line that says how often, and opens into the
 * twenty. Nothing else is folded: an order that reached the chain and failed may have cost a fee, so each of those stands
 * alone. What was not a buy or a sale stands among them quietly and is not counted.
 */
import { nights } from "../../../logic/at";
import type { OwnerTrade } from "../../../logic/owner-feed";

/** What the list shows. A trade whose side was not recorded is among the done ones and in neither of the two. */
export type Show = "all" | "done" | "bought" | "sold" | "turned";
export type Line = { key: string; t: OwnerTrade; /** More than one: all of them, newest first. */ all: OwnerTrade[] };
export interface Day { key: string; /** Nights ago. Null: the time was not read. */ nights: number | null; atMs: number | null; lines: Line[] }

export const wentThrough = (t: OwnerTrade) => t.op === "trade" && (t.outcome === "landed" || t.outcome === "paper");
export const didNot = (t: OwnerTrade) => t.op === "trade" && (t.outcome === "refused" || t.outcome === "reverted" || t.outcome === "dropped");
export const onTheWay = (t: OwnerTrade) => t.op === "trade" && (t.outcome === "pending" || t.outcome === "unknown");

export interface Count { real: number; practice: number; back: number; way: number }
export function countOf(all: readonly OwnerTrade[]): Count {
  return { real: all.filter((t) => t.op === "trade" && t.outcome === "landed").length, practice: all.filter((t) => t.op === "trade" && t.outcome === "paper").length, back: all.filter(didNot).length, way: all.filter(onTheWay).length };
}
export const shown = (all: readonly OwnerTrade[], show: Show) => all.filter((t) => (show === "all" ? true : show === "turned" ? didNot(t) : wentThrough(t) && (show === "done" || t.side === (show === "bought" ? "buy" : "sell"))));

const keyOf = (t: OwnerTrade, i: number) => t.key ?? `${t.atMs ?? "?"}:${t.token ?? ""}:${i}`;

export function daysOf(all: readonly OwnerTrade[], nowMs: number): Day[] {
  const days: Day[] = [];
  all.forEach((t, i) => {
    const n = t.atMs === null ? null : Math.max(0, nights(t.atMs, nowMs)), key = n === null ? "?" : String(n); let d = days.find((x) => x.key === key); if (!d) days.push((d = { key, nights: n, atMs: t.atMs, lines: [] }));
    const like = t.op === "trade" && t.outcome === "refused" && (t.token || t.symbol) ? d.lines.find((l) => l.t.op === "trade" && l.t.outcome === "refused" && l.t.side === t.side && l.t.rule === t.rule && (t.token ?? t.symbol) === (l.t.token ?? l.t.symbol)) : undefined;
    if (like) like.all.push(t); else d.lines.push({ key: keyOf(t, i), t, all: [t] });
  });
  // A day nobody could read comes last.
  return days.sort((a, b) => (a.nights ?? 1e9) - (b.nights ?? 1e9));
}
