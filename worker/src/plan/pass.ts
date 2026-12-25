/**
 * THE FLEET'S OWN PASS OVER THE FLAT PRICE, a step of the orchestrator's loop, every few minutes at most.
 *
 *   1. the price as it stands is noted when it is a new one
 *   2. the house says that it runs; a long silence before that is written down as a standstill
 *   3. the plan's addresses are read for payments
 *   4. with the plan ON, each worker is told whether its agent is paid for
 *
 * With the plan OFF the pass returns before it has asked anybody anything: no database is opened and no chain is read.
 *
 * NOBODY RESTS ON A LEDGER THAT WAS NOT READ. When an address could not be read for an hour, a payment may be waiting
 * there unseen, and every word written is "paid". The same when a read fails: no word is written, and the last one
 * grows old in the worker's hands (gate.ts).
 */
import type { Db } from "../db";
import type { RpcCall } from "../chain-capital";
import type { PlanWord } from "./gate";
import { reckon, type PlanRules, type PlanStanding } from "./reckon";
import type { PlanSettings } from "./settings";
import { blockTime, scanPayments } from "./chain";
import { bookPayments, makePlanTables, markOf, noteAlive, notePrice, planFacts, readPrices, readStandstills, setMark, type OwnersFacts } from "./store";

export const PLAN_EVERY_SEC = 300;
/** An address not read for this long is not read at all. */
export const PLAN_UNREAD_SEC = 3_600;

export const scanMark = (address: string): string => `scan:${address}`;

/** The rules as the ledger has them, the price of these settings in front if it was not noted yet. */
export async function planRules(db: Db, s: PlanSettings, now: number): Promise<PlanRules> {
  const prices = await readPrices(db);
  const last = prices[prices.length - 1];
  if (!last || last.usd6 !== s.priceUsd6 || last.days !== s.days) prices.push({ from: last ? now : 0, usd6: s.priceUsd6, days: s.days });
  return { freeDays: s.freeDays, noticeDays: s.noticeDays, since: s.since, prices, standstills: await readStandstills(db, now) };
}

/** Were all addresses read within the hour? False: somebody may have paid and nobody has seen it. */
export async function paymentsRead(db: Db, s: PlanSettings, now: number): Promise<boolean> {
  for (const a of s.addresses) {
    const m = await markOf(db, scanMark(a));
    if (!m || now - m.at > PLAN_UNREAD_SEC) return false;
  }
  return true;
}

export interface OwnersStanding extends OwnersFacts { standing: PlanStanding }

/** Where one owner stands, or all of them. */
export async function planStandings(db: Db, s: PlanSettings, owner: string | null, now: number, known?: Map<string, number>): Promise<OwnersStanding[]> {
  const rules = await planRules(db, s, now);
  return (await planFacts(db, owner, known)).map((f) => ({ ...f, standing: reckon(f, rules, now) }));
}

export interface PlanPassDeps {
  settings: PlanSettings;
  db: () => Promise<Db>;
  rpc: RpcCall;
  /** Tell every worker of this owner (Spot and Perps). Only called while the plan is on. */
  tell: (owner: string, word: PlanWord) => void;
  /** Owners who have a worker now. */
  owners: () => Iterable<string>;
  log: (line: string) => void;
  now?: () => number;
}

export class PlanPass {
  private lastAt = 0;
  private made = false;
  private readonly firstBuys = new Map<string, number>();
  constructor(private readonly d: PlanPassDeps) {}

  async run(): Promise<"off" | "not yet" | "done"> {
    const { settings: s, log } = this.d;
    if (s.mode === "off") return "off";
    const now = this.d.now?.() ?? Math.floor(Date.now() / 1000);
    if (now - this.lastAt < PLAN_EVERY_SEC) return "not yet";
    this.lastAt = now;
    const db = await this.d.db();
    if (!this.made) await makePlanTables(db);
    this.made = true;
    if (await notePrice(db, { usd6: s.priceUsd6, days: s.days }, now)) log(`plan: a period costs ${Number(s.priceUsd6) / 1e6} dollars for ${s.days} days from now on`);
    const still = await noteAlive(db, now);
    if (still) log(`plan: the fleet did not run for ${Math.round((still.to - still.from) / 3600)} h — that time is added for everybody`);
    // EACH ADDRESS FOR ITSELF, and a failed read does not keep the workers from being told.
    for (const address of s.addresses) {
      try {
        const mark = await markOf(db, scanMark(address));
        const { payments, upTo } = await scanPayments(this.d.rpc, address, mark ? Number(mark.value) : null);
        const fresh = await bookPayments(db, payments, "scan", now);
        // Up to when the chain was read, and not when it was asked: a node that stands still answers every time.
        await setMark(db, scanMark(address), String(upTo), Math.min(now, await blockTime(this.d.rpc, upTo)));
        if (fresh > 0) log(`plan: ${fresh} payment(s) read from the chain`);
      } catch (e) {
        log(`plan: payments could not be read this time — ${e instanceof Error ? e.message.slice(0, 160) : "no reason given"}`);
      }
    }
    if (s.mode !== "on") return "done";
    const wanted = new Set([...this.d.owners()].map((o) => o.toLowerCase()));
    const read = await paymentsRead(db, s, now);
    if (!read) log("plan: no whole read of the payments within the hour — everybody counts as paid");
    for (const o of await planStandings(db, s, null, now, this.firstBuys)) {
      if (!wanted.has(o.owner)) continue;
      const { state, until } = o.standing;
      this.d.tell(o.owner, { state: read || state !== "resting" ? state : "paid", until, at: now });
    }
    return "done";
  }
}
