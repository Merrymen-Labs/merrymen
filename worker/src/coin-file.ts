/**
 * THE COINS THE FINDER SEES, HANDED TO THE AGENTS AS ONE FILE. Off unless MERRYMEN_FINDER=1, like the finder (finder/main.ts).
 *
 * An agent has no address of the database, on purpose (ledger-mirror.ts, header). So the orchestrator asks once for all of
 * them, every twenty seconds, and lays the answer into the fleet's home. An agent reads it only when it looks for coins,
 * and only while it is fresh: the file itself, and how far the chain was read. Else it asks the outside index as it did.
 *
 * IT IS A LIST AND NOTHING MORE. Whatever an agent finds in it goes through the same screen, the same scout and the same
 * gates as a coin from the index; nothing here may buy, and nothing here is asked about a sale.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { COIN_BUY_AGE_S, type CoinNow, type CoinSnapshot } from "../../packages/core/src/coins";
import { CHAINS } from "../../packages/core/src/ids";
import { writeFileAtomicSync } from "./atomic-write";
import { coinsOfEach } from "./coins-of-each";
import type { Db } from "./db";
import { PONS_CURVE_DEX, PONS_GRADUATED_DEX } from "./discovery";
import { errorText } from "./redact-urls";
import { emptyGeckoBuckets, type GeckoPool } from "./venues/geckoterminal";

type Env = Readonly<Record<string, string | undefined>>;
export const finderOn = (env: Env): boolean => env.MERRYMEN_FINDER?.trim() === "1";
export const COIN_FILE = "coins.json";
const EVERY_MS = 20_000, OF_EACH = 300;

/** A coin with the pool its price comes from. `goal`: that is still a launch curve. */
export type FiledCoin = CoinNow & { pool: { address: string; venue: string; curve: boolean } | null };
export interface CoinFile { v: 1; at: number; readTo: CoinSnapshot["readTo"]; coins: FiledCoin[] }

/** What the agents are told now, or null where there is no finder. */
export async function readCoinsForAgents(db: Db, now?: number): Promise<CoinFile | null> {
  const s = await coinsOfEach(db, { busiest: OF_EACH, now });
  if (!s) return null;
  const pools = (await db.prepare(`SELECT n.coin_id AS coin, p.address, p.venue, p.goal IS NOT NULL AS curve FROM coin_now n JOIN pool p ON p.id = n.pool_id WHERE n.coin_id = ANY(?::bigint[])`).all(s.coins.map((c) => c.coinId))) as { coin: number; address: string; venue: string; curve: boolean }[];
  const by = new Map(pools.map(({ coin, ...p }) => [Number(coin), p]));
  return { v: 1, at: s.at, readTo: s.readTo, coins: s.coins.map((c) => ({ ...c, pool: by.get(c.coinId) ?? null })) };
}

export interface CoinFileDeps { env: Env; home: string; db: () => Promise<Db>; log: (line: string) => void; everyMs?: number }
/** Writes the file again and again beside the main loop, never two at once, and never throws. The answer stops it; null when it is off. */
export function startCoinFile({ env, home, db, log, everyMs = EVERY_MS }: CoinFileDeps): (() => void) | null {
  if (!finderOn(env)) return null;
  let stopped = false, said = "", timer: NodeJS.Timeout | undefined;
  const pass = async () => {
    let word = "written";
    try {
      const file = await readCoinsForAgents(await db());
      if (!file) word = "no finder has written here yet"; else if (!stopped) writeFileAtomicSync(path.join(home, COIN_FILE), JSON.stringify(file), 0o444);
    } catch (e) { word = `not written: ${errorText(e).slice(0, 200)}`; }
    if (word !== said) { said = word; log(`coin list for the agents: ${word}`); }
    if (!stopped) { timer = setTimeout(pass, everyMs); timer.unref(); }
  };
  void pass();
  return () => { stopped = true; clearTimeout(timer); };
}

/** The index's own names for a venue, by which the rest of an agent knows one. */
const dexOf = (c: FiledCoin): string => !c.pool ? "unknown" : c.pool.venue === "pons" ? PONS_CURVE_DEX : c.launchpad === "pons" && c.pool.venue === "uniswap-v4" ? PONS_GRADUATED_DEX : /^uniswap-v\d$/.test(c.pool.venue) ? `${c.pool.venue}-robinhood` : c.pool.venue;
const pc = (x: number | null) => (x === null ? null : x * 100);

/**
 * The coins of Robinhood Chain an agent may look at, in the shape its search knows, or null: no switch, no file, too old, or
 * the finder has not watched a whole day yet, without which the screen would refuse every one. Null means "ask the index".
 */
export function finderPools(nowSec: number, env: Env = process.env): GeckoPool[] | null {
  const home = env.MERRYMEN_FLEET_HOME?.trim();
  if (!finderOn(env) || !home) return null;
  let file: CoinFile;
  try { file = JSON.parse(readFileSync(path.join(home, COIN_FILE), "utf8")) as CoinFile; } catch { return null; }
  const read = file?.readTo?.[CHAINS.robinhood];
  if (file?.v !== 1 || !Array.isArray(file.coins) || typeof read !== "number" || !(nowSec - file.at <= COIN_BUY_AGE_S) || !(file.at - read <= COIN_BUY_AGE_S)) return null;
  // One that cannot be sold again, or whose price two sources do not agree on, is not worth a look.
  const own = file.coins.filter((c) => c.chain === CHAINS.robinhood && /^0x[0-9a-f]{40}$/.test(c.address) && c.price !== null && c.facts.sell !== "no" && c.agree !== "no");
  if (!own.some((c) => c.usd24h !== null && c.buyers24h !== null)) return null;
  return own.map((c): GeckoPool => {
    const at = c.pool?.address ?? "", buckets = emptyGeckoBuckets();
    buckets.m5 = { ...buckets.m5, changePct: pc(c.change5m), volumeUsd: c.usd5m };
    buckets.h1 = { changePct: pc(c.change1h), volumeUsd: c.usd1h, buys: c.buys1h, sells: c.sells1h, buyers: c.buyers1h, sellers: c.sellers1h };
    buckets.h24 = { ...buckets.h24, changePct: pc(c.change24h), volumeUsd: c.usd24h, buyers: c.buyers24h };
    return { poolId: at || c.address, poolAddress: /^0x[0-9a-f]{40}$/.test(at) ? (at as `0x${string}`) : null, tokenAddress: c.address as `0x${string}`, name: c.symbol ?? "", dex: dexOf(c), priceUsd: c.price, reserveUsd: c.sizeUsd, fdvUsd: c.valueUsd,
      volume24hUsd: c.usd24h, change24hPct: pc(c.change24h), change1hPct: pc(c.change1h), buys24h: null, sells24h: null, buyers24h: c.buyers24h, buckets, createdAt: c.madeAt };
  });
}
