/**
 * THE FINDER'S TABLES AS THE WEB SERVER AND THE AGENTS READ THEM, over a real Postgres with rows written by hand. Opt-in, a
 * disposable LOCAL one only, in a schema of its own that is dropped after:
 *
 *   MERRYMEN_TEST_PG_URL=postgres://merrymen@localhost:55432/merrymen_pgtest npx tsx --test web/src/app/api/coins/coins.postgres.test.ts
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { CASH, CHAINS } from "@merrymen/core";
import { COIN_FILE, finderPools, readCoinsForAgents, startCoinFile } from "../../../../../worker/src/coin-file";
import { makePgDb, type Db } from "../../../../../worker/src/db";
import * as S from "../../../../../worker/src/finder/store";
import { openTestInstall, type TestInstall } from "@/lib/route-testing";
import type { SeenOne } from "@/lib/coins";
import type { SeenMarket } from "@/world/logic/coins";

const url = process.env.MERRYMEN_TEST_PG_URL, skip = url ? false : "no database here", NOW = Math.floor(Date.now() / 1000), RH = CHAINS.robinhood, SOL = CHAINS.solana;
const schema = `mm_coins_${randomBytes(8).toString("hex")}`, scoped = () => { const u = new URL(url!); u.searchParams.set("options", `-c search_path=${schema} -c statement_timeout=20000`); return u.toString(); };
const FROG = `0x${"a1".repeat(20)}`, POOL = `0x${"b2".repeat(20)}`, BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", QUIET = `0x${"c3".repeat(20)}`;
let it: TestInstall, root: Db, db: Db, list: (req: Request) => Promise<Response>, one: (id: string) => Promise<Response>;

before(async () => {
  if (!url) return;
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(url).hostname), "a local database only");
  it = await openTestInstall(["MERRYMEN_FINDER", "MERRYMEN_FLEET_HOME"]); it.hosted(true); process.env.DATABASE_URL = scoped();
  root = await makePgDb(url); await root.exec(`create schema ${schema}`); db = await makePgDb(scoped());
  ({ GET: list } = await import("./route")); const { GET } = await import("./[id]/route"); one = (id) => GET(it.request(`/api/coins/${id}`, null), { params: Promise.resolve({ id }) });
});
after(async () => { if (!url) return; await root.exec(`drop schema ${schema} cascade`); it.close(); });
const read = async <T>(res: Response) => ({ status: res.status, cache: res.headers.get("cache-control"), body: (await res.json()) as T & { code?: string } });
const all = async () => read<SeenMarket>(await list(it.request("/api/coins", null)));
/** What was read is kept for two seconds. */
const later = async () => { const { sharedCoin, sharedCoins } = await import("@/lib/coins"); sharedCoins.forget(); sharedCoin.forget(); };

test("without the switch there is nothing here; with it and without tables it says that it could not be read, never that there is no coin", { skip }, async () => {
  assert.deepEqual([(await all()).status, (await all()).body.code], [404, "finder-off"]); assert.equal((await read(await one(FROG))).body.code, "finder-off");
  process.env.MERRYMEN_FINDER = "1"; const got = await all(); assert.deepEqual([got.status, got.body.code, got.cache], [503, "coins-unread", "no-store"]); assert.equal((await one(FROG)).status, 503); assert.equal((await one("markets")).status, 400);
});

