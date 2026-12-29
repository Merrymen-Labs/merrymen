/**
 * THE COIN FINDER'S LIST, READ ONCE FOR EVERYBODY.
 *
 * One question to the shared Postgres every two seconds at most, however many pages are open. Self-hosted there is no
 * shared Postgres and no finder in it, so there is nothing to read and the Market is the one it always was.
 */
import { CASH, type CoinCandle, type CoinFact } from "@merrymen/core";
import { coinsOfEach } from "../../../worker/src/coins-of-each";
import { coinCandles, coinSnapshot, factsOf, readMark, WAY_SIZE_AGE_S, waysOf } from "../../../worker/src/finder/store";
import { chainOfRef, seenOf, shownOf, refOfChain, type SeenCoin, type SeenMarket } from "@/world/logic/coins";
import { countedAs, mayBeNew, wasCounted, type Counted } from "@/world/logic/counted";
import type { WayIn } from "./can-buy";
import { finderOn } from "./finder-on";
import { withReadDb } from "./ledger";
import { sharedAnswer, sharedAnswers } from "./shared-answer";

const reading = <T>(ask: (db: Parameters<typeof coinSnapshot>[0]) => Promise<T>): Promise<T | null> => (process.env.DATABASE_URL ? withReadDb((db) => (db ? ask(db) : Promise.resolve(null)), "spot") : Promise.resolve(null));
const byChain = (readTo: Record<string, number>): SeenMarket["readTo"] => Object.fromEntries(Object.entries(readTo).flatMap(([ref, at]) => { const c = chainOfRef(ref); return c ? [[c, at]] : []; }));

const KEPT = { freshMs: 2_000, staleMs: 2_000, ours: true } as const;
export const sharedCoins = sharedAnswer<SeenMarket | null>({
  ...KEPT, keepMs: 60_000, ok: (v) => v !== null,
  read: () => reading(async (db) => {
    const s = await coinsOfEach(db, { busiest: 500, newest: 200 }); if (!s) return null;
    const coins = shownOf(s.coins, s.at), shown = new Set(coins.map((c) => c.address)), like = s.coins.filter((c) => shown.has(c.address) && mayBeNew(c, s.at)).map((c) => c.coinId);
    return { at: s.at, readTo: byChain(s.readTo), coins, counted: like.length > 0 && [...(await venuesOf(db, like)).values()].some(wasCounted) };
  }),
});

type Db = Parameters<typeof coinSnapshot>[0];
/** On which exchange each coin is traded: the pool its price is from, or the one that was measured last. */
async function venuesOf(db: Db, ids: readonly number[]): Promise<Map<number, string>> {
  const got = (await db.prepare(`SELECT n.coin_id AS id, p.venue FROM coin_now n CROSS JOIN LATERAL (SELECT venue FROM pool WHERE (n.pool_id IS NOT NULL AND id = n.pool_id) OR (n.pool_id IS NULL AND coin_id = n.coin_id) ORDER BY size_at DESC NULLS LAST, size_usd DESC NULLS LAST, id LIMIT 1) p WHERE n.coin_id = ANY(?::bigint[])`).all(ids)) as { id: number; venue: string }[];
  return new Map(got.map((r) => [Number(r.id), r.venue]));
}
/**
 * What agents can buy each coin through. Null: nothing. Not in the map: not known. The finder's "none" is about Uniswap v3.
 * An agent may also go through a v4 pool against dollars, so the larger of the two counts, and over some launch curves, so
 * of a coin that is still on one nothing is said.
 */
