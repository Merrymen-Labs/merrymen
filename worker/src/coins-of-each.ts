/**
 * WHAT IS READ OF THE FINDER'S LIST, FOR THE MARKET AND FOR THE AGENTS ALIKE: of each chain its busiest coins and its
 * newest. Counted for each chain by itself, inside the question: Solana has a hundred times the traffic, and one limit for
 * both would leave of Robinhood Chain nothing at all.
 */
import type { CoinSnapshot } from "../../packages/core/src/coins";
import type { ChainRef } from "../../packages/core/src/ids";
import { tablePresent, type Db } from "./db";
import { coinSnapshot } from "./finder/store";

/** Null where no finder has made its tables yet. */
export async function coinsOfEach(db: Pick<Db, "prepare">, { busiest, newest = 0, now }: { busiest: number; newest?: number; now?: number }): Promise<CoinSnapshot | null> {
  if (!(await tablePresent(db, "coin_now"))) return null;
  const also = (await db.prepare(`
    SELECT chain, address FROM (SELECT c.chain, c.address,
        row_number() OVER (PARTITION BY c.chain ORDER BY n.usd_1h DESC NULLS LAST, c.id) AS busy, row_number() OVER (PARTITION BY c.chain ORDER BY n.made_at DESC NULLS LAST, c.id) AS young
      FROM coin_now n JOIN coin c ON c.id = n.coin_id WHERE n.shown AND c.class = 'meme') of_each WHERE busy <= ? OR young <= ?`).all(busiest, newest)) as { chain: ChainRef; address: string }[];
  return coinSnapshot(db, { most: 0, also, now });
}