test("both chains come out as they were written, and the agents' file says the same with the coin's way in beside it", { skip }, async () => {
  await db.exec(S.COIN_SCHEMA);
  await db.tx(async (tx) => {
    const ids = await S.saveCoins(tx, [{ chain: RH, address: FROG, symbol: "FROG", name: "Frog", decimals: 18, supply: 1e9, firstSeen: NOW }, { chain: SOL, address: BONK, symbol: "BARK", firstSeen: NOW }, { chain: RH, address: QUIET, symbol: "HUSH", firstSeen: NOW }]), frog = ids.get(FROG)!, bonk = ids.get(BONK)!;
    await S.savePools(tx, [{ chain: RH, address: POOL, coinId: frog, venue: "uniswap-v3", fee: 0.003, hook: null, quote: CASH.USDG.toLowerCase(), coinFirst: true, spacing: 60, goal: null, madeAt: NOW - 100 }]);
    await S.saveNow(tx, [{ coinId: frog, chain: RH, shown: true, price: 0.0123456789, priceAt: NOW - 2, change1h: 0.25, usd1h: 12_000, usd24h: 700_000, buyers1h: 88, buys24h: 9_000, sells24h: 8_000, buyers24h: 4_000, sizeUsd: 300_000, valueUsd: 4e6, madeAt: NOW - 100 }, { coinId: bonk, chain: SOL, shown: true, price: 0.00002, priceAt: NOW - 9, usd1h: 4e6, buyers1h: 9_000, sizeUsd: 8e6, holders: 77, topTen: 0.2 }, { coinId: ids.get(QUIET)!, chain: RH, shown: false, price: 1, priceAt: NOW - 500 }]);
    await tx.prepare("UPDATE coin_now SET pool_id = (SELECT id FROM pool WHERE coin_id = ?) WHERE coin_id = ?").run(frog, frog); await tx.prepare("UPDATE pool SET size_usd = 120000, size_at = ? WHERE coin_id = ?").run(NOW, frog);
    await S.saveSecondPrices(tx, [{ coinId: frog, price: 0.0123, at: NOW - 10 }, { coinId: bonk, price: 0.00003, at: NOW - 10 }]); await S.saveFacts(tx, [{ coinId: bonk, fact: "sell", answer: "yes", value: null, source: "t", block: null, checkedAt: NOW - 30 }]);
    await S.saveMark(tx, RH, { block: 5, hash: null, at: NOW, since: NOW - 9e5, ethUsd: 2_000 }); await S.saveMark(tx, SOL, { block: null, hash: null, at: NOW - 3, since: null, ethUsd: null });
    await S.makeDay(tx, "candle_1m", NOW); await tx.prepare("INSERT INTO candle_1m (coin_id, minute, open, high, low, close, usd, buys, sells, buyers) VALUES (?, ?, 1, 3, 1, 2, 5, 1, 0, 1), (?, ?, NULL, NULL, NULL, NULL, 5, 1, 0, 1)").run(frog, NOW - (NOW % 60), frog, NOW - (NOW % 60) - 60);
  });
  await later(); const got = await all(); assert.deepEqual([got.status, got.cache], [200, "public, max-age=2, s-maxage=2"]);
  assert.deepEqual(got.body.coins.map((c) => [c.chain, c.address, c.price, c.buyers1h, c.agree, c.facts.sell]), [["robinhood", FROG, 0.0123457, 88, "yes", "unknown"], ["solana", BONK, 0.00002, 9_000, "no", "yes"]]); assert.deepEqual(got.body.readTo, { robinhood: NOW, solana: NOW - 3 }); assert.equal(got.body.coins[1]!.usd24h, null);
  const home = mkdtempSync(path.join(tmpdir(), "coins-pg-")), env = { MERRYMEN_FINDER: "1", MERRYMEN_FLEET_HOME: home };
  try {
    const said: string[] = []; await new Promise<void>((ok) => { const stop = startCoinFile({ env, home, db: async () => db, everyMs: 5, log: (l) => { said.push(l); stop!(); ok(); } }); }); assert.deepEqual(said, ["coin list for the agents: written"]);
    assert.equal((JSON.parse(readFileSync(path.join(home, COIN_FILE), "utf8")) as { coins: unknown[] }).coins.length, 2); const pools = finderPools(Math.floor(Date.now() / 1000), env)!; assert.deepEqual(pools.map((p) => [p.tokenAddress, p.poolAddress, p.name, p.reserveUsd, p.volume24hUsd, p.buys24h, p.sells24h, p.buyers24h]), [[FROG, POOL, "FROG / USDG 0.3%", 120_000, 700_000, 9_000, 8_000, 4_000]]);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test("one coin comes by its address on either chain, a quiet one too; a minute without a trade is a hole; capitals count on Solana and not on Robinhood Chain", { skip }, async () => {
  const of = async (id: string) => read<SeenOne>(await one(id)), frog = await of(FROG.toUpperCase().replace("0X", "0x")); assert.equal(frog.status, 200); assert.deepEqual(frog.body.m1.map((c) => [c.high, c.close]), [[3, 2]]); assert.deepEqual(frog.body.h1, []);
  const bonk = await of(BONK); assert.deepEqual([bonk.body.coin!.symbol, bonk.body.coin!.holders, bonk.body.facts[0]!.fact, bonk.body.facts[0]!.checkedAt], ["BARK", 77, "sell", NOW - 30]); assert.equal((await of(QUIET)).body.coin!.symbol, "HUSH");
  // From when on its price is known: on Robinhood Chain as long as every trade was read, on Solana from the first one that was asked for.
  assert.deepEqual([frog.body.since, frog.body.allTo], [NOW - 9e5, NOW]); assert.deepEqual([bonk.body.since, bonk.body.allTo], [null, null]); const hour = NOW - (NOW % 3_600), minute = NOW - (NOW % 60), id = ((await db.prepare("SELECT id FROM coin WHERE address = ?").get(BONK)) as { id: number }).id;
  await db.prepare("INSERT INTO candle_1m (coin_id, minute, open, high, low, close, usd, buys, sells, buyers) VALUES (?, ?, 1, 1, 1, 1, 0, 0, 0, 0)").run(id, minute); await later(); assert.equal((await of(BONK)).body.since, minute);
  await db.prepare("INSERT INTO candle_1h (coin_id, hour, open, high, low, close, usd, buys, sells, buyers) VALUES (?, ?, 1, 1, 1, 1, 0, 0, 0, 0)").run(id, hour - 6 * 3_600); await later(); assert.equal((await of(BONK)).body.since, hour - 6 * 3_600);
  assert.deepEqual([(await of(`0x${"9".repeat(40)}`)).body.code], ["coin-unseen"]); assert.notEqual((await of(BONK.replace("D", "d"))).status, 200);
});

test("a hundred pages are one question, and while the database is away the last list stands and says how old it is", { skip }, async (t) => {
  await later(); let asked = 0; const proto = Object.getPrototypeOf(db), own = Object.prototype.hasOwnProperty.call(db, "prepare") ? db : proto, real = own.prepare; t.after(() => { own.prepare = real; });
  own.prepare = function (this: Db, sql: string) { if (/WITH pick/.test(sql)) asked++; return real.call(this, sql); };
  const crowd = await Promise.all(Array.from({ length: 100 }, () => all())); assert.equal(asked, 1); assert.ok(crowd.every((c) => c.body.coins.length === 2));
  own.prepare = () => { throw new Error("away"); }; await new Promise((ok) => setTimeout(ok, 3_100)); const held = await all() as { body: SeenMarket & { readAgoS?: number }; cache: string | null }; assert.equal(held.body.coins.length, 2); assert.ok(held.body.readAgoS! >= 3); assert.equal(held.cache, "no-store");
});

test("two thousand busier coins on one chain push none of the other out, neither from the Market nor from the agents' file; and the newest are read though they are quiet", { skip }, async () => {
  await db.prepare("INSERT INTO coin (chain, address, symbol, first_seen) SELECT ?, 'loud' || i, 'L' || i, 1 FROM generate_series(1, 2100) i").run(SOL);
  await db.prepare("INSERT INTO coin_now (coin_id, chain, shown, price, price_at, usd_1h, buyers_1h, size_usd, made_at) SELECT id, chain, true, 1, ?, 1e6 + id, 9, 1e6, 1 FROM coin WHERE address LIKE 'loud%'").run(NOW);
  await db.prepare("UPDATE coin_now SET usd_1h = 1, made_at = ? WHERE coin_id = (SELECT id FROM coin WHERE address = 'loud7')").run(NOW - 5);
  await later(); const { coins } = (await all()).body, of = (chain: string) => coins.filter((c) => c.chain === chain).map((c) => c.address);
  assert.deepEqual(of("robinhood"), [FROG]); assert.ok(of("solana").includes("loud7"), "the newest"); const file = (await readCoinsForAgents(db))!; assert.equal(file.coins.filter((c) => c.chain === RH).length, 1); assert.equal(file.coins.filter((c) => c.chain === SOL).length, 300);
});

test("what agents can buy a coin through: a pool with its money, nothing at all, or not known, and never anything about Solana", { skip }, async () => {
  const { waysInOf } = await import("@/lib/coins"), USDG = CASH.USDG.toLowerCase(), WETH = CASH.WETH.toLowerCase(), ETHER = `0x${"0".repeat(40)}`, at = (n: number) => `0x${n.toString(16).padStart(40, "e")}`; let n = 100;
  const add = async (address: string, pools: { venue: string; quote: string; fee?: number; size?: number; ago?: number; goal?: number }[], asked = true) => {
    const id = (await S.saveCoins(db, [{ chain: RH, address, firstSeen: NOW }])).get(address)!; await S.saveNow(db, [{ coinId: id, chain: RH, shown: true, price: 1, priceAt: NOW, sizeUsd: 1e6 }]);
    for (const p of pools) { const address = at(n++); await S.savePools(db, [{ chain: RH, address, coinId: id, venue: p.venue, fee: p.fee ?? 0.003, hook: null, quote: p.quote, coinFirst: true, spacing: 60, goal: p.goal ?? null, madeAt: NOW }]); if (p.size !== undefined) await db.prepare("UPDATE pool SET size_usd = ?, size_at = ? WHERE address = ?").run(p.size, NOW - (p.ago ?? 0), address); }
    if (asked) await S.saveWaysAsked(db, [id], NOW); return address;
  };
  const cases = [
    [await add(at(1), [{ venue: "uniswap-v4", quote: ETHER, size: 9e5 }, { venue: "uniswap-v2", quote: WETH, size: 9e5 }]), null],
    [await add(at(2), [{ venue: "uniswap-v4", quote: ETHER }], false), undefined], // nobody asked
    [await add(at(3), [{ venue: "uniswap-v4", quote: USDG, size: 40 }, { venue: "uniswap-v4", quote: ETHER, size: 9e5 }]), { sizeUsd: 40 }], // an agent may go through v4 for dollars
    [await add(at(4), [{ venue: "pons", quote: USDG, goal: 1 }]), undefined], // still on its curve
    [await add(at(5), [{ venue: "pons", quote: ETHER, goal: 1 }, { venue: "uniswap-v4", quote: ETHER }]), null], // it left it
    [await add(at(6), [{ venue: "uniswap-v3", quote: WETH, size: 6 }, { venue: "uniswap-v4", quote: ETHER, size: 9e5 }]), { sizeUsd: 6 }],
    [await add(at(7), [{ venue: "uniswap-v3", quote: WETH, size: 6 }, { venue: "uniswap-v4", quote: USDG, size: 700 }]), { sizeUsd: 700 }],
    [await add(at(8), [{ venue: "uniswap-v3", quote: WETH, size: 6 }, { venue: "uniswap-v4", quote: USDG }]), { sizeUsd: null }], // one of the two is not measured
    [await add(at(9), [{ venue: "uniswap-v3", quote: USDG }]), { sizeUsd: null }],
    [await add(at(11), [{ venue: "uniswap-v4", quote: USDG, size: 700, ago: 3_600 }]), { sizeUsd: null }], // what lay in it an hour ago nobody knows any more
    [at(10), undefined], // never seen
  ] as const, got = await waysInOf(cases.map(([a]) => a));
  for (const [i, [address, way]] of cases.entries()) assert.deepEqual([i + 1, got.has(address) ? got.get(address) : undefined], [i + 1, way]);
  const page = async (id: string) => { await later(); return (await read<SeenOne>(await one(id))).body; };
  assert.equal((await page(at(1))).way, null); assert.ok(!("way" in (await page(at(2))))); assert.deepEqual((await page(at(6))).way, { sizeUsd: 6 }); assert.ok(!("way" in (await page(BONK))));
  delete process.env.MERRYMEN_FINDER; try { assert.equal((await waysInOf([at(1)])).size, 0); } finally { process.env.MERRYMEN_FINDER = "1"; }
});

test("which of the counted coins one on Solana is like comes from the exchange of its pool and its age, and the list says it only of a coin that stands in it", { skip }, async () => {
  const NEW = "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr", OLD = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", busy = { chain: SOL, shown: true, price: 1, priceAt: NOW, usd1h: 5e6, buys1h: 400, sells1h: 200, buyers1h: 300, sizeUsd: 1e6 };
  const ids = await S.saveCoins(db, [NEW, OLD].map((address) => ({ chain: SOL, address, symbol: "X", firstSeen: NOW }))), young = ids.get(NEW)!, old = ids.get(OLD)!, pool = (address: string, coinId: number, venue: string) => S.savePools(db, [{ chain: SOL, address, coinId, venue, fee: null, hook: null, quote: "SOL", coinFirst: true, spacing: null, goal: null, madeAt: NOW }]);
  const of = async (id: string) => { await later(); return (await read<SeenOne>(await one(id))).body.counted; }, inList = async () => { await later(); return (await all()).body.counted; };
  await S.saveNow(db, [{ ...busy, coinId: old, madeAt: NOW - 3 * 86_400 }]); assert.equal(await inList(), false); assert.equal(await of(OLD), null, "no pool is known"); await pool("poolold", old, "pumpswap"); assert.equal(await of(OLD), null, "too old to be like the new ones");
  await S.saveNow(db, [{ ...busy, coinId: young, madeAt: NOW - 40 * 60 }]); assert.equal(await inList(), false); await pool("poolnew", young, "raydium"); assert.equal(await inList(), false); assert.equal(await of(NEW), null);
  await pool("poolnew2", young, "pumpswap"); await db.prepare("UPDATE pool SET size_at = ? WHERE address = 'poolnew2'").run(NOW); assert.equal(await inList(), true); assert.equal(await of(NEW), "hand"); assert.equal(await of(FROG), undefined, "nothing is said about Robinhood Chain");
});
