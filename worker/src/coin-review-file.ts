/**
 * WHAT A REVIEW READS ABOUT A COIN, FROM OUR OWN FINDER: the five-minute bars of its last two hours and the trades of its last
 * hour, one small file for each coin that an agent can buy and that traded within the hour. Written beside the coin list
 * (coin-file.ts), by the same rules, and read by an agent only when it reviews that coin.
 *
 * WHAT THE NUMBERS COVER: trades, dollars and people are those of all pools of the coin, its price is that of its deepest
 * one. The order may go through another (CoinWay). Whoever hands them on says so (venues/pool-evidence.ts).
 */
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { CHAINS } from "../../packages/core/src/ids";
import { writeFileAtomic } from "./atomic-write";
import type { CoinFile } from "./coin-file";
import type { Db } from "./db";
import { reviewsOf, type CoinReview } from "./finder/store";
import { TRADE_SAMPLE_MAX, type EvidenceLegs } from "./venues/pool-evidence";

const DIR = "coin-reviews";
/** `to`: until when the chain was read when this was written. A file stays as it is while nothing in it changed; how new it is then, the list says. */
interface ReviewFile extends CoinReview { v: 1; to: number }

/** The files of all coins, kept by the orchestrator. */
export class ReviewFiles {
  private readonly dir: string;
  /** What lies there, by coin. Null until the first round: whatever an earlier copy left goes then. */
  private there: Map<string, string> | null = null;
  constructor(home: string) { this.dir = path.join(home, DIR); }

  /** Takes them all away: none is better than one that is taken to be new. */
  clear(): void { rmSync(this.dir, { recursive: true, force: true }); this.there = null; }

  async write(db: Pick<Db, "prepare">, file: CoinFile): Promise<void> {
    const to = file.readTo[CHAINS.robinhood], coins = new Map(file.coins.filter((c) => c.way && (c.usd1h ?? 0) > 0).map((c) => [c.coinId, c.address]));
    if (typeof to !== "number") return;
    const got = await reviewsOf(db, [...coins.keys()], to, TRADE_SAMPLE_MAX), names = new Set([...coins].filter(([id]) => got.has(id)).map(([, address]) => `${address}.json`));
    if (!this.there) {
      mkdirSync(this.dir, { recursive: true });
      this.there = new Map(readdirSync(this.dir).map((name) => [name, ""]));
    }
    for (const name of [...this.there.keys()]) if (!names.has(name)) { rmSync(path.join(this.dir, name), { force: true }); this.there.delete(name); }
    for (const [id, review] of got) {
      const name = `${coins.get(id)!}.json`, text = JSON.stringify(review);
      if (this.there.get(name) === text) continue;
      this.there.set(name, "");
      await writeFileAtomic(path.join(this.dir, name), JSON.stringify({ v: 1, to, ...review } satisfies ReviewFile), 0o444);
      this.there.set(name, text);
    }
  }
}

/** A coin's evidence out of its file, or null where there is none and the index is asked. `at`: how far the list was read that named the coin, in milliseconds. */
export function reviewLegs(token: string, at: number | null, env: Readonly<Record<string, string | undefined>> = process.env): EvidenceLegs | null {
  const home = env.MERRYMEN_FLEET_HOME?.trim(), coin = token.toLowerCase();
  if (!home || at === null || !/^0x[0-9a-f]{40}$/.test(coin)) return null;
  let f: ReviewFile;
  try { f = JSON.parse(readFileSync(path.join(home, DIR, `${coin}.json`), "utf8")) as ReviewFile; } catch { return null; }
  if (f?.v !== 1 || !Array.isArray(f.bars) || !Array.isArray(f.trades) || typeof f.to !== "number") return null;
  const said = { failed: false, observedAt: Math.max(at, f.to * 1000) };
  return {
    own: true,
    candles: async () => ({ ...said, data: f.bars.map(([time, open, high, low, close, volume]) => ({ time, open, high, low, close, volume })) }),
    trades: async () => ({ ...said, data: f.trades.map(([block, i, time, buy, usd, priceUsd, wallet, tx]) => ({ id: `${block}:${i}`, tx, time, side: buy ? "buy" as const : "sell" as const, usd, priceUsd, wallet })) }),
  };
}
