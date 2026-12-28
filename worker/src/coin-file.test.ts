/** THE FINDER'S LIST AS AN AGENT READS IT: only with the switch, only fresh, only Robinhood Chain, and through the same screen as ever. */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { CHAINS } from "../../packages/core/src/ids";
import { CASH } from "../../packages/core/src/tokens";
import { COIN_FILE, finderPools, finderTape, startCoinFile, type CoinFile, type FiledCoin } from "./coin-file";
import { ReviewFiles, reviewLegs } from "./coin-review-file";
import type { Db } from "./db";
import { discoverTrending } from "./discovery";
import { nullScout } from "./strategist/memecoin-scout";
import { feeInName, THRIFT, thriftRefusal } from "./thrift";
import { readPoolEvidence, summarizeEvidence } from "./venues/pool-evidence";
import { DISCOVERY_SCREEN } from "./venues/geckoterminal";

const home = mkdtempSync(path.join(tmpdir(), "coin-file-")), NOW = 1_800_000_000, env = { MERRYMEN_FINDER: "1", MERRYMEN_FLEET_HOME: home };
/** The writer's own clock keeps nobody awake, so the tests do. */
const awake = setInterval(() => {}, 1_000);
after(() => { clearInterval(awake); rmSync(home, { recursive: true, force: true }); });
const addr = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;
const coin = (n: number, o: Partial<FiledCoin> = {}): FiledCoin => ({ coinId: n, chain: CHAINS.robinhood, address: addr(n), symbol: `C${n}`, name: null, picture: null, class: "meme", launchpad: null, creator: null, price: 0.5, priceAt: NOW, change5m: 0.01, change1h: 0.05, change24h: -0.1, usd5m: 10, usd1h: 5_000, usd24h: 900_000, buys1h: 5, sells1h: 4, buyers1h: 3, sellers1h: 2, buys24h: 6_000, sells24h: 5_000, buyers24h: 4_000, sizeUsd: 400_000, valueUsd: 9_000_000, madeAt: NOW - 99, holders: null, topTen: null, facts: { sell: "yes", mint: "no", stop: "no", lock: "yes" }, factsAt: null, secondPrice: null, secondAt: null, agree: "unknown", way: { pool: addr(1000 + n), fee: 0.01, quote: CASH.WETH.toLowerCase(), sizeUsd: 150_000, madeAt: null }, ...o });
const lay = (coins: FiledCoin[], o: Partial<CoinFile> = {}) => writeFileSync(path.join(home, COIN_FILE), JSON.stringify({ v: 1, at: NOW, readTo: { [CHAINS.robinhood]: NOW }, coins, ...o }));

test("without the switch, without the fleet's home, without a file or with an old one there is no list, and the index is asked", () => {
  assert.equal(finderPools(NOW, env), null, "no file"); lay([coin(1)]); assert.equal(finderPools(NOW, env)?.length, 1);
  assert.equal(finderPools(NOW, { MERRYMEN_FLEET_HOME: home }), null); assert.equal(finderPools(NOW, { ...env, MERRYMEN_FINDER: "0" }), null); assert.equal(finderPools(NOW, { MERRYMEN_FINDER: "1" }), null);
  assert.equal(finderPools(NOW + 61, env), null, "the file is old"); lay([coin(1)], { readTo: { [CHAINS.robinhood]: NOW - 61 } }); assert.equal(finderPools(NOW, env), null, "the file is new and the chain in it is old");
  lay([coin(1)], { at: NOW - 25, readTo: { [CHAINS.robinhood]: NOW - 60 } }); assert.equal(finderPools(NOW, env)?.length, 1); assert.equal(finderPools(NOW + 1, env), null, "nothing is bought on what was read more than a minute ago, however new the file");
  lay([coin(1)], { readTo: { [CHAINS.solana]: NOW } }); assert.equal(finderPools(NOW, env), null); writeFileSync(path.join(home, COIN_FILE), "{half"); assert.equal(finderPools(NOW, env), null); writeFileSync(path.join(home, COIN_FILE), "null"); assert.equal(finderPools(NOW, env), null);
});

test("until the finder has watched a whole day it says nothing: the screen would refuse every coin for figures nobody has", () => { lay([coin(1, { usd24h: null, buyers24h: null })]); assert.equal(finderPools(NOW, env), null); lay([{ ...coin(1), buys24h: undefined as never }]); assert.equal(finderPools(NOW, env), null, "a list from before buys and sells were counted"); });

