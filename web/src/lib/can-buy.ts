/**
 * CAN MY AGENT BUY THIS COIN? One sentence, and the one thing that would
 * change it.
 *
 * services/eligibility.ts has the checks and this picks the first that fails,
 * in an owner's order: what this coin is and whether any agent can get at it,
 * the permission and what Merrymen holds back, what no signature can change, what the owner has not allowed,
 * the price, and last what is the same for every coin today. The sentences
 * about the agent itself are why-quiet.ts's, so two screens never disagree.
 *
 * AN ANSWER FOR AN ORDER THE OWNER GIVES. What the agent finds by itself may go
 * another way (its own hunt for new coins), and that has its own sentence.
 *
 * "Yes" is not a promise: size, the daily limit, the price and the chain's own
 * checks come at the moment of the trade, and the sentence says so.
 */
import { CASH, STOCK_TOKENS, TRADEABLE_SYMBOLS, isEnergyReserveToken } from "@merrymen/core";
import type { CheckName, EligibilityView } from "./services/eligibility";
import type { Whose, WhyCode, WhyQuiet } from "./why-quiet";

/** What the owner's one button does. Null: there is nothing for the owner to press. */
export type Fix =
  | "sign"
  /** Put it on the list of own coins, then sign, in that order: a signature covers the list as it is when signed. */
  | "list-and-sign"
  | "list"
  /** The stocks the agent trades by itself. */
  | "basket"
  | "asset-mode"
  | "money"
  | "real-trading"
  | "telegram"
  | "own-breaker";

/** These two put the coin on the owner's list, and the list needs its ticker and decimals. */
export const putsOnList = (fix: Fix | null): boolean => fix === "list" || fix === "list-and-sign";

const COINS = {
  "my-energy": { can: "no", whose: "nobody", fix: null, say: "That is my energy, not a coin to trade." },
  "my-dollars": { can: "no", whose: "nobody", fix: null, say: "Those are the dollars I buy with." },
  "no-way-in": { can: "no", whose: "nobody", fix: null, say: "It only trades in pools I can't use, so I can't buy it." },
  "no-way-out": { can: "no", whose: "nobody", fix: null, say: "I could never sell it again, so I won't buy it." },
  halted: { can: "no", whose: "nobody", fix: null, say: "Trading in it is halted." },
  "shared-name": { can: "no", whose: "nobody", fix: null, say: "Another coin I know has this name. I won't risk the wrong one." },
  "old-permission": { can: "no", whose: "owner", fix: "sign", say: "My permission is older than this stock. A new one covers it." },
  "not-in-basket": { can: "no", whose: "owner", fix: "basket", say: "It isn't in my basket. Put it there and I can buy it, by myself too." },
  "not-allowed": { can: "no", whose: "owner", fix: "list-and-sign", say: "You haven't allowed me to touch this one." },
  "only-by-myself": {
    can: "no", whose: "owner", fix: "list-and-sign",
    say: "I may buy it if I find it myself and it passes my checks. To buy it when you ask, I need your permission.",
  },
  "not-signed-yet": { can: "no", whose: "owner", fix: "sign", say: "It's on my list, but my permission is older. Sign a new one and I can buy it." },
  "not-on-list": { can: "no", whose: "owner", fix: "list", say: "My permission covers it, but it isn't on my list." },
  "told-stocks-only": { can: "no", whose: "owner", fix: "asset-mode", say: "You told me stocks only." },
  "told-coins-only": { can: "no", whose: "owner", fix: "asset-mode", say: "You told me coins only." },
  "no-trusted-price": { can: "no", whose: "nobody", fix: null, say: "I can't get a price I trust." },
  "not-checked": { can: "unknown", whose: "nobody", fix: null, say: "I couldn't check. Ask, and I'll tell you." },
  ready: { can: "yes", whose: "nobody", fix: null, say: "I can buy this. Size, daily limit and price are checked again when I try." },
} as const satisfies Record<string, { can: CanBuy["can"]; whose: Whose; fix: Fix | null; say: string }>;

export type CoinCode = keyof typeof COINS;
export const COIN_CODES = Object.keys(COINS) as readonly CoinCode[];

/** The agent's own reasons that refuse every coin, and what its owner can press. Said before anything the owner could do about the coin. */
export const SAID_FIRST: Partial<Record<WhyCode, Fix | null>> = {
  "never-signed": "sign", stopped: "sign", "permission-ended": "sign", "dead-policy": "sign", "wrong-chain": "sign", "grant-too-wide": "sign",
  "held-for-check": null, "rollout-hold": null, "real-trading-not-open": null, "sells-only": null, "no-executor": null,
  "could-not-start": null, "not-picked-up": null, silent: null, "prices-unread": null, blocked: null,
};
/** The same, said after: they pass, or they take a switch or money, and the coin may have something of its own first. */
export const SAID_LAST: Partial<Record<WhyCode, Fix | null>> = {
  "no-gas": "money", "no-cash": "money", "both-off": "real-trading", "live-not-enabled": "real-trading", paused: "telegram", "own-breaker": "own-breaker",
  "coin-unread": null, "loss-stop": null, "day-spent": null, "trades-spent": null, "first-money-checked": null, "just-signed": null, "getting-ready": null,
};

