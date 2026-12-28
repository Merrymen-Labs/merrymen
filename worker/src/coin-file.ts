/**
 * THE COINS THE FINDER SEES, HANDED TO THE AGENTS AS ONE FILE. Off unless MERRYMEN_FINDER=1, like the finder (finder/main.ts).
 *
 * An agent has no address of the database, on purpose (ledger-mirror.ts, header). So the orchestrator asks once for all of
 * them, every twenty seconds, and lays the answer into the fleet's home, with one small file for each coin that may come up
 * for a review (coin-review-file.ts). An agent reads it when it looks for coins, and only while it is fresh: the file itself,
 * and how far the chain was read. Else it asks the outside index as it did.
 *
 * IT IS A LIST AND NOTHING MORE. Whatever an agent finds in it goes through the same screens and the same gates as a coin
 * from the index; nothing here may buy, and nothing here is asked about a sale.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { COIN_BUY_AGE_S, type CoinNow, type CoinSnapshot, type CoinWay } from "../../packages/core/src/coins";
import { CHAINS } from "../../packages/core/src/ids";
import { CASH } from "../../packages/core/src/tokens";
import { writeFileAtomicSync } from "./atomic-write";
import { ReviewFiles } from "./coin-review-file";
import { coinsOfEach } from "./coins-of-each";
import type { Db } from "./db";
import { waysOf } from "./finder/store";
import { errorText } from "./redact-urls";
import type { LeftOut, OwnTape } from "./trencher-brain";
import { emptyGeckoBuckets, type GeckoPool } from "./venues/geckoterminal";

type Env = Readonly<Record<string, string | undefined>>;
export const finderOn = (env: Env): boolean => env.MERRYMEN_FINDER?.trim() === "1";
export const COIN_FILE = "coins.json";
const EVERY_MS = 20_000, OF_EACH = 300;

/** A coin with its way in: null when the chain has none, left out while that is not known. */
export type FiledCoin = CoinNow & { way?: CoinWay | null };
export interface CoinFile { v: 1; at: number; readTo: CoinSnapshot["readTo"]; coins: FiledCoin[] }

/** What the agents are told now, or null where there is no finder. */
export async function readCoinsForAgents(db: Db, now?: number): Promise<CoinFile | null> {
  const s = await coinsOfEach(db, { busiest: OF_EACH, now });
  if (!s) return null;
  const ways = await waysOf(db, s.coins.filter((c) => c.chain === CHAINS.robinhood).map((c) => c.coinId));
  return { v: 1, at: s.at, readTo: s.readTo, coins: s.coins.map((c) => ({ ...c, way: ways.get(c.coinId) })) };
}

export interface CoinFileDeps { env: Env; home: string; db: () => Promise<Db>; log: (line: string) => void; everyMs?: number }
/** Writes the files again and again beside the main loop, never two at once, and never throws. The answer stops it; null when it is off. */
export function startCoinFile({ env, home, db, log, everyMs = EVERY_MS }: CoinFileDeps): (() => void) | null {
  if (!finderOn(env)) return null;
  let stopped = false, said = "", timer: NodeJS.Timeout | undefined;
  const reviews = new ReviewFiles(home);
  const pass = async () => {
    let word = "written";
    try {
      const pg = await db(), file = await readCoinsForAgents(pg);
      if (!file) word = "no finder has written here yet";
      else {
        // The coins' own files first: whoever reads this list may take them to be as new as it is. If they cannot be written they go, and the list stays.
        await reviews.write(pg, file).catch((e) => { reviews.clear(); word = `written, without candles and trades: ${errorText(e).slice(0, 200)}`; });
        if (!stopped) writeFileAtomicSync(path.join(home, COIN_FILE), JSON.stringify(file), 0o444);
      }
    } catch (e) { word = `not written: ${errorText(e).slice(0, 200)}`; }
    if (word !== said) { said = word; log(`coin list for the agents: ${word}`); }
    if (!stopped) { timer = setTimeout(pass, everyMs); timer.unref(); }
  };
  void pass();
  return () => { stopped = true; clearTimeout(timer); };
}

