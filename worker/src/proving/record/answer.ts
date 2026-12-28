/** WHAT ANYBODY MAY READ OF THE THREE RECORDS. Pure: what stands in the tables goes in, the page's answer comes out. Pretend money, all of it; a loss is a number like a gain. */
import { DAY, utc } from "./calendar";
import { ACCOUNTS, type AccountName, type Played } from "./lines";
import { KEYS, SHARED, type Key } from "./rules";
import type { Standing } from "./store";

/** Dollars. `fall`: the deepest fall from the highest point, a share. `cost`: what the order book cost beside the mark. `funding`: paid. */
export interface AccountAnswer { start: number; worth: number; fall: number; trades: number; cost: number; funding: number }
/** Where a record stands after its last line, worked out from all of them. */
export interface Summary {
  since: string;
  /** Of the last valuation; null: none yet. */
  at: string | null;
  accounts: Record<AccountName, AccountAnswer>;
  rounds: number; missed: number; jumps: number;
  dead: { why: "fall" | "too-little"; at: string } | null;
  /** What the $1,000 account holds. */
  holds: { name: string; side: "long" | "short"; usd: number }[];
  curve: { at: string; big: number; spy: number; btc: number }[];
  rules: string;
}
export interface RecordEntry extends Summary { key: Key; number: number; rest: number; last: { n: number; hash: string } }
export type RecordAnswer = { on: false } | { on: true; at: string; records: RecordEntry[] };

const POINTS = 60;
const cents = (x: number) => Math.round(x * 100) / 100, short = (x: number) => Number(x.toFixed(6));
/** At most 60 of them, evenly, the last one always. */
const thin = <T>(all: readonly T[]): T[] => { const step = Math.max(1, Math.ceil(all.length / POINTS)); return all.filter((_, i) => (all.length - 1 - i) % step === 0); };

export function summary(s: Played): Summary {
  const made = [...s.rounds.values()];
  return {
    since: s.began!.at, at: s.marked,
    accounts: Object.fromEntries(ACCOUNTS.map((k) => { const a = s.accounts[k]; return [k, { start: a.start, worth: cents(a.worth), fall: short(a.fall), trades: a.trades, cost: short(a.cost), funding: short(a.funding) }]; })) as Summary["accounts"],
    rounds: made.filter((x) => x === "round").length, missed: made.filter((x) => x === "missed").length, jumps: s.signals.filter((x) => x.go).length,
    dead: s.dead && { why: s.dead.why, at: s.dead.at },
    holds: Object.entries(s.accounts.big.units).map(([id, u]) => ({ name: s.held.get(Number(id))!.name, side: u > 0 ? "long" as const : "short" as const, usd: cents(Math.abs(u) * s.px[id]!) })).sort((a, b) => b.usd - a.usd),
    curve: thin(s.curve).map(([at, big, spy, btc]) => ({ at, big: cents(big), spy: cents(spy), btc: cents(btc) })),
    rules: s.began!.rules.slice(0, 16),
  };
}

export function recordAnswer(read: { records: Standing[]; alive: number | null } | null): RecordAnswer {
  if (!read?.records.length) return { on: false };
  const records = read.records.map(({ record, number, n, hash, body }): RecordEntry => {
    const { since, at, ...more } = body;
    // What a dollar at rest would have brought by the last valuation.
    return { key: record, number, since, at, ...more, rest: short((1 + SHARED.rest) ** ((at ? Date.parse(at) - Date.parse(since) : 0) / (365.25 * DAY)) - 1), last: { n, hash } };
  });
  records.sort((a, b) => KEYS.indexOf(a.key) - KEYS.indexOf(b.key) || a.number - b.number);
  return { on: true, at: utc(Math.max(read.alive ?? 0, ...records.map((r) => Date.parse(r.at ?? r.since)))), records };
}