export interface CanBuy {
  /** `yes`: nothing we can read stands in the way. `unknown`: ask, the worker checks. `no`: an order would be refused. */
  can: "yes" | "no" | "unknown";
  code: CoinCode | WhyCode;
  say: string;
  whose: Whose;
  fix: Fix | null;
  /**
   * Only beside a `fix` that puts the coin on the list: what the list needs, as
   * the coin's own contract says it. Null: it could not be read, so there is
   * nothing to put on the list yet. Never what somebody else calls the coin.
   */
  token?: { symbol: string; decimals: number } | null;
}

export interface CoinPool {
  onCurve: boolean;
  reserveUsd: number | null;
}

/** What an agent can buy a coin through, with the money in it. Null inside: not measured. */
export interface WayIn {
  sizeUsd: number | null;
}

/**
 * `reasons` are the agent's own, all that hold now: the first may explain a
 * quiet day and refuse no order, while a later one does. `pool` is what the
 * coin index says of the coin, `floorUsdg` the pool size this owner's agent asks for.
 * `way`: null when no agent can get at the coin, undefined when that is not known.
 */
export function canBuy(v: EligibilityView, reasons: readonly WhyQuiet[], pool: CoinPool | null, floorUsdg: number, way?: WayIn | null): CanBuy {
  const is = (name: CheckName) => v.checks.find((c) => c.check === name)?.result ?? "unknown";
  const coin = (code: CoinCode): CanBuy => ({ code, ...COINS[code] });
  const agent = (fixes: typeof SAID_FIRST): CanBuy | null => {
    const why = reasons.find((r) => r.code in fixes);
    return why ? { can: "no", code: why.code, say: why.say, whose: why.whose, fix: fixes[why.code] ?? null } : null;
  };
  const stock = STOCK_TOKENS.find((t) => t.address.toLowerCase() === v.address);

  if (isEnergyReserveToken(v.address)) return coin("my-energy");
  if (v.address === CASH.USDG.toLowerCase()) return coin("my-dollars");
  // Before any signature: none would change it. Our own stocks have pools that were tried.
  if (!stock && way === null) return coin("no-way-in");
  const first = agent(SAID_FIRST);
  if (first) return first;
  if (stock && !(TRADEABLE_SYMBOLS as readonly string[]).includes(stock.symbol)) return coin("no-way-out");
  if (is("trading_not_paused") === "fail") return coin("halted");
  // Before "let me": the worker drops a second coin of the same name, so adding it would change nothing.
  if (is("symbol_collision") === "fail" || v.flags.includes("impersonates_trusted_ticker")) return coin("shared-name");

  const listed = is("watched_by_agent") === "pass";
  const covered = is("grant_can_sell") === "pass";
  if (stock && !covered) return coin("old-permission");
  if (stock && !listed) return coin("not-in-basket");
  if (!listed && !covered) return coin(is("trencher_route") === "unknown" || is("class_route") === "unknown" ? "only-by-myself" : "not-allowed");
  if (!covered) return coin("not-signed-yet");
  if (!listed) return coin("not-on-list");
  if (is("asset_mode") === "fail") return coin(v.settings_used.asset_mode === "stocks" ? "told-stocks-only" : "told-coins-only");

  // The dollars that lie in the way in, while the worker measures its depth at the price of now. A pool with
  // little in it may still be deep enough there, so this is no "no", but no "yes" on a bigger pool's word either.
  const thin = !stock && way?.sizeUsd != null && way.sizeUsd < floorUsdg && !(v.settings_used.scout_enabled && v.settings_used.scout_budget_usdg);
  const price = priceOf(is("price_guard"), is("scout_budget"), pool, floorUsdg);
  if (price === "no") return coin("no-trusted-price");
  const last = agent(SAID_LAST);
  if (last) return last;
  return coin(price === "unknown" || thin || is("trading_not_paused") === "unknown" || is("permission_current") === "unknown" ? "not-checked" : "ready");
}

/**
 * The checks judge a pool by Merrymen's default size. The owner's own floor is
 * known here, so a pool is measured against that: a "no" must be the answer
 * the worker would give. Depth and the average price are read on the chain at
 * the moment of the trade, which is what "checked again" in `ready` means.
 */
function priceOf(guard: string, scout: string, pool: CoinPool | null, floorUsdg: number): "yes" | "no" | "unknown" {
  // An owner's own allowance for coins without a trusted price.
  if (guard === "pass" || scout === "pass") return "yes";
  if (!pool || pool.onCurve || pool.reserveUsd === null) return guard === "fail" ? "no" : "unknown";
  return pool.reserveUsd >= floorUsdg ? "yes" : "no";
}