async function waysIn(db: Db, ids: readonly number[]): Promise<Map<number, WayIn | null>> {
  const ways = await waysOf(db, ids), out = new Map<number, WayIn | null>(); if (!ways.size) return out;
  const rest = (await db.prepare(`SELECT coin_id AS id, bool_and(venue = 'pons') AS curve, count(*) FILTER (WHERE venue = 'uniswap-v4' AND quote = ?) > 0 AS v4,
    CASE WHEN bool_or(venue = 'uniswap-v4' AND quote = ? AND size_usd IS NULL) THEN NULL ELSE coalesce(max(size_usd) FILTER (WHERE venue = 'uniswap-v4' AND quote = ?), 0) END AS "sizeUsd"
    FROM (SELECT p.coin_id, p.venue, p.quote, CASE WHEN p.size_at >= m.at - ${WAY_SIZE_AGE_S} THEN p.size_usd END AS size_usd FROM pool p LEFT JOIN finder_mark m ON m.source = p.chain WHERE p.coin_id = ANY(?::bigint[])) x GROUP BY coin_id`).all(...Array<string>(3).fill(CASH.USDG.toLowerCase()), [...ways.keys()])) as { id: number; curve: boolean; v4: boolean; sizeUsd: number | null }[];
  for (const { id, curve, v4, sizeUsd } of rest) { const way = ways.get(Number(id)); if (way || v4) out.set(Number(id), { sizeUsd: way?.sizeUsd === null || sizeUsd === null ? null : Math.max(way?.sizeUsd ?? 0, sizeUsd) }); else if (!curve) out.set(Number(id), null); }
  return out;
}
/** The same for coins of Robinhood Chain by their addresses, in lower case. Without a finder nothing is known. */
export async function waysInOf(addresses: readonly string[]): Promise<Map<string, WayIn | null>> {
  const got = finderOn() ? await reading(async (db) => { const chain = refOfChain("robinhood"), s = await coinSnapshot(db, { most: 0, also: addresses.map((address) => ({ chain, address })) }), ways = s && (await waysIn(db, s.coins.map((c) => c.coinId))); return s?.coins.flatMap((c): [string, WayIn | null][] => (ways!.has(c.coinId) ? [[c.address, ways!.get(c.coinId)!]] : [])) ?? null; }) : null;
  return new Map(got ?? []);
}

type Candle = Pick<CoinCandle, "at"> & { open: number; high: number; low: number; close: number };
export interface SeenOne { at: number; /** From when on its price is known here. */ since: number | null; /** Up to when every one of its trades was read. Null: its price is asked for. */ allTo: number | null; readTo: SeenMarket["readTo"]; /** Null: the finder has never seen it. */ coin: SeenCoin | null; /** What agents can buy it through. Null: nothing. Left out: not known. */ way?: WayIn | null; /** Which of the coins that we counted it is like (world/logic/counted.ts). Null: none, or not known. */ counted?: Counted | null; facts: Pick<CoinFact, "fact" | "answer" | "value" | "checkedAt">[]; /** The last four hours, a minute each. */ m1: Candle[]; /** Five days, an hour each. */ h1: Candle[] }
/** Without the minutes in which its main pool stood still. */
const traded = (list: readonly CoinCandle[]): Candle[] => list.flatMap(({ at, open, high, low, close }) => (open === null || high === null || low === null || close === null ? [] : [{ at, open, high, low, close }]));

/** One coin, by its address as `coinAddress` writes it. */
export const sharedCoin = sharedAnswers<SeenOne | null>({
  ...KEPT, keepMs: 60_000, max: 500, ok: (v) => v !== null,
  read: (address) => reading(async (db) => {
    const chain = refOfChain(address.startsWith("0x") ? "robinhood" : "solana"), s = await coinSnapshot(db, { most: 0, also: [{ chain, address }] }); if (!s) return null;
    const now = s.coins[0], one = { at: s.at, since: null, allTo: null, readTo: byChain(s.readTo), coin: now ? seenOf(now) : null, facts: [], m1: [], h1: [] }; if (!now) return one;
    const way = chain === refOfChain("robinhood") ? (await waysIn(db, [now.coinId])).get(now.coinId) : undefined;
    const [facts, m1, h1] = [await factsOf(db, now.coinId), await coinCandles(db, now.coinId, "1m", s.at - 4 * 3_600), await coinCandles(db, now.coinId, "1h", s.at - 5 * 86_400)];
    // On Robinhood Chain every trade is read, and an hour without one is an hour in which nothing changed. On Solana prices are asked for, and known from the first one on.
    const a = traded(m1), b = traded(h1), since = chain === refOfChain("robinhood") ? (await readMark(db, chain))?.since ?? null : a[0] && (!b[0] || a[0].at < b[0].at + 3_600) ? a[0].at : b[0]?.at ?? null;
    const counted = chain === refOfChain("solana") ? countedAs(now, (await venuesOf(db, [now.coinId])).get(now.coinId) ?? null, s.at) : undefined;
    return { ...one, ...(counted === undefined ? {} : { counted }), ...(way === undefined ? {} : { way }), since, allTo: chain === refOfChain("robinhood") ? s.readTo[chain] ?? null : null, facts: facts.map(({ fact, answer, value, checkedAt }) => ({ fact, answer, value, checkedAt })), m1: a, h1: b };
  }),
});
