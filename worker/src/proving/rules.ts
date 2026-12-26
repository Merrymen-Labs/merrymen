/**
 * THE PROVING GROUND'S RULES, written down before its first look.
 *
 * Ways of trading memecoins run here on paper, every day, beside coin-flippers, each with the same first hundred
 * dollars. Whether one of them may ever ask for real money is asked by gate.ts, and answered by an owner.
 *
 * A CHANGED RULE IS A NEW WAY. A way is known by its key AND by the print of its rule (`wayId`): the day it was
 * written, what it says, and every number it uses. Change any of it and another way begins, with a hundred dollars and
 * no days behind it. The old one's days stay where they are and count as one more try, which raises the bar for all
 * (gate.ts). rules.test.ts holds every print, so that nobody changes a rule without meaning to.
 *
 * NO WALLET, NO KEY, NO ORDER anywhere in this folder: numbers go in and numbers come out.
 */
import { createHash } from "node:crypto";
import { NO_COINS } from "../thrift";

/** One look at the market for all ways, every four minutes. A look's number is the unix time divided by this. */
export const LOOK_SEC = 240;
/** Every third look is a LONG one: twelve minutes apart, kept for three days. What remembers days is asked then. */
export const LONG = 3;
/** What every way begins with, dollars. */
export const START = 100;
export const FLIPPERS = 1_000;

export const WAY_KEYS = ["trencher", "trencher-thrift", "sharp-fall", "learner", "coin-flip"] as const;
export type WayKey = (typeof WAY_KEYS)[number];

/** When a coin is sold again. Shares of the price at the look it was bought at; the first that holds. */
export interface WayOut {
  up: number | null;
  down: number | null;
  /** Sold when this share of the depth is gone. */
  drained: number | null;
  /** Sold after this many looks whatever happened. */
  looks: number;
  /** Asked every so many looks. */
  every: number;
}

export interface Rule {
  key: WayKey;
  written: string;
  says: string;
  /** Dollars of one purchase, coins held at once, purchases in any 24 hours. */
  stake: number;
  atOnce: number;
  inADay: number;
  /** Asked at every so many looks. */
  every: number;
  out: WayOut;
  numbers: Readonly<Record<string, number | string>>;
}

const print = (text: string): string => createHash("sha256").update(text).digest("hex").slice(0, 10);

/**
 * THE LIST every way looks at: pools at least this many dollars deep, traded within three days, at most so many. A pool in
 * an unfinished comparison stays on it whatever happens to it. What calls itself a dollar, a share or a wrapped coin is
 * not on it (thrift.ts NO_COINS).
 */
export const LIST = { enter: 15_000, leave: 10_000, quietSec: 3 * 86_400, most: 400 } as const;
/**
 * A GROWN-UP COIN: this many dollars deep on the cash side, this old, sold by somebody in the last two days (what only
 * ever is bought may be a coin that cannot be sold), and seen now, twelve minutes ago and an hour ago. The coin-flippers
 * choose among all of them, for every way; for the Trencher's two also among the coins that pass the Trencher's own checks.
 */
export const GROWN = { minDepth: 25_000, minAgeSec: 3 * 86_400, soldSec: 48 * 3_600 } as const;
/** All that decides whom a way is compared with. It is part of every rule, and so of its print. */
const CROWD = { ...GROWN, list: Object.values(LIST).join(" "), names: print([...NO_COINS.either, ...NO_COINS.symbol].join("\n")) };
/** What the network may take for a purchase and its sale, as a share of the purchase. */
const NETWORK = { networkAtMost: 0.01 };
const TEN_UP: WayOut = { up: 0.1, down: 0.3, drained: 0.5, looks: 60, every: LONG };
/** The fast Trencher's own checks and its own way out (strategies/trencher.ts, trencher-brain.ts); rules.test.ts holds them to it. `others`: the grown-up coins its flippers choose among besides. */
const TRENCHER = { minDepth: 25_000, minFdv: 50_000, minAgeSec: 600, dayVolume: 100_000, hourVolume: 25_000, others: Object.values(CROWD).join(" ") };
const TRENCHER_OUT: WayOut = { up: 0.2, down: 0.1, drained: 0.5, looks: 8, every: 1 };

export const RULES: readonly Rule[] = [
  {
    key: "trencher", written: "2026-12-25",
    says: "Of the coins that pass the Trencher's own checks, the hottest: the last hour's volume, weighted up to double by how far the price moved in it. Old or new, whatever the trade costs. No AI is asked, buyers are not counted, and what calls itself a dollar or a share is left out, for every way.",
    stake: 2.5, atOnce: 3, inADay: 10, every: 1, out: TRENCHER_OUT, numbers: TRENCHER,
  },
  {
    key: "trencher-thrift", written: "2026-12-25",
    says: "The same coins, but only those the savings let through (thrift.ts), and of them the one that costs least to trade.",
    stake: 2.5, atOnce: 2, inADay: 2, every: 1, out: TRENCHER_OUT,
    numbers: { ...TRENCHER, maxPoolFee: 3_000, overPoolFee: 500, thriftAgeSec: 7 * 86_400, networkAtMost: 0.02 },
  },
  {
    key: "sharp-fall", written: "2026-12-25",
    says: "A grown-up coin that fell more than a fifth within an hour and more than a twentieth in the last twelve minutes of it. Of several, the one that fell most.",
    stake: 25, atOnce: 2, inADay: 2, every: LONG, out: TEN_UP, numbers: { ...CROWD, ...NETWORK, fellInAnHour: 0.2, fellJustNow: 0.05 },
  },
  {
    key: "learner", written: "2026-12-25",
    says: "A program that was taught once, on the prices of 5 July to 21 August 2026, says what it expects of a grown-up coin after all costs. The coin it expects most of, when that is at least the bar. Only coins that were watched for a day.",
    stake: 25, atOnce: 2, inADay: 2, every: LONG, out: TEN_UP, numbers: { ...CROWD, ...NETWORK, bar: 0.0367, knownLooks: 120, trees: "b353f17f82" },
  },
  {
    key: "coin-flip", written: "2026-12-25",
    says: "At one look in forty, by a seeded coin, any grown-up coin, by the same seed. Sold after an hour.",
    stake: 25, atOnce: 2, inADay: 2, every: LONG, out: { up: null, down: null, drained: null, looks: 15, every: LONG }, numbers: { ...CROWD, ...NETWORK, oneIn: 40, seed: 99 },
  },
];

/** The print of a rule: ten characters that change when anything in it does. */
export function printOf(rule: Rule): string {
  const { key, written, says, stake, atOnce, inADay, every, out, numbers } = rule;
  const sorted = Object.keys(numbers).sort().map((k) => [k, numbers[k]]);
  return print(JSON.stringify([key, written, says, stake, atOnce, inADay, every, [out.up, out.down, out.drained, out.looks, out.every], sorted]));
}
/** What a way is called in the tables. */
export const wayId = (rule: Rule): string => `${rule.key}.${printOf(rule)}`;
export const isWayId = (x: unknown): x is string => typeof x === "string" && /^[a-z][a-z-]{2,30}\.[0-9a-f]{10}$/.test(x);

export const lookAt = (unix: number): number => Math.floor(unix / LOOK_SEC);
export const timeOf = (look: number): number => look * LOOK_SEC;
export const dayOf = (look: number): number => Math.floor(timeOf(look) / 86_400);
export const isLong = (look: number): boolean => look % LONG === 0;
