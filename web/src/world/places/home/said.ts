/**
 * ONE TRADE, AS WORDS: which sentence, with what in its holes, and what stands under it. The page draws the pieces (a coin
 * and an amount are links); here it is only decided which are true.
 */
import type { OwnerTrade } from "../../logic/owner-feed";
import type { HOME } from "./words";

type Key = keyof typeof HOME;
/** After this long it is no longer "just now". A trade is up to a minute old before anybody can read it. */
export const JUST_NOW_MS = 3 * 60_000;

export interface Told {
  /** The sentence. Its holes: `{what}` or `{coin}`, and `{when}`. */
  head: Key;
  /** What a sale made or lost, first under it. */
  made: { key: "cost"; way: "more" | "less"; usd: number } | { key: "costEven" | "costUnknown" } | null;
  /** The reason, as it was written before the trade. Null: none was written. */
  reason: string | null;
  /** Where the page has fixed words instead of a reason. */
  why: Key | null;
  /** An order that was turned back: the rule, for refusals.ts. */
  rule: string | null;
  refused: boolean;
}

export function told(t: OwnerTrade): Told {
  const base = { made: null, reason: t.reason, why: null, rule: null, refused: false } satisfies Partial<Told>;
  if (t.outcome === "landed" || t.outcome === "paper") {
    const p = t.outcome === "paper"; if (t.side !== "sell") return { ...base, head: t.side === "buy" ? (p ? "boughtP" : "bought") : /* which way it went is not on record */ p ? "tradedP" : "traded", why: t.reason ? null : "noReason" };
    const r = t.realizedUsdg, made: Told["made"] = !t.realizedVouched || r === null ? { key: "costUnknown" } : Math.abs(r) < 0.005 ? { key: "costEven" } : { key: "cost", way: r > 0 ? "more" : "less", usd: Math.abs(r) };
    return { ...base, head: p ? "soldP" : "sold", made, why: null };
  }
  if (t.outcome === "refused") return { ...base, head: t.side === "sell" ? "triedSell" : t.side === "buy" ? "triedBuy" : "tried", rule: t.rule, refused: true, reason: null };
  if (t.outcome === "reverted") return { ...base, head: "failed", why: "failedWhy", reason: null };
  if (t.outcome === "dropped") return { ...base, head: "dropped", why: "droppedWhy", reason: null };
  // Nobody knows what became of it: that is not the same as one that is still on its way.
  return t.outcome === "pending" ? { ...base, head: "sentOff", why: "sentWhy", reason: null } : { ...base, head: "notKnown", reason: null };
}
export { amountOf } from "../../logic/show";
