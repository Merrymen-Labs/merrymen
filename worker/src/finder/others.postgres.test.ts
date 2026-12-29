/**
 * REAL POSTGRES, MADE-UP SERVICES: Solana's coins, the second opinion and the
 * four answers, as they really stand in the tables afterwards. Opt-in, like
 * finder.postgres.test.ts and with the same variable, MERRYMEN_TEST_PG_URL.
 *
 * A disposable LOCAL Postgres only, in a schema of its own, dropped after.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import test from "node:test";
import { base58Encode, CHAINS } from "../../../packages/core/src/ids";
import { makePgDb } from "../db";
import { Service } from "./ask";
import { LAUNCHER, TOPIC } from "./events";
import { MAKER_SCHEMA, makerOf } from "./maker";
import type { FinderCtx } from "./parts";
import { SafetyReader } from "./safety";
import { SecondSource } from "./second";
import { SolanaReader } from "./solana";
import * as S from "./store";

const url = process.env.MERRYMEN_TEST_PG_URL, USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const key = (n: number) => base58Encode(new Uint8Array(32).fill(n)), GOOD = key(1), YOUNG = key(2), DOLLAR = USDC, HOLLOW = key(3), ODD = key(5);

test("Postgres: Solana, the second opinion and the four answers", { skip: !url, timeout: 120_000 }, async (t) => {
  const target = new URL(url!);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(target.hostname), "disposable LOCAL PostgreSQL only");
  const pg = createRequire(import.meta.url)("pg"), admin = new pg.Client({ connectionString: target.toString() });
  await admin.connect();
  const schema = `mm_others_${randomBytes(8).toString("hex")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const scoped = new URL(target);
  scoped.searchParams.set("options", `-c search_path=${schema} -c statement_timeout=20000`);
  const db = await makePgDb(scoped.toString()), real = Math.floor(Date.now() / 1000);
  let now = real, price = 2, other = 2, down = false, sale = 9_800_000;
  const clock = () => now;
  let turn: Promise<unknown> = Promise.resolve();
  const write: FinderCtx["write"] = (fn) => { const mine = turn.then(() => db.tx(fn)); turn = mine.catch(() => {}); return mine; };
  const ctx = (over: Partial<FinderCtx> = {}): FinderCtx => ({ db, write, say: () => {}, line: null as never, ...over });
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  /** What was true `now` by the test's clock, which runs ahead of the real one. */
  const service = (say: (u: string, body: any) => Response) => { const s = new Service("Somebody", 0, {}, (async (u: unknown, init: { body?: string }) => say(String(u), init.body ? JSON.parse(init.body) : null)) as unknown as typeof fetch), get = s.get.bind(s); s.get = async (u) => ({ ...(await get(u)), at: now }); return s; };
  const stats = { buyVolume: 300, sellVolume: 200, numBuys: 10, numSells: 5, numNetBuyers: 4, priceChange: 5 };
  const coin = (id: string, over = {}) => ({ id, symbol: "ABC", name: "A coin", decimals: 6, totalSupply: 1e6, usdPrice: price, liquidity: 40_000, holderCount: 900, dev: key(9), launchpad: "pump.fun", graduatedPool: key(8), audit: { topHoldersPercentage: 20, devMints: 4, devMigrations: 1 }, firstPool: { createdAt: new Date((real - 7200) * 1000).toISOString() }, stats5m: stats, stats1h: stats, stats24h: stats, tags: [], ...over });
  const jupiter = () => service((u) => {
    if (down) return reply({}, 429);
    if (u.includes("/price/v3")) return reply({ [GOOD]: { usdPrice: price, liquidity: 40_000 } });
    if (u.includes("/quote")) return reply({ outAmount: u.includes(`inputMint=${USDC}`) ? "5000000" : String(sale) });
    return reply(u.includes("/recent") ? [] : [coin(GOOD), coin(YOUNG, { graduatedPool: null, liquidity: 900 }), coin(DOLLAR, { symbol: "USDC", usdPrice: 1 }), coin(HOLLOW, { liquidity: 1 }), coin(ODD, { liquidity: 1, icon: "https://x/\0", dev: "a\0", decimals: 6.5, holderCount: 0.5 })]);
  });
  /** The pools of one coin, as DexScreener lists them: one an hour old, one five days old, one that does not say. */
  const poolsOf = () => reply([now - 3600, now - 5 * 86_400, null].map((at) => ({ pairCreatedAt: at === null ? undefined : at * 1000 })));
  const dex = (chain = "solana") => service((u) => u.includes("token-pairs") ? poolsOf() : reply(u.split("/").at(-1)!.split(",").map((a, i) => ({ baseToken: { address: a }, quoteToken: { address: USDC, symbol: "USDC" }, pairAddress: chain === "solana" ? key(100 + i) : a, dexId: "raydium", priceUsd: String(other), priceNative: String(other), liquidity: { quote: a === HOLLOW ? 3 : 20_000 }, volume: { m5: 500, h1: 500, h24: 500 }, txns: { m5: { buys: 10, sells: 5 }, h1: { buys: 10, sells: 5 }, h24: { buys: 10, sells: 5 } }, priceChange: {} }))));
  const passes = async (r: { pass(c: FinderCtx): Promise<unknown> }, n: number, s = 1, c = ctx()) => { for (let i = 0; i < n; i++) { await r.pass(c); now += s; } };
  const good = async (address = GOOD) => (await S.coinSnapshot(db, { now }))?.coins.find((c) => c.address === address);
  try {
    await db.exec(S.COIN_SCHEMA);
    let reader = new SolanaReader(jupiter(), dex(), false, clock);

    await t.test("a coin of the lists stands in the market with both prices; a launch curve and a hollow pool do not", async () => {
      await passes(reader, 12);
      const snap = (await S.coinSnapshot(db, { now }))!, c = (await good())!;
      assert.deepEqual(snap.coins.filter((x) => x.class === "meme").map((x) => x.address), [GOOD]);
      assert.deepEqual([c.price, c.secondPrice, c.sizeUsd, c.valueUsd, c.usd5m, c.holders, c.topTen, c.launchpad], [2, 2, 40_000, 2e6, 500, 900, 0.2, "pump.fun"]);
      assert.equal(c.change24h, null, "it is two hours old");
      assert.equal(c.agree, "yes");
      assert.equal((await db.prepare(`SELECT count(*) AS n FROM coin WHERE address = ?`).get(YOUNG) as { n: number }).n, 0);
      assert.equal((await db.prepare(`SELECT class FROM coin WHERE address = ?`).get(DOLLAR) as { class: string }).class, "dollar");
      const m = (await makerOf(db, c.coinId))!;
      assert.deepEqual([m.others, m.grown, m.since], [3, 1, null]);
      assert.deepEqual(await db.prepare(`SELECT picture, creator, decimals FROM coin WHERE address = ?`).get(ODD), { picture: null, creator: null, decimals: null }, "an odd coin is stored without what is odd, and spoils nobody else");
    });

    await t.test("prices make minutes, and the hour is counted from them once", async () => {
      now = (Math.floor(now / 3600) + 1) * 3600 + 5;
      const from = now - 5;
      for (const p of [3, 5, 4]) { price = other = p; await passes(reader, 1, 15); }
      now = from + 65; price = other = 6;
      await passes(reader, 1, 15);
      const c = (await good())!, minutes = (await db.prepare(`SELECT minute, open, high, low, close, usd, buyers FROM candle_1m WHERE coin_id = ? AND minute >= ? ORDER BY minute`).all(c.coinId, from)) as Record<string, number>[], hour = (await db.prepare(`SELECT open, high, low, close, usd FROM candle_1h WHERE coin_id = ? AND hour = ?`).get(c.coinId, from)) as Record<string, number>;
      assert.equal(minutes.length, 2);
      assert.deepEqual([minutes[0]!.high, minutes[0]!.close, minutes[0]!.usd, minutes[0]!.buyers], [5, 4, 100, null], "a fifth of five minutes' dollars, not one more for each price");
      assert.deepEqual([hour.high, hour.close, hour.usd], [6, 6, 200]);
    });

    await t.test("a crash leaves nothing half done, and the same reader and a new one both go on", async () => {
      price = other = 7; now += 60;
      const before = (await good())!.price;
      await assert.rejects(reader.pass(ctx({ write: (fn) => db.tx(async (own) => { await fn(own); throw new Error("the power went out"); }) })), /power/);
      assert.equal((await good())!.price, before);
      now += 15; await passes(reader, 3, 15);
      assert.equal((await good())!.price, 7);
      price = other = 8; now += 60;
      reader = new SolanaReader(jupiter(), dex(), false, clock);
      await passes(reader, 3, 15);
      assert.equal((await good())!.price, 8);
      assert.equal(((await db.prepare(`SELECT count(*) AS n FROM coin WHERE address = ?`).get(GOOD)) as { n: number }).n, 1);
    });

    await t.test("Jupiter falls silent: DexScreener leads; both apart: being checked", async () => {
      down = true; other = 9; now += 90;
      await passes(reader, 1, 0);
      assert.equal((await good())!.price, 9);
      down = false; price = 12; now += 60;
      reader = new SolanaReader(jupiter(), dex(), false, clock);
      await passes(reader, 3, 15);
      const c = (await good())!;
      assert.deepEqual([c.price, c.secondPrice], [12, 9]);
      assert.equal(c.agree, "no");
      price = other = 12;
    });

    const RH = CHAINS.robinhood, A = `0x${"a".repeat(40)}`, B = `0x${"b".repeat(40)}`, MAKER = `0x${"e".repeat(40)}`;
    let ids: Map<string, number>;
    await t.test("Robinhood Chain's busy coins get their second price", async () => {
      ids = await db.tx((tx) => S.saveCoins(tx, [A, B].map((address) => ({ chain: RH, address, symbol: "RH", name: "RH", decimals: 18, supply: 1e9, picture: null, creator: null, launchpad: "pons", class: "meme" as const, firstSeen: now }))));
      await db.tx((tx) => S.saveNow(tx, [A, B].map((a) => ({ coinId: ids.get(a)!, chain: RH, shown: true, price: a === A ? 12 : 13, priceAt: now, usd1h: 10, sizeUsd: 5000 }))));
      const second = new SecondSource(dex(RH), clock);
      await second.pass(ctx());
      assert.deepEqual([(await good(A))!.agree, (await good(B))!.agree], ["yes", "no"]);
    });

    await t.test("a coin that is older than our reading gets its age from its oldest pool, and an age we know stays", async () => {
      await db.prepare(`UPDATE coin_now SET made_at = ? WHERE coin_id = ?`).run(now - 60, ids.get(B)!);
      await db.prepare(`UPDATE coin_now SET made_at = NULL WHERE coin_id = ?`).run(ids.get(A)!);
      const second = new SecondSource(dex(RH), clock);
      for (let i = 0; i < 3; i++) await second.pass(ctx());
      assert.deepEqual([(await good(A))!.madeAt, (await good(B))!.madeAt], [now - 5 * 86_400, now - 60]);
      await db.tx((tx) => S.refreshNow(tx, [ids.get(A)!], now, now - 9));
      assert.equal((await db.prepare(`SELECT made_at AS at FROM coin_now WHERE coin_id = ?`).get(ids.get(A)!) as { at: number }).at, now - 5 * 86_400, "counting the coin anew does not lose it");
      await db.tx((tx) => S.saveNow(tx, [A, B].map((a) => ({ coinId: ids.get(a)!, chain: RH, shown: true, price: a === A ? 12 : 13, priceAt: now, usd1h: 10, sizeUsd: 5000 }))));
    });

    await t.test("each question about each coin gets its answer; a silent one stays not known", async () => {
      await db.exec(MAKER_SCHEMA);
      await db.tx((tx) => S.saveMark(tx, RH, { block: 20_000_000, hash: "0x1", at: now, since: now - 9, ethUsd: 2000 }));
      const w = (n: number | string) => BigInt(n).toString(16).padStart(64, "0"), asked: unknown[] = [];
      const line = { now: async (calls: unknown[]) => calls.map(() => null), ride: async (calls: unknown[]) => calls.map(() => null),
        far: async (calls: [string, any][]) => calls.map(([, [q]]) => { asked.push(q); return [A, B].map((x) => ({ topics: [TOPIC.launch, `0x${w(x)}`, "0x", `0x${w(MAKER)}`] })).filter((l) => q.topics.every((t: string | null, i: number) => t === null || t === l.topics[i])); }) } as never;
      // A pool the money has left: it was the largest once, and nobody measures it any more.
      const today = (await db.prepare(`SELECT p.address FROM pool p JOIN coin c ON c.id = p.coin_id WHERE c.address = ?`).get(GOOD) as { address: string }).address, left = key(6), pools: string[] = [];
      await db.prepare(`INSERT INTO pool (chain, address, coin_id, venue, quote, coin_first, size_usd, size_at) SELECT chain, ?, id, 'raydium', ?, true, 200000, ? FROM coin WHERE address = ?`).run(left, USDC, now - 40_000, GOOD);
      const rpc = service((_u, q) => (q.params[1].encoding === "base64" && pools.push(...q.params[0]), reply({ result: { value: q.params[0].map((a: string) => (a === GOOD ? { owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", data: { parsed: { type: "mint", info: { mintAuthority: null, freezeAuthority: key(4), supply: "1" } } } } : null)) } })));
      const gecko = service(() => reply({ data: { attributes: { holders: { count: 321, distribution_percentage: { top_10: "35.5" } } } } })), safety = new SafetyReader({ jupiter: jupiter(), rpc, rpcUrl: "http://sol", gecko }, clock);
      await safety.pass(ctx({ line }));
      await safety.pass(ctx({ line }));
      const c = (await good())!, a = (await good(A))!, facts = await S.factsOf(db, c.coinId);
      assert.deepEqual(c.facts, { sell: "yes", mint: "no", stop: "yes", lock: "unknown" });
      assert.deepEqual([facts.find((f) => f.fact === "sell")!.value, facts.find((f) => f.fact === "stop")!.checkedAt], ["98% would come back", now]);
      assert.ok(pools.includes(today) && !pools.includes(left), "the lock is read from the pool where the money is now");
      assert.deepEqual(a.facts.sell, "unknown");
      assert.deepEqual([a.holders, a.topTen], [321, 0.355]);
      const m = (await makerOf(db, a.coinId))!;
      assert.deepEqual([m.others, m.grown, m.source], [1, null, "the launchpad's events"]);
      assert.equal((asked[0] as { address: string }).address, LAUNCHER);
      assert.equal(await makerOf(db, (await good(B))!.coinId), null, "nobody counted is not none");
      assert.equal((await good(B))!.creator, MAKER);

      // Later nobody answers any more: what was fine is not known, never still fine.
      sale = 0; down = true; now += 5_500;
      const mute = new SafetyReader({ jupiter: jupiter(), rpc: service(() => reply({}, 500)), rpcUrl: "http://sol", gecko }, clock);
      await mute.pass(ctx({ line }));
      const old = await S.factsOf(db, c.coinId);
      assert.deepEqual([...new Set(old.map((f) => f.answer))], ["unknown"]);
      assert.equal(old.find((f) => f.fact === "sell")!.source, "not read again in time");
    });
  } finally {
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
});
