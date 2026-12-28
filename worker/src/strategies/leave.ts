/**
 * IS IT TIME TO LEAVE A HELD COIN? By its own rules and at the price it has
 * now, also while it moves. What is seen once is not always so: a price that
 * stood for a moment sells nothing.
 *
 * Measured on every trade of a night at Robinhood Chain (27 to 28 December
 * 2026, pools from $25,000): of the falls through a tenth, 20% were gone after
 * three seconds, 43% after ten and no more than half after a minute. A fall
 * that is real costs about 2% more in ten seconds and 6% in a minute.
 */
import type { ExitPrice } from "../venues/exit-price";
import { shouldExit, type ExitVerdict, type OpenPosition, type TrencherConfig } from "./trencher";

/** A fall is believed when it still stands this much later. */
export const FALL_STANDS_MS = 10_000;
/** Money that has left a pool comes back in no later block. The second answer only has to be one. */
export const GONE_STANDS_MS = 2_000;
/** Then it is left to the next round, and the coin is kept. */
const LOOKS = 4;

export interface LeaveDeps {
  /** null: the chain answered that no money is left. undefined: not known. */
  exitPrice: (pos: OpenPosition) => Promise<ExitPrice | null | undefined>;
  /** What a sale of `raw` would bring now, USDG 6dp. null: no answer, or no way. */
  brings: (pos: OpenPosition, raw: bigint) => Promise<bigint | null>;
  /** Practice has nothing to book a sale at when nobody knows a price: the coin waits there. */
  practice: () => boolean;
  now?: () => number;
  wait?: (ms: number) => Promise<void>;
}

export interface Leaving {
  verdict: ExitVerdict;
  price: ExitPrice | null | undefined;
  /** A profit is only taken at this height: the least the sale may bring, USDG 6dp. */
  atLeastUsdg?: bigint;
}

export async function leaving(pos: OpenPosition, raw: bigint, cfg: TrencherConfig, d: LeaveDeps): Promise<Leaving> {
  const now = d.now ?? Date.now, wait = d.wait ?? ((ms: number) => new Promise<void>((r) => { setTimeout(r, ms); }));
  let since: number | null = null, needs = 0;
  for (let look = 1; ; look++) {
    const price = await d.exitPrice(pos);
    const nowSec = Math.floor(now() / 1000);
    const verdict = shouldExit(pos, { price8: price === undefined ? undefined : (price?.price8 ?? null), liquidityUsd: price?.liquidityUsd ?? null, nowSec }, cfg);
    if (verdict.exit && (verdict.cause === "aged" || verdict.cause === "take")) return sold(pos, raw, cfg, d, { verdict, price }, nowSec);
    if (!verdict.exit && price !== undefined) return { verdict, price };
    if (verdict.exit) {
      // A fall that stood says nothing about a pool that seems empty now: each has to stand for itself.
      if (since === null || needs !== stands(verdict)) [since, needs] = [now(), stands(verdict)];
      if (now() - since >= needs) return sold(pos, raw, cfg, d, { verdict, price }, nowSec);
    }
    if (look === LOOKS) return { verdict: { exit: false }, price };
    await wait(verdict.exit ? since! + needs - now() : GONE_STANDS_MS);
  }
}

const stands = (v: ExitVerdict): number => (v.exit && v.cause === "stop" ? FALL_STANDS_MS : GONE_STANDS_MS);

/** The sale's own quote has the last word about a profit, and about a fall that only one pool shows. */
async function sold(pos: OpenPosition, raw: bigint, cfg: TrencherConfig, d: LeaveDeps, l: Leaving, nowSec: number): Promise<Leaving> {
  if (!l.verdict.exit) return l;
  const { cause } = l.verdict, practice = d.practice(), kept: Leaving = { verdict: { exit: false }, price: l.price };
  if (practice && !l.price) return kept;
  if (cause === "aged" || cause === "unpriceable" || (cause === "drain" && !practice)) return l;
  const got = await d.brings(pos, raw), cost = pos.qtyRaw > 0n ? (pos.costUsdg * raw) / pos.qtyRaw : pos.costUsdg;
  if (cause === "drain") return got === null ? kept : l;
  // Neither a profit nor a fall then, but its time may still be up.
  const clock: Leaving = { verdict: shouldExit(pos, { price8: undefined, liquidityUsd: null, nowSec }, cfg), price: l.price };
  if (cause === "stop") return got !== null && got * 10_000n > cost * BigInt(10_000 - cfg.stopLossBps) ? clock : l;
  const atLeastUsdg = (cost * BigInt(10_000 + cfg.takeProfitBps)) / 10_000n;
  return got === null || got < atLeastUsdg ? clock : { ...l, atLeastUsdg };
}