test("a coin comes with its way in: that pool, the money in that pool and its fee; the counts are the coin's own, and what is not known stays not known", () => {
  lay([coin(1, { usd5m: null }), coin(2, { way: { pool: addr(9), fee: 0.0005, quote: CASH.USDG.toLowerCase(), sizeUsd: null, madeAt: null }, symbol: null })]);
  const [a, b, ...rest] = finderPools(NOW, env)!; assert.equal(rest.length, 0);
  assert.deepEqual([a!.tokenAddress, a!.poolId, a!.poolAddress, a!.dex, a!.reserveUsd, a!.fdvUsd, a!.change24hPct, a!.change1hPct, a!.buys24h, a!.sells24h, a!.buyers24h, a!.buckets.m5.volumeUsd, a!.buckets.h1.buyers, a!.buckets.h24.buys, a!.buckets.h6.volumeUsd, a!.createdAt], [addr(1), addr(1001), addr(1001), "uniswap-v3-robinhood", 150_000, 9_000_000, -10, 5, 6_000, 5_000, 4_000, null, 3, 6_000, null, NOW - 99]);
  assert.deepEqual([a!.name, feeInName(a!.name), b!.name, feeInName(b!.name), b!.reserveUsd], ["C1 / WETH 1%", 10_000, "? / USDG 0.05%", 500, null], "a pool nobody measured yet is not called large, nor empty");
});

test("an old coin with a pool of today is as young as that pool: that is the age every rule asks for", () => {
  const old = NOW - 400 * 86_400, of = (coinMade: number | null, poolMade: number | null) => { lay([coin(1, { madeAt: coinMade, way: { ...coin(1).way!, madeAt: poolMade } })]); return finderPools(NOW, env)![0]!.createdAt; };
  assert.deepEqual([of(old, NOW - 1_200), of(null, NOW - 1_200), of(old, null), of(null, null)], [NOW - 1_200, NOW - 1_200, old, null]);
  const refused = (createdAt: number | null) => thriftRefusal({ bought: 0, networkUsdg: 1_000, purchaseUsdg: 2_500_000, coin: { poolFee: 3_000, ageSec: NOW - createdAt!, called: { symbol: "C1", name: "C1" } } }, THRIFT);
  assert.deepEqual([refused(of(old, NOW - 1_200)), refused(of(old, null))], ["too-young", null]);
});

