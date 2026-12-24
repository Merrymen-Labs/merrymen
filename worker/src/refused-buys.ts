/**
 * THE BUYS TODAY HAS ALREADY REFUSED, so a basket asks those coins last.
 *
 * A basket whose day has no room for every leg takes turns, and the leg whose
 * day it is goes first (steady-basket.ts inTurn). When that leg cannot be
 * bought at all (no route, too much price impact, a coin outside the scout
 * budget) it was asked first on every check until midnight, took the whole of
 * what the day had left each time, and was refused each time: the others
 * waited behind it with the money for them on the table.
 *
 * ORDER, NEVER A REASON NOT TO ASK. What refused a buy at nine may take it at
 * ten, so the coin keeps its place at the back and is asked again with what the
 * others leave. A fill puts it back in the ordinary order at once. Midnight UTC
 * does too, which is when the turns move on.
 *
 * A COIN ON ITS OWN CURVE WAITS AN HOUR INSTEAD. The basket buys one only while
 * every stock market is shut, and no other buy waits behind it. The scout budget
 * is off until an owner sets one, so on the settings everybody starts with it was
 * asked and refused once a minute, 2,880 times a weekend. An hour, not a day: an
 * owner who sets the budget on Saturday should see the coin bought on Saturday.
 */
import { tradeConsumesSnapshot } from "./brain-live";
import type { TradeIntent } from "./policy";

/** How long a refused curve coin waits before the basket asks for it again. */
export const COIN_WAIT_SEC = 3_600;

export interface RefusedBuys {
  /** How a buy ended. A status that moved nothing, or none at all, is a refusal. */
  note(intent: TradeIntent, status: string | null | undefined, nowSec: number): void;
  /** Token addresses, lowercased. */
  today(nowSec: number): ReadonlySet<string>;
  /** Curve coins whose buy was refused within the last hour, lowercased. */
  coins(nowSec: number): ReadonlySet<string>;
}

export function refusedBuys(): RefusedBuys {
  let day = -1;
  let tokens = new Set<string>();
  const coins = new Map<string, number>();
  const on = (nowSec: number) => {
    const now = Math.floor(nowSec / 86_400);
    if (now !== day) {
      day = now;
      tokens = new Set();
    }
    return tokens;
  };
  return {
    note(intent, status, nowSec) {
      if (intent.kind === "curve-trade") {
        if (tradeConsumesSnapshot(status)) coins.delete(intent.assetOut.toLowerCase());
        else coins.set(intent.assetOut.toLowerCase(), nowSec);
        return;
      }
      if (intent.kind !== "swap") return;
      const token = intent.buyToken.toLowerCase();
      if (tradeConsumesSnapshot(status)) on(nowSec).delete(token);
      else on(nowSec).add(token);
    },
    // A copy: a snapshot must not change under the strategy reading it.
    today: (nowSec) => new Set(on(nowSec)),
    coins: (nowSec) => new Set([...coins].flatMap(([token, at]) => (nowSec - at < COIN_WAIT_SEC ? [token] : []))),
  };
}
