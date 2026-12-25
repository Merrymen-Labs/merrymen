/**
 * HAS IT COME, AND WHAT MAY BE SAID ABOUT IT. The balance is one number that deposits, buys and sales all move, so a rise
 * is called a deposit only when nothing else could have moved it. What the books themselves count as put in is exact, and
 * goes first. Pure: no clock, no request.
 */
import type { Arrival, ArrivalWatch } from "@/lib/deposit-arrival";
import type { AccountState } from "@/terminal/account-state";
import type { OwnerFeed } from "../../logic/owner-feed";
import { dayOf } from "./pockets";

export type Came =
  /** This much came in. */ | { kind: "in"; usd: number }
  /** The cash went up, and a trade landed meanwhile, or nobody can say that none did. */ | { kind: "rose"; usd: number }
  /** It went up a moment ago, and a sale may not be written down yet: one more look, then it is said. */ | { kind: "maybe"; usd: number }
  /** Relay promised more. */ | { kind: "part"; usd: number }
  | { kind: "waiting" } | { kind: "late"; traded: boolean }
  /** This read failed. */ | { kind: "unread" } /** The first one had failed, so there is nothing to compare with. */ | { kind: "blind"; usd: number | null };

/** Sent straight to the address: whatever arrives is what was meant. */
export const ANY = 1n;
export const isStraight = (w: Pick<ArrivalWatch, "minOut">) => w.minOut === ANY;
const usd = (units: bigint) => Number(units) / 1e6;
/** The books carry the chain's time and the watch the browser's. */
const SLACK = 60_000;

/** Could a trade have moved the cash since then? Yes, unless it is known that none did. */
export function movedByTrade(feed: OwnerFeed | null, status: AccountState["status"] | null | undefined, sinceMs: number): boolean {
  if (feed) return feed.trades.some((t) => t.outcome === "landed" && (t.atMs === null || t.atMs >= sinceMs - SLACK));
  if (dayOf(status)?.opsToday === 0) return false; const mode = status?.mode; return !(mode === "paper" || mode === "idle");
}
/** A sale is on the chain some seconds before it is in the books. A list of trades read this long after the rise would have it. */
export const SECOND_LOOK_MS = 10_000;
/** Was it looked at twice? Where no order ever landed there is nothing to sell, and the first look is enough. */
export const sureOf = (o: { landed: number | null | undefined; roseAt: number | null; feedAt: number | null }) => o.landed === 0 || (o.roseAt !== null && o.feedAt !== null && o.feedAt >= o.roseAt + SECOND_LOOK_MS);
/** `booked`: the last sum the books counted as put in, and when that was noticed. Less than was promised is some other deposit. */
export function cameOf(o: { arrival: Arrival; watch: Pick<ArrivalWatch, "minOut" | "openedAt">; traded: boolean; sure: boolean; booked: { usd: number; way: "in" | "out"; atMs: number } | null }): Came {
  const a = o.arrival, b = o.booked; if (b?.way === "in" && b.atMs >= o.watch.openedAt && b.usd > 0 && b.usd + 0.005 >= usd(o.watch.minOut)) return { kind: "in", usd: b.usd };
  switch (a.kind) {
    case "arrived": return { kind: o.traded ? "rose" : o.sure ? "in" : "maybe", usd: usd(a.rise) };
    case "partial": return { kind: "part", usd: usd(a.rise) };
    case "late": return { kind: "late", traded: o.traded };
    case "no-baseline": return { kind: "blind", usd: a.current === null ? null : usd(a.current) };
    case "unread": return { kind: "unread" }; case "waiting": return { kind: "waiting" };
  }
}
export const isIn = (c: Came): c is Extract<Came, { kind: "in" | "rose" }> => c.kind === "in" || c.kind === "rose";
