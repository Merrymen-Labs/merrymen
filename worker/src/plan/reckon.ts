/**
 * PAID UNTIL WHEN: the whole arithmetic of the flat price, and nothing else. No clock, no store, no chain.
 *
 * NOBODY WRITES "PAID UNTIL" DOWN. It is worked out each time from what the chain says was paid, so there is no
 * second number that could drift from the first, and a payment read twice changes nothing.
 *
 *   WHOLE PERIODS ONLY. What is paid is credit; a period begins when the credit covers its price, and the rest
 *   stays as credit for the next one.
 *   A PERIOD GOES ON FROM WHERE THE LAST ONE ENDS, free days included. One paid after the end begins at the
 *   payment, never in the past.
 *   THE PRICE THE OWNER SAW. A payment counts at the price that gives it the most days among those that stood
 *   within PRICE_GRACE before it: whoever signs while the price is being changed has paid what the page said.
 *   DAYS ON WHICH THE HOUSE STOOD STILL ARE ADDED, to the free days as to the paid ones.
 */
import { DAY } from "./settings";

export interface PlanPayment {
  /** The block's own time, unix seconds. */
  at: number;
  block: number;
  logIndex: number;
  usd6: bigint;
}
/** A price and the moment it began to stand. */
export interface PlanPrice { from: number; usd6: bigint; days: number }
/** A stretch in which the house did not run. */
export interface Standstill { from: number; to: number }

/** How long a price that was changed still counts for a payment on its way. */
export const PRICE_GRACE = 2 * DAY;

export interface PlanFacts {
  /** The first real buy of any account of this owner; null: none yet, or none that could be found. */
  firstBuyAt: number | null;
  /** When the house first knew this owner's agent; null when nobody can say. */
  knownSince: number | null;
  payments: readonly PlanPayment[];
}

export interface PlanRules {
  freeDays: number;
  noticeDays: number;
  /** The start day; null while the house only watches. */
  since: number | null;
  prices: readonly PlanPrice[];
  standstills: readonly Standstill[];
}

export interface PlanStanding {
  state: "free" | "paid" | "resting";
  /** Up to when nothing more has to be paid, unix seconds. Null: no end is in sight, because the free days have not begun. */
  until: number | null;
  /** Whole periods paid so far. */
  periods: number;
  /** Paid, and not yet a whole period: the token's own units. */
  creditUsd6: bigint;
}

/** Sorted, and those that touch or overlap made one. */
function merged(all: readonly Standstill[]): Standstill[] {
  const out: Standstill[] = [];
  for (const s of [...all].filter((s) => s.to > s.from).sort((a, b) => a.from - b.from)) {
    const last = out[out.length - 1];
    if (last && s.from <= last.to) last.to = Math.max(last.to, s.to);
    else out.push({ ...s });
  }
  return out;
}

/** The moment `seconds` of running time after `from` are over: a standstill in between does not count. */
export function runningAfter(from: number, seconds: number, standstills: readonly Standstill[]): number {
  let at = from;
  let left = seconds;
  for (const s of merged(standstills)) {
    if (s.to <= at) continue;
    if (s.from >= at + left) break;
    left -= Math.max(0, s.from - at);
    at = s.to;
  }
  return at + left;
}

/** The offers a payment at this moment may count at: those that stood within the grace before it, or the first one ever. */
function offersAt(prices: readonly PlanPrice[], at: number): PlanPrice[] {
  const sorted = [...prices].sort((a, b) => a.from - b.from);
  const open = sorted.filter((p, i) => p.from <= at && (sorted[i + 1]?.from ?? Infinity) > at - PRICE_GRACE);
  return open.length > 0 ? open : sorted.slice(0, 1);
}

/** How many whole periods this credit buys, at the offer that gives the most days for it. */
function buy(credit: bigint, offers: readonly PlanPrice[]): { periods: number; days: number; left: bigint } {
  let best = { periods: 0, days: 0, left: credit };
  for (const o of offers) {
    if (o.usd6 <= 0n) continue;
    const n = credit / o.usd6;
    const days = Number(n) * o.days;
    const left = credit - n * o.usd6;
    if (days > best.days || (days === best.days && days > 0 && left > best.left)) best = { periods: Number(n), days, left };
  }
  return best;
}

export function reckon(facts: PlanFacts, rules: PlanRules, now: number): PlanStanding {
  const { standstills } = rules;
  const week = facts.firstBuyAt === null ? null : runningAfter(facts.firstBuyAt, rules.freeDays * DAY, standstills);
  const notice = rules.since !== null && facts.knownSince !== null && facts.knownSince < rules.since
    ? runningAfter(rules.since, rules.noticeDays * DAY, standstills) : null;
  const free = week === null ? null : Math.max(week, notice ?? week);

  // Payments in the chain's own order, and a new price as an event of its own: credit that did not cover the old
  // one may cover the new one, from the day it stands.
  type Event = { at: number; block: number; logIndex: number; usd6: bigint };
  const events: Event[] = [
    ...facts.payments.filter((p) => p.usd6 > 0n).map((p) => ({ at: p.at, block: p.block, logIndex: p.logIndex, usd6: p.usd6 })),
    ...rules.prices.map((p) => ({ at: p.from, block: -1, logIndex: -1, usd6: 0n })),
  ].filter((e) => e.at <= now).sort((a, b) => a.at - b.at || a.block - b.block || a.logIndex - b.logIndex);

  let credit = 0n;
  let periods = 0;
  let until = free;
  for (const e of events) {
    credit += e.usd6;
    const got = buy(credit, offersAt(rules.prices, e.at));
    if (got.periods === 0) continue;
    credit = got.left;
    periods += got.periods;
    if (until !== null) until = runningAfter(Math.max(until, e.at), got.days * DAY, standstills);
  }
  if (until === null) return { state: "free", until: null, periods, creditUsd6: credit };
  const state = now >= until ? "resting" : periods > 0 ? "paid" : "free";
  return { state, until, periods, creditUsd6: credit };
}
