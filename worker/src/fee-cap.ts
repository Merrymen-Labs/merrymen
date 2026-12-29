/**
 * HOW MUCH OF ONE AGENT'S NETWORK FEES WE PAY IN 30 DAYS BEFORE ITS BUYS WAIT.
 *
 * A trade costs us about four cents of network fee while the network is quiet,
 * and in September it cost half a dollar. One agent that trades all day can cost
 * more than ten others bring, so there is a most: MERRYMEN_FEE_CAP_USD, three
 * dollars when nothing else is said.
 *
 * ONLY BUYS WAIT. A sale, a stop, cash back from the savings vault and a
 * transfer home go out and are paid for as on any other day. They count, and
 * that is all: a cap that could keep an owner in a coin would save nothing.
 *
 * THE LAST 30 DAYS, NOT A CALENDAR MONTH. What was paid drops out of the sum 30
 * days later, so the day on which buying opens again can be named on the day it
 * closes. It closes at the cap and opens a tenth below it, or it would close and
 * open with every single trade.
 *
 * WHAT CANNOT BE READ CHANGES NOTHING. The last answer stands, and before there
 * is one nobody waits: this is about our bill, never about the owner's money, and
 * a price of ETH that is silent must not be one more thing that stops an agent.
 *
 * THE SWITCH, MERRYMEN_FEE_CAP: `off` (the default), nothing is read; `watch`,
 * the log says when buys would wait; `on`, they wait, and the owner reads why and
 * about until when.
 */
import { DAY_SEC, feesPaidFor, positionOf, type Fee, type Position } from "./cost-meter";
import type { Db } from "./db";
import { gasCostUsdg } from "./gas-price";

type Env = Readonly<Record<string, string | undefined>>;

export const FEE_WINDOW_SEC = 30 * DAY_SEC;
/** Buying opens again when this part of the cap is what is left in the sum. */
const OPENS_AT = 0.9;

export const feeCapPosition = (env: Env = process.env): Position => positionOf(env.MERRYMEN_FEE_CAP, "off");

/** Micro-dollars. Anything that is not a sum above nothing is three dollars. */
export function feeCapUsd6(env: Env = process.env): number {
  const usd = Number(env.MERRYMEN_FEE_CAP_USD?.trim() || Number.NaN);
  return Number.isFinite(usd) && usd > 0 ? Math.round(usd * 1e6) : 3_000_000;
}

export interface FeeSum {
  /** Micro-dollars paid in the window, at the price of ETH now. */
  usd6: number;
  reached: boolean;
  /** Unix seconds: when enough of what was paid has dropped out again, if nothing is added. Null while not reached. */
  opensAt: number | null;
}

/** The window's fees against the cap; `paid` is oldest first, as feesPaidFor gives it. */
export function feeSum(paid: readonly Fee[], ethPrice8: bigint, capUsd6: number, already: boolean): FeeSum {
  const cost = paid.map((f) => ({ at: f.at, usd6: Number(gasCostUsdg(f.wei, ethPrice8)) }));
  const usd6 = cost.reduce((a, c) => a + c.usd6, 0), opens = capUsd6 * OPENS_AT;
  const reached = already ? usd6 > opens : usd6 >= capUsd6;
  let left = usd6, opensAt: number | null = null;
  for (const c of cost) {
    if (!reached || left <= opens) break;
    left -= c.usd6;
    opensAt = c.at + FEE_WINDOW_SEC;
  }
  return { usd6, reached, opensAt };
}

const dollars = (usd6: number): string => `$${(usd6 / 1e6).toFixed(2)}`;
/** A day as an owner reads it, "12 January". UTC, as every day here. */
const dayInWords = (sec: number): string =>
  new Date(sec * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

/** Asked every tick, looked up once a minute: between two looks an agent pays for a trade or two. */
const LOOK_EVERY_SEC = 60;
/** The price of ETH is asked for again after this. The last one known stands for as long as there is no other. */
const PRICE_KEPT_SEC = 600;

/** One worker's own: everything is about the one account that is armed. */
export class FeeCap {
  private agent = "";
  private lookedAt = -Infinity;
  private eth: { price8: bigint; at: number } | null = null;
  private sum: FeeSum = { usd6: 0, reached: false, opensAt: null };
  private saidWhy = "";
  constructor(
    private readonly o: {
      position: Position;
      capUsd6: number;
      book: () => Pick<Db, "prepare">;
      price8: () => Promise<bigint | null>;
      log: (line: string) => void;
      nowSec?: () => number;
    },
  ) {
    if (o.position !== "off") o.log(`[fees] ${o.position}: we pay up to ${dollars(o.capUsd6)} of network fees for an agent in 30 days, then its buys ${o.position === "on" ? "wait" : "would wait"}`);
  }

  /** Whether this agent's buys wait for it now. */
  get holds(): boolean {
    return this.o.position === "on" && this.sum.reached;
  }

  /** For the owner's sentence: what was paid, and the day in words from which on there is room again. */
  words(): { paid: string; opens: string } {
    return { paid: dollars(this.sum.usd6), opens: dayInWords(this.sum.opensAt ?? this.now() + FEE_WINDOW_SEC) };
  }

  /** Never throws. */
  async look(agentId: string): Promise<void> {
    if (this.o.position === "off") return;
    if (agentId !== this.agent) {
      this.agent = agentId;
      this.lookedAt = -Infinity;
      this.sum = { usd6: 0, reached: false, opensAt: null };
    }
    const now = this.now();
    if (now - this.lookedAt < LOOK_EVERY_SEC) return;
    this.lookedAt = now;
    try {
      const paid = await feesPaidFor(this.o.book(), agentId, now - FEE_WINDOW_SEC, now + 1);
      const eth = paid.length ? await this.ethPrice(now) : 0n;
      if (eth === null) return this.cannot("nobody can say what ETH is worth");
      if (agentId !== this.agent) return; // Another account was armed meanwhile.
      const was = this.sum.reached;
      this.sum = feeSum(paid, eth, this.o.capUsd6, was);
      this.saidWhy = "";
      if (this.sum.reached !== was) this.say(paid.length);
    } catch (e) {
      this.cannot(e instanceof Error ? e.message : String(e));
    }
  }

  private now = (): number => this.o.nowSec?.() ?? Math.floor(Date.now() / 1000);

  private async ethPrice(now: number): Promise<bigint | null> {
    if (!this.eth || now - this.eth.at >= PRICE_KEPT_SEC) {
      const price8 = await this.o.price8().catch(() => null);
      if (price8 !== null && price8 > 0n) this.eth = { price8, at: now };
    }
    return this.eth?.price8 ?? null;
  }

  private say(operations: number): void {
    const { paid, opens } = this.words(), wait = this.o.position === "on" ? "wait" : "would wait";
    this.o.log(
      this.sum.reached
        ? `[fees] ${paid} of network fees paid for this agent in 30 days (${operations} operations), the cap is ${dollars(this.o.capUsd6)}: its buys ${wait} until about ${opens}; sales, stops and ways out go on`
        : `[fees] ${paid} of network fees in the last 30 days: its buys no longer ${wait}`,
    );
  }

  private cannot(why: string): void {
    if (why !== this.saidWhy) this.o.log(`[fees] not counted (${why}): what was known before stands`);
    this.saidWhy = why;
  }
}
