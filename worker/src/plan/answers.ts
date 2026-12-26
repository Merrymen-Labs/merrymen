/**
 * WHAT THE LEDGER OF THE FLAT PRICE ANSWERS, to an owner about their own agent and to the operator about the fleet.
 * Reading only: an answer is worked out from the rows and written nowhere.
 */
import type { Db } from "../db";
import { paymentsRead, planStandings, scanMark } from "./pass";
import { DAY, type PlanMode, type PlanSettings } from "./settings";
import { markOf, paidSince, planTablesThere, readStandstills } from "./store";

const usd = (v: bigint): number => Number(v) / 1e6;

/** One owner's own answer. `unread`: the payments could not be read, and then nothing rests because of them. */
export interface OwnPlan {
  state: "free" | "paid" | "resting" | "unread";
  /** Unix seconds up to which nothing more has to be paid; null: the free days have not begun, or it could not be read. */
  until: number | null;
  /** Paid, and not yet a whole period, in dollars. */
  credit: number;
  price: number;
  days: number;
  freeDays: number;
  /** Where a payment goes, and in which token. */
  payTo: string;
  /** How many payments were counted so far. The next one bears the number after it, and one number is paid once (web/src/lib/plan-pay.ts). */
  paid: number;
  /** The payments were read within the hour: what was sent before that is counted. */
  fresh: boolean;
  /** The last payment that was counted. */
  last: { txHash: string; at: number; usd: number } | null;
}

export async function ownPlan(db: Db | null, s: PlanSettings, owner: string, now: number): Promise<OwnPlan> {
  const said = { price: usd(s.priceUsd6), days: s.days, freeDays: s.freeDays, payTo: s.addresses[0]! };
  if (!db || !(await planTablesThere(db))) return { state: "unread", until: null, credit: 0, paid: 0, fresh: false, last: null, ...said };
  const [o] = await planStandings(db, s, owner, now);
  const last = o!.last ? { txHash: o!.last.txHash, at: o!.last.at, usd: usd(o!.last.usd6) } : null;
  const { state, until, creditUsd6 } = o!.standing, paid = o!.payments.length, fresh = await paymentsRead(db, s, now);
  if (state === "resting" && !fresh) return { state: "unread", until: null, credit: usd(creditUsd6), paid, fresh, last, ...said };
  return { state, until, credit: usd(creditUsd6), paid, fresh, last, ...said };
}

export interface FleetPlan {
  mode: PlanMode;
  why: string | null;
  price: number;
  days: number;
  freeDays: number;
  noticeDays: number;
  since: number | null;
  payTo: string | null;
  /** Agents by where they stand. `notBegun`: known to the house, and no real buy yet. */
  agents: { paid: number; free: number; notBegun: number; resting: number; endingIn3Days: number };
  /** What came in over the last thirty days; `fromUnknown` is the part of it from nobody the house knows. */
  last30Days: { payments: number; usd: number; fromUnknown: number };
  /** Each address: up to which block it was read, and when. `at` null: never. */
  read: { address: string; upToBlock: number | null; at: number | null }[];
  standstills: { from: number; to: number }[];
  /** Only when asked for: who would be paid until when. */
  who?: { owner: string; account: string | null; state: string; until: number | null; firstBuyAt: number | null; paid: number; credit: number }[];
}

/** The operator's answer. With the plan off, or before the first pass, the figures are zero and nobody is asked further. */
export async function fleetPlan(db: Db | null, s: PlanSettings, now: number, who = false): Promise<FleetPlan> {
  const out: FleetPlan = {
    mode: s.mode, why: s.why, price: usd(s.priceUsd6), days: s.days, freeDays: s.freeDays, noticeDays: s.noticeDays, since: s.since, payTo: s.addresses[0] ?? null,
    agents: { paid: 0, free: 0, notBegun: 0, resting: 0, endingIn3Days: 0 }, last30Days: { payments: 0, usd: 0, fromUnknown: 0 }, read: [], standstills: [],
  };
  if (s.mode === "off" || !db || !(await planTablesThere(db))) return out;
  const all = await planStandings(db, s, null, now);
  const known = new Set(all.flatMap((o) => [o.owner, ...o.accounts]));
  for (const o of all) {
    const { state, until } = o.standing;
    out.agents[until === null ? "notBegun" : state] += 1;
    if (until !== null && until > now && until <= now + 3 * DAY) out.agents.endingIn3Days += 1;
  }
  for (const p of await paidSince(db, now - 30 * DAY)) {
    out.last30Days.payments += 1;
    out.last30Days.usd += usd(p.usd6);
    if (!known.has(p.account)) out.last30Days.fromUnknown += usd(p.usd6);
  }
  for (const address of s.addresses) {
    const m = await markOf(db, scanMark(address));
    out.read.push({ address, upToBlock: m ? Number(m.value) : null, at: m?.at ?? null });
  }
  out.standstills = await readStandstills(db, now);
  if (who) {
    out.who = all.map((o) => ({ owner: o.owner, account: o.accounts[o.accounts.length - 1] ?? null, state: o.standing.until === null ? "not begun" : o.standing.state, until: o.standing.until,
      firstBuyAt: o.firstBuyAt, paid: usd(o.payments.reduce((a, p) => a + p.usd6, 0n)), credit: usd(o.standing.creditUsd6) })).sort((a, b) => (a.until ?? Infinity) - (b.until ?? Infinity));
  }
  return out;
}
