/**
 * THE COIN FINDER'S LIST, READ ONCE FOR EVERYBODY.
 *
 * One question to the shared Postgres every two seconds at most, however many pages are open. Self-hosted there is no
 * shared Postgres and no finder in it, so there is nothing to read and the Market is the one it always was.
 */
import type { CoinCandle, CoinFact } from "@merrymen/core";
import { coinsOfEach } from "../../../worker/src/coins-of-each";
import { coinCandles, coinSnapshot, factsOf, readMark } from "../../../worker/src/finder/store";
import { chainOfRef, seenOf, shownOf, refOfChain, type SeenCoin, type SeenMarket } from "@/world/logic/coins";
import { withReadDb } from "./ledger";
import { sharedAnswer, sharedAnswers } from "./shared-answer";

const reading = <T>(ask: (db: Parameters<typeof coinSnapshot>[0]) => Promise<T>): Promise<T | null> => (process.env.DATABASE_URL ? withReadDb((db) => (db ? ask(db) : Promise.resolve(null)), "spot") : Promise.resolve(null));
const byChain = (readTo: Record<string, number>): SeenMarket["readTo"] => Object.fromEntries(Object.entries(readTo).flatMap(([ref, at]) => { const c = chainOfRef(ref); return c ? [[c, at]] : []; }));

const KEPT = { freshMs: 2_000, staleMs: 2_000, ours: true } as const;
export const sharedCoins = sharedAnswer<SeenMarket | null>({
  ...KEPT, keepMs: 60_000, ok: (v) => v !== null,
  read: () => reading(async (db) => { const s = await coinsOfEach(db, { busiest: 500, newest: 200 }); return s && { at: s.at, readTo: byChain(s.readTo), coins: shownOf(s.coins, s.at) }; }),
});

type Candle = Pick<CoinCandle, "at"> & { open: number; high: number; low: number; close: number };
export interface SeenOne { at: number; /** From when on its price is known here. */ since: number | null; /** Up to when every one of its trades was read. Null: its price is asked for. */ allTo: number | null; readTo: SeenMarket["readTo"]; /** Null: the finder has never seen it. */ coin: SeenCoin | null; facts: Pick<CoinFact, "fact" | "answer" | "value" | "checkedAt">[]; /** The last four hours, a minute each. */ m1: Candle[]; /** Five days, an hour each. */ h1: Candle[] }
/** Without the minutes in which its main pool stood still. */
const traded = (list: readonly CoinCandle[]): Candle[] => list.flatMap(({ at, open, high, low, close }) => (open === null || high === null || low === null || close === null ? [] : [{ at, open, high, low, close }]));

/** One coin, by its address as `coinAddress` writes it. */
export const sharedCoin = sharedAnswers<SeenOne | null>({
  ...KEPT, keepMs: 60_000, max: 500, ok: (v) => v !== null,
  read: (address) => reading(async (db) => {
    const chain = refOfChain(address.startsWith("0x") ? "robinhood" : "solana"), s = await coinSnapshot(db, { most: 0, also: [{ chain, address }] }); if (!s) return null;
    const now = s.coins[0], one = { at: s.at, since: null, allTo: null, readTo: byChain(s.readTo), coin: now ? seenOf(now) : null, facts: [], m1: [], h1: [] }; if (!now) return one;
    const [facts, m1, h1] = [await factsOf(db, now.coinId), await coinCandles(db, now.coinId, "1m", s.at - 4 * 3_600), await coinCandles(db, now.coinId, "1h", s.at - 5 * 86_400)];
    // On Robinhood Chain every trade is read, and an hour without one is an hour in which nothing changed. On Solana prices are asked for, and known from the first one on.
    const a = traded(m1), b = traded(h1), since = chain === refOfChain("robinhood") ? (await readMark(db, chain))?.since ?? null : a[0] && (!b[0] || a[0].at < b[0].at + 3_600) ? a[0].at : b[0]?.at ?? null;
    return { ...one, since, allTo: chain === refOfChain("robinhood") ? s.readTo[chain] ?? null : null, facts: facts.map(({ fact, answer, value, checkedAt }) => ({ fact, answer, value, checkedAt })), m1: a, h1: b };
  }),
});
