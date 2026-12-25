/**
 * WHICH CONTROL EACH WAY OF TRADING REALLY READS.
 *
 * Six ways of trading share one settings page, and each of them reads only part
 * of it. A stop loss drawn as armed for a way that never looks at one is a
 * promise nobody keeps, about somebody's money. So a control asks here first,
 * and where the answer is no the page says so instead of drawing it as working.
 *
 * COPIED, NOT IMPORTED: the registry would pull every strategy and half the
 * worker into the browser. reads.test.ts builds each way from the real registry
 * (worker/src/strategies/registry.ts), records what it asks for, and fails the
 * day that file and this one disagree.
 *
 * This says what a control does, never what it allows: the limits the owner
 * signed hold for every way, whatever stands here.
 */

/** The controls whose use depends on the way of trading, by their settings key. */
export const DIALS = [
  "basketSymbols",
  "assetMode",
  "buyPerTickUsdg",
  "llmMaxActionUsdg",
  "gapEnterBudgetUsdg",
  "idleFloorUsdg",
  "takeProfitBps",
  "strategistStopLossBps",
  "llmIntervalMin",
  "deskEnabled",
  "trencherFastEnabled",
  "trencherLiveEnabled",
] as const;
export type Dial = (typeof DIALS)[number];

/**
 * Read whatever the way of trading: how far a price may slip, how much one
 * trade may move it, how often the agent looks, and the most one order asked
 * for in chat or in the app may be.
 */
export const EVERY_WAY = ["slippageBps", "maxImpactBps", "tickSeconds", "telegramMaxActionUsdg"] as const;

export const WAY_IDS = ["steady-basket", "llm-strategist", "weekend-gap", "trencher", "even-keel", "dip-hunter"] as const;
export type WayId = (typeof WAY_IDS)[number];

/**
 * What it sells for by itself, without being asked:
 * - up: a gain (`takeProfitBps`; 0 never sells), and no loss, on purpose
 * - both: a gain or a loss (`takeProfitBps`, `strategistStopLossBps`; 0 is off), or because the AI says so
 * - open: everything it holds, when the market opens again
 * - own: its own gain, loss and time (HUNT below)
 * - trim: only what has run ahead of the rest
 * - never: it only ever buys
 */
export type Sells = "up" | "both" | "open" | "own" | "trim" | "never";

export interface Way {
  reads: readonly Dial[];
  sells: Sells;
  /** Said beside a control this way does not read. */
  instead: string;
}

export const WAYS: Readonly<Record<WayId, Way>> = {
  "steady-basket": {
    reads: ["basketSymbols", "assetMode", "buyPerTickUsdg", "idleFloorUsdg", "takeProfitBps"],
    sells: "up",
    instead: "I buy my list bit by bit now. I go by the size of each buy, the cash I keep aside and the gain I sell at.",
  },
  "llm-strategist": {
    reads: ["basketSymbols", "assetMode", "llmMaxActionUsdg", "takeProfitBps", "strategistStopLossBps", "llmIntervalMin", "deskEnabled"],
    sells: "both",
    instead: "The AI decides now. I go by the most it may use for one trade, and by the gain and the loss I sell at.",
  },
  "weekend-gap": {
    reads: ["basketSymbols", "assetMode", "gapEnterBudgetUsdg"],
    sells: "open",
    instead: "I trade the closed hours now. That has one amount of its own, and I sell when the market opens again.",
  },
  trencher: {
    reads: ["assetMode", "trencherFastEnabled", "trencherLiveEnabled"],
    sells: "own",
    instead: "I hunt new coins now. That has its own sizes and its own way out.",
  },
  "even-keel": {
    reads: ["basketSymbols", "assetMode", "buyPerTickUsdg"],
    sells: "trim",
    instead: "I keep my list even now. I sell only what has run ahead of the rest.",
  },
  "dip-hunter": {
    reads: ["basketSymbols", "assetMode", "buyPerTickUsdg"],
    sells: "never",
    instead: "I buy dips now. I don't sell by myself.",
  },
};

export const isWay = (name: unknown): name is WayId =>
  typeof name === "string" && (WAY_IDS as readonly string[]).includes(name);

/**
 * Does this control change anything for this way of trading?
 *
 * A way this page does not know (an owner's own strategy file, where they run
 * merrymen themselves) is handed none of these controls, so the answer is no.
 */
export const wayReads = (way: string | null | undefined, dial: Dial): boolean =>
  isWay(way) && WAYS[way].reads.includes(dial);

/**
 * THE HUNT'S OWN NUMBERS, which no control moves: trencher.ts TRENCHER_FAST and
 * TRENCHER_DEFAULTS. Fast exits (`trencherFastEnabled`) choose between them.
 * Both also leave a coin once half the money in its pool is gone, and enter one
 * only from ten minutes of age, $25,000 in the pool and $50,000 of value; with
 * fast exits off, also only up to a day of age and $5,000,000 of value.
 */
export const HUNT = {
  fast: { buyUsdg: 2.5, upPct: 20, downPct: 10, holdMinutes: 30, everyBuyNeedsBrain: true },
  slow: { buyUsdg: 5, upPct: 100, downPct: 35, holdMinutes: 3 * 24 * 60, everyBuyNeedsBrain: false },
} as const;

/**
 * The most one buy of the hunt may be, before the limits the owner signed.
 *
 * THE ONE HALF-READ CONTROL. With fast exits on, a buy is also held under the
 * most one AI trade may use, so that number counts here only while it is below
 * the hunt's own size. With fast exits off it does not bound a buy at all.
 */
export const huntBuyUsdg = (fast: boolean, llmMaxActionUsdg: number): number =>
  fast ? Math.min(HUNT.fast.buyUsdg, llmMaxActionUsdg) : HUNT.slow.buyUsdg;

/** Even Keel sells or tops up a holding once it is this far off its even share. */
export const EVEN_KEEL_BAND_PCT = 5;
/** Dip Hunter buys the deepest dip once it is this far under its recent high. */
export const DIP_HUNTER_DIP_PCT = 1.5;

/** What one level (Careful, Balanced, Bold) writes, all six at once: packages/core/src/risk-level.ts. */
export const LEVEL_WRITES = [
  "strategistStopLossBps", "takeProfitBps", "buyPerTickUsdg", "llmMaxActionUsdg", "slippageBps", "maxImpactBps",
] as const;

/**
 * What a level changes for this way of trading. Never empty: the two price
 * guards hold for every way, so a level is not "nothing" for the hunt either,
 * it only leaves the sizes and the exits alone.
 */
export const levelChanges = (way: string | null | undefined): (typeof LEVEL_WRITES)[number][] =>
  LEVEL_WRITES.filter((key) => key === "slippageBps" || key === "maxImpactBps" || wayReads(way, key));
/** Neither a size nor an exit of this way goes by the level: "I'm careful" would promise something about trades that have sizes of their own. */
export const onlyGuards = (way: string | null | undefined): boolean => levelChanges(way).length <= 2;
