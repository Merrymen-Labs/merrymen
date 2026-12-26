/**
 * WHAT ANYBODY MAY READ OF THE PROVING GROUND: where each way stands, how many coin-flippers it is ahead of, and what the
 * gate said last. Pure: the rows go in (store.ts readDays), the page's answer comes out.
 *
 * It is on paper, all of it, and every way started with the same $100. A loss is a number like a gain.
 */
import type { GateSaid } from "./book";
import { GATE, SURE_PERCENT } from "./gate";
import { FLIPPERS, RULES, START, WAY_KEYS, wayId, type WayKey } from "./rules";
import type { readDays } from "./store";

/** `way`, and what 50, 500 and 950 of the 1,000 flippers have at most, at the end of a day. Dollars. */
export interface CurvePoint { day: string; way: number; low: number | null; mid: number | null; high: number | null }
export interface WayAnswer {
  key: WayKey | "nothing";
  /** Its first day, and the days since. */
  since: string;
  days: number;
  /** Purchases that are over, and that are not. */
  trades: number;
  open: number;
  stake: number;
  dollars: number;
  /** What the middle one of its trades brought, a share of the stake. */
  middle: number | null;
  ahead: number | null;
  /** Null: not asked yet. */
  gate: GateSaid | null;
  curve: CurvePoint[];
}
export type ProvingAnswer = { on: false } | {
  on: true;
  /** When the chain was last looked at, unix time. */
  at: number;
  since: string;
  start: number;
  flippers: number;
  /** How many coins there were to choose from then. */
  coins: number;
  gate: { days: number; trades: number; ahead: number; sure: number; every: number };
  ways: WayAnswer[];
};

const POINTS = 60;
const WRITTEN = new Set(RULES.map(wayId));
/** Without a look for this long nobody is at work there, whatever the setting says. */
const SILENT_SEC = 2 * 86_400;
const iso = (day: number) => new Date(day * 86_400_000).toISOString().slice(0, 10);
/** At most 60 of them, evenly, the last one always. */
const thin = <T>(all: readonly T[]): T[] => { const step = Math.max(1, Math.ceil(all.length / POINTS)); return all.filter((_, i) => (all.length - 1 - i) % step === 0); };

export function provingAnswer(read: Awaited<ReturnType<typeof readDays>>, nowSec: number): ProvingAnswer {
  if (!read?.newest || !read.days.length || nowSec - read.newest.at > SILENT_SEC) return { on: false };
  const ways: WayAnswer[] = [];
  for (const key of WAY_KEYS) {
    // A changed rule is another way under the same key: the one that is at work now, then the one that is written down now, then the younger one.
    const mine = read.days.filter((d) => d.way.startsWith(`${key}.`)), named = [...new Set(mine.map((d) => d.way))].map((way) => mine.filter((d) => d.way === way));
    const now = (d: typeof mine) => Number(WRITTEN.has(d[0]!.way)), rows = named.sort((a, b) => b.at(-1)!.day - a.at(-1)!.day || now(b) - now(a) || b[0]!.day - a[0]!.day)[0];
    if (!rows) continue;
    const first = rows[0]!, last = rows.at(-1)!;
    ways.push({
      key, since: iso(first.day), days: last.day - first.day, trades: last.trades, open: last.open, stake: last.stake, dollars: last.dollars, middle: last.middle, ahead: last.ahead,
      gate: rows.reduce<GateSaid | null>((a, r) => r.gate ?? a, null), curve: thin(rows).map((r) => ({ day: iso(r.day), way: r.dollars, low: r.low, mid: r.mid, high: r.high })),
    });
  }
  const oldest = [...ways].sort((a, b) => b.days - a.days)[0];
  if (!oldest) return { on: false };
  ways.push({ key: "nothing", since: oldest.since, days: oldest.days, trades: 0, open: 0, stake: 0, dollars: START, middle: null, ahead: null, gate: null, curve: oldest.curve.map((p) => ({ day: p.day, way: START, low: null, mid: null, high: null })) });
  return { on: true, at: read.newest.at, since: oldest.since, start: START, flippers: FLIPPERS, coins: read.newest.choice, gate: { days: GATE.days, trades: GATE.trades, ahead: GATE.ahead, sure: SURE_PERCENT, every: GATE.everyDays }, ways };
}
