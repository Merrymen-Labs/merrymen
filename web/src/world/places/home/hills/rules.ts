/**
 * WHAT SELLS A COIN BY ITSELF. Pure, and a promise about money: every sentence here is kept by a line of the worker, and the
 * test beside this drives the worker's own strategies to prove it.
 *
 *  - The AI (`llm-strategist`, worker/src/strategist/strategy.ts) looks at every holding at every look: a fall below the
 *    floor, or a rise over the ceiling, and it tries to sell all of it. The owner's own number decides whether there is a
 *    floor at all; the number set at the buy only decides where. Without a cost, or at an old price, neither rule moves.
 *  - Steady Basket has only the ceiling. Weekend Gap sells what it holds when the market opens. Even Keel sells what ran
 *    ahead. Dip Hunter sells nothing.
 *  - The hunt (`trencher`) has numbers of its own, and only for what it bought itself. Which ones those are nobody can see
 *    from here, so it is told once for all of them, in words.
 *
 * A percentage is only said while real money trades (SPEC 3.1). A coin on its launch curve gets none: the sale these rules
 * make is an ordinary one, and nobody can promise that it goes through there.
 */
import type { Autonomy } from "@merrymen/core";
import type { Holding } from "./holding";

export interface RuleFacts {
  state: Autonomy["state"];
  /** A money check holds the books, or the owner has paused everything: nothing sells. */
  still: boolean;
  /** The way of trading, as the books name it. */
  way: string | null;
  /** The owner's own numbers, in hundredths of a per cent, 0 for off. Null: the settings were not read. */
  stopBps: number | null;
  takeBps: number | null;
  /** The hunt's fast exits. Null: not read. */
  fast: boolean | null;
  /** The names on the owner's list. Null: not read. */
  basket: ReadonlySet<string> | null;
}

/** What holds for every coin and is said once, above them. */
export type OnceRule = "off" | "practice" | "unread" | "huntSlow" | "huntFast" | "unknown";
/** What holds for one coin. The numbers are hundredths of a per cent. */
export type CoinRule =
  | { key: "fall" | "fallPast" | "rise" | "risePast"; at: number }
  | { key: "both"; at: number; rise: number }
  | { key: "none" | "noneMind" | "noCost" | "oldPrice" | "curve" | "venue" | "uncovered" | "open" | "trim" };

const WAYS = new Set(["llm-strategist", "steady-basket", "weekend-gap", "even-keel", "dip-hunter", "perps-only"]);

/** Null: every coin has its own, see `ruleOf`. */
export function ruleOnce(f: RuleFacts): OnceRule | null {
  if (f.still || (f.state !== "live" && f.state !== "paper")) return "off";
  if (f.state === "paper") return "practice";
  if (f.way === "trencher") return f.fast === null ? "unread" : f.fast ? "huntFast" : "huntSlow";
  if (!f.way || !WAYS.has(f.way)) return "unknown";
  return (f.way === "llm-strategist" && (f.stopBps === null || f.takeBps === null)) || (f.way === "steady-basket" && f.takeBps === null) || ((f.way === "weekend-gap" || f.way === "even-keel") && f.basket === null) ? "unread" : null;
}

/** Only where `ruleOnce` says null. */
export function ruleOf(h: Pick<Holding, "worthUsd" | "costUsd" | "old" | "curve" | "floorBps" | "symbol" | "kind">, f: RuleFacts, covered: boolean): CoinRule {
  const mind = f.way === "llm-strategist", none: CoinRule = { key: mind ? "noneMind" : "none" };
  if (h.kind === "thinking") return { key: "none" };
  if (f.way === "weekend-gap" || f.way === "even-keel") return !f.basket?.has(h.symbol) ? none : covered ? { key: f.way === "even-keel" ? "trim" : "open" } : { key: "uncovered" };
  if (!mind && f.way !== "steady-basket") return none;
  const fall = mind && (f.stopBps ?? 0) > 0 ? h.floorBps ?? f.stopBps! : 0, rise = Math.max(0, f.takeBps ?? 0);
  if (!fall && !rise) return none;
  if (!covered) return { key: "uncovered" };
  if (h.curve !== false) return { key: h.curve ? "curve" : "venue" };
  if (h.costUsd === null) return { key: "noCost" };
  // A price nobody could read moves no rule either.
  if (h.old || h.worthUsd === null) return { key: "oldPrice" };
  // Beyond the line and still here: about to be tried, or tried and not gone through. Then "if it falls" would be wrong.
  const by = ((h.worthUsd - h.costUsd) / h.costUsd) * 10_000;
  if (fall && -by >= fall) return { key: "fallPast", at: fall };
  if (rise && by >= rise) return { key: "risePast", at: rise };
  return fall && rise ? { key: "both", at: fall, rise } : fall ? { key: "fall", at: fall } : { key: "rise", at: rise };
}