test("who cannot be sold again, whose prices differ and whom no agent can buy is left out, each with its reason; Solana and a coin without a price are not spoken of", () => {
  lay([coin(1), coin(4, { chain: CHAINS.solana, address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" }), coin(5, { facts: { sell: "no", mint: "no", stop: "no", lock: "no" } }), coin(6, { agree: "no" }), coin(7, { price: null }), coin(8, { way: null }), coin(9, { way: undefined })]);
  const t = finderTape(NOW, env)!; assert.deepEqual([t.at, t.pools.map((p) => p.tokenAddress)], [NOW * 1000, [addr(1)]]);
  assert.deepEqual(t.left, [{ tokenAddress: addr(5), reason: "cannot-sell-again" }, { tokenAddress: addr(6), reason: "prices-differ" }, { tokenAddress: addr(8), reason: "no-way-in" }, { tokenAddress: addr(9), reason: "way-in-unknown" }]);
});

test("the screen is the one there always was: what it refused of the index it refuses of this list", async () => {
  lay([coin(1), coin(2, { way: { ...coin(2).way!, sizeUsd: DISCOVERY_SCREEN.minReserveUsd - 1 } }), coin(3, { usd24h: null }), coin(4, { buyers24h: null })]);
  const found = finderPools(NOW, env)!, res = await discoverTrending({ client: null as never, seen: new Set(), known: [], fetchPools: async (feed) => (feed === "trending_pools" ? found : []), scout: nullScout, limits: DISCOVERY_SCREEN, nowSec: NOW });
  assert.deepEqual([res.scanned, res.screened], [4, 1]);
});

test("the orchestrator writes nothing without the switch, says once why it cannot, and goes on", async () => {
  const said: string[] = []; let asked = 0; assert.equal(startCoinFile({ env: {}, home, db: async () => { asked++; throw new Error("no"); }, log: (l) => said.push(l) }), null); assert.equal(asked, 0);
  await new Promise<void>((ok) => { const stop = startCoinFile({ env, home, everyMs: 1, log: (l) => said.push(l), db: async () => { if (++asked === 4) { stop!(); ok(); } throw new Error("the database is away"); } }); });
  assert.deepEqual(said, ["coin list for the agents: not written: the database is away"]);
});

test("nobody can write to the file, and the next one takes its place all the same", async () => {
  // A finder that is there and has seen nothing yet.
  const db = { prepare: (sql: string) => ({ get: async () => ({ t: "coin_now" }), all: async () => (/finder_mark/.test(sql) ? [{ source: CHAINS.robinhood, at: NOW }] : []) }) } as unknown as Db, said: string[] = []; let n = 0;
  await new Promise<void>((ok) => { const stop = startCoinFile({ env, home, everyMs: 1, log: (l) => said.push(l), db: async () => { if (++n === 3) { stop!(); ok(); } return db; } }); });
  assert.deepEqual(said, ["coin list for the agents: written"]); assert.equal(statSync(path.join(home, COIN_FILE)).mode & 0o777, 0o444);
});

test("when the candles cannot be read the list is laid all the same, and no older candles lie beside it", async () => {
  const dir = path.join(home, "coin-reviews"); mkdirSync(dir, { recursive: true }); writeFileSync(path.join(dir, `${addr(1)}.json`), "of an hour ago"); rmSync(path.join(home, COIN_FILE), { force: true });
  const seen = { ...coin(1), way: undefined }, db = { prepare: (sql: string) => ({ get: async () => ({ t: "coin_now" }), all: async () => { if (/candle_1m/.test(sql)) throw new Error("too slow"); return /SELECT source, at FROM finder_mark/.test(sql) ? [{ source: CHAINS.robinhood, at: NOW }] : /DISTINCT ON \(c.id\)/.test(sql) ? [{ coinId: 1, ...coin(1).way }] : /WITH pick/.test(sql) ? [seen] : []; } }) } as unknown as Db, said: string[] = []; let n = 0;
  await new Promise<void>((ok) => { const stop = startCoinFile({ env, home, everyMs: 1, log: (l) => said.push(l), db: async () => { if (++n === 3) { stop!(); ok(); return new Promise<Db>(() => {}); } return db; } }); });
  assert.deepEqual(said, ["coin list for the agents: written, without candles and trades: too slow"]); assert.equal((JSON.parse(readFileSync(path.join(home, COIN_FILE), "utf8")) as CoinFile).coins[0]!.way!.pool, addr(1001)); assert.equal(existsSync(dir), false);
});

test("a coin's own file is written when something in it changed, goes when the coin does, and an agent reads candles and trades out of it", async () => {
  const dir = path.join(home, "coin-reviews"), tx = `0x${"a".repeat(64)}`, end = Math.floor(NOW / 300) * 300; let trades: object[] = [], asked = 0;
  const db = { prepare: (sql: string) => ({ all: async () => { asked++; return /candle_1m/.test(sql) ? [{ coin: 1, time: end - 900, open: 2, high: 3, low: 1, close: 2.5, usd: 50 }, { coin: 1, time: end - 600, open: null, high: null, low: null, close: null, usd: 7 }] : trades; } }) } as unknown as Db;
  const file = (coins: FiledCoin[], to = NOW): CoinFile => ({ v: 1, at: to, readTo: { [CHAINS.robinhood]: to }, coins }), trade = (i: number, buy: boolean, at: number, trader: string | null) => ({ coin: 1, block: 10 + i, i, at, buy, usd: 20, price: 2.5, trader, tx });
  mkdirSync(dir, { recursive: true }); writeFileSync(path.join(dir, `${addr(77)}.json`), "left by an earlier copy");
  const files = new ReviewFiles(home), one = path.join(dir, `${addr(1)}.json`); trades = [trade(2, false, NOW - 5, null), trade(1, true, NOW - 90, addr(0xe1))];
  await files.write(db, file([coin(1), coin(2, { usd1h: 0 }), coin(3, { way: null })])); assert.deepEqual([asked, readdirSync(dir)], [2, [`${addr(1)}.json`]], "two questions for all of them, and only coins that can be bought and trade");
  const was = statSync(one).ino; await files.write(db, file([coin(1)], NOW + 20)); assert.equal(statSync(one).ino, was, "nothing changed, nothing is written");
  trades = [trade(3, true, NOW + 21, addr(0xe2)), ...trades]; await files.write(db, file([coin(1)], NOW + 40)); assert.notEqual(statSync(one).ino, was); assert.equal(statSync(one).mode & 0o777, 0o444);
  const legs = reviewLegs(addr(1).toUpperCase().replace("0X", "0x"), (NOW + 60) * 1000, env)!, e = await readPoolEvidence(addr(1001), addr(1), 1_000, legs);
  assert.deepEqual([e.own, e.trades.observedAt, e.trades.data.map((t) => [t.side, t.wallet, t.tx === tx])], [true, (NOW + 60) * 1000, [["buy", addr(0xe2), true], ["sell", null, true], ["buy", addr(0xe1), true]]], "as new as the list, and a missing person is missing");
  assert.deepEqual(e.candles.data.map((b) => [b.time - end, b.open, b.close, b.volume]), [[-900, 2, 2.5, 50], [-600, 2.5, 2.5, 7], [-300, 2.5, 2.5, 0]], "five minutes without a price of its own keep the one that stood");
  const s = summarizeEvidence(e, (NOW + 60) * 1000); assert.deepEqual([s.tradeWindows!.h1!.trades, s.contiguous, s.completedFiveMinuteBars], [3, true, 3]);
  assert.deepEqual([reviewLegs(addr(2), NOW, env), reviewLegs(addr(1), null, env), reviewLegs("../../etc", NOW, env), reviewLegs(addr(1), NOW, {})], [null, null, null, null]);
  trades = []; await files.write(db, file([coin(1)], NOW + 3_700)); assert.equal(existsSync(one), false); assert.equal(readFileSync(path.join(home, COIN_FILE), "utf8").length > 0, true);
});