const pc = (x: number | null) => (x === null ? null : x * 100);
/** The pool's name as the index writes one, by which the rest of an agent knows its fee (thrift.ts feeInName). */
const nameOf = (c: FiledCoin, way: CoinWay) => `${c.symbol ?? "?"} / ${way.quote === CASH.USDG.toLowerCase() ? "USDG" : "WETH"} ${Number((way.fee * 100).toFixed(4))}%`;
function rowOf(c: FiledCoin, way: CoinWay): GeckoPool {
  // Of five minutes only dollars and price: who traded in them is mostly not known yet, so a coin put aside is not taken up again for its new buyers (trencher-brain.ts materialChange).
  const buckets = emptyGeckoBuckets(), day = { changePct: pc(c.change24h), volumeUsd: c.usd24h, buys: c.buys24h, sells: c.sells24h, buyers: c.buyers24h };
  buckets.m5 = { ...buckets.m5, changePct: pc(c.change5m), volumeUsd: c.usd5m };
  buckets.h1 = { changePct: pc(c.change1h), volumeUsd: c.usd1h, buys: c.buys1h, sells: c.sells1h, buyers: c.buyers1h, sellers: c.sellers1h };
  buckets.h24 = { ...buckets.h24, ...day };
  return { own: true, poolId: way.pool, poolAddress: way.pool as `0x${string}`, tokenAddress: c.address as `0x${string}`, name: nameOf(c, way), dex: "uniswap-v3-robinhood", priceUsd: c.price, reserveUsd: way.sizeUsd, fdvUsd: c.valueUsd,
    volume24hUsd: day.volumeUsd, change24hPct: day.changePct, change1hPct: pc(c.change1h), buys24h: day.buys, sells24h: day.sells, buyers24h: day.buyers, buckets,
    // The age the rules mean is the pool's: an old coin can get a new one today. Not known: mostly it was there before we watched, and the coin's own age stands.
    createdAt: way.madeAt ?? c.madeAt };
}
/** What keeps a coin off the list however well it trades. */
const outOf = (c: FiledCoin): LeftOut | null => c.facts.sell === "no" ? "cannot-sell-again" : c.agree === "no" ? "prices-differ" : c.way === null ? "no-way-in" : c.way ? null : "way-in-unknown";

/**
 * The coins of Robinhood Chain an agent can buy, in the shape its search and its tape know, and those left out; or null: no
 * switch, no file, too old, or the finder has not watched a whole day yet, without which the screens would refuse every one.
 * Null means "ask the index".
 */
export function finderTape(nowSec: number, env: Env = process.env): OwnTape | null {
  const home = env.MERRYMEN_FLEET_HOME?.trim();
  if (!finderOn(env) || !home) return null;
  let file: CoinFile;
  try { file = JSON.parse(readFileSync(path.join(home, COIN_FILE), "utf8")) as CoinFile; } catch { return null; }
  const read = file?.readTo?.[CHAINS.robinhood];
  if (file?.v !== 1 || !Array.isArray(file.coins) || typeof read !== "number" || !(nowSec - Math.min(read, file.at) <= COIN_BUY_AGE_S)) return null;
  const coins = file.coins.filter((c) => c.chain === CHAINS.robinhood && /^0x[0-9a-f]{40}$/.test(c.address) && c.price !== null);
  if (!coins.some((c) => c.usd24h !== null && c.buyers24h !== null && (c.buys24h ?? null) !== null)) return null;
  const pools: GeckoPool[] = [], left: { tokenAddress: string; reason: LeftOut }[] = [];
  for (const c of coins) {
    const reason = outOf(c);
    if (reason) left.push({ tokenAddress: c.address, reason }); else pools.push(rowOf(c, c.way!));
  }
  return { at: read * 1000, pools, left };
}
/** The same for the search that writes messages. */
export const finderPools = (nowSec: number, env: Env = process.env): GeckoPool[] | null => finderTape(nowSec, env)?.pools ?? null;
