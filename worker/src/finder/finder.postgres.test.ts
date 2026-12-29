/**
 * REAL POSTGRES, A MADE-UP CHAIN: nothing twice, nothing left out, whatever
 * dies when. Opt-in, like fleet-heartbeat.postgres.test.ts:
 *
 *   MERRYMEN_TEST_PG_URL=postgres://merrymen@localhost:55432/merrymen_pgtest \
 *     npx tsx --test worker/src/finder/finder.postgres.test.ts
 *
 * A disposable LOCAL Postgres only, in a schema of its own, dropped after.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import test from "node:test";
import { decodeFunctionData, encodeFunctionResult, parseAbi, toFunctionSelector, type Hex } from "viem";
import { UNISWAP } from "../../../packages/core/src/protocols";
import { CASH, STOCK_BEACON } from "../../../packages/core/src/tokens";
import { makePgDb, type Db } from "../db";
import { LAUNCHER, MOVED, TOPIC, type Log } from "./events";
import { runFinder } from "./main";
import type { FinderCtx, FinderPart } from "./parts";
import { AGAIN, RobinhoodReader } from "./robinhood";
import { Line, TooWide, type Call } from "./rpc";
import * as S from "./store";

const url = process.env.MERRYMEN_TEST_PG_URL;
const RH = "eip155:4663" as const, NOW = 1_790_000_000;
const addr = (n: number) => `0x${n.toString(16).padStart(40, "0")}`, hash = (s: string) => `0x${Buffer.from(s).toString("hex").padEnd(64, "0").slice(0, 64)}`;
const word = (n: number | bigint | string) => { const v = BigInt(n); return (v < 0n ? v + (1n << 256n) : v).toString(16).padStart(64, "0"); };
const data = (...w: (number | bigint | string)[]) => `0x${w.map(word).join("")}`;
const USDG = CASH.USDG.toLowerCase(), WETH = CASH.WETH.toLowerCase(), V3 = UNISWAP.v3Factory.toLowerCase();
// The coin stands before the dollar, so its address is the smaller one.
const COIN = addr(0xc1), NEW = addr(0xc2), YARD = addr(0xa1), POOL = addr(0xa2), LIAR = addr(0xa3), CURVE = addr(0xa4), ANN = addr(0xe1), BEN = addr(0xe2), ROUTER = addr(0xef), NOBODY = addr(0);
const BURNER = addr(0xb1), BADCOIN = addr(0xb2), BADCURVE = addr(0xb3), POOL2 = addr(0xd1), COIN2 = addr(0xc3), POOL3 = addr(0xd3), COIN3 = addr(0xc4);
const STOCK = addr(0xc5), STOCKPOOL = addr(0xd4), CLAIMS = addr(0xc6), CLAIMPOOL = addr(0xd5), ASH = addr(0xc7), ASHPOOL = addr(0xd6);
const LONE = addr(0xc8), BARE = addr(0xc9), LONEPAIR = addr(0xd7), BAREPAIR = addr(0xd8), LONEWAY = addr(0xd9);
const X96 = 2 ** 96, AGG = parseAbi(["struct Ask { address target; bool allowFailure; bytes callData; }", "struct Answer { bool success; bytes returnData; }", "function aggregate3(Ask[] asks) payable returns (Answer[] answers)"]);

class Chain {
  head = 1000; logs: Log[] = []; moves: Log[] = []; fork = 0; shut = false;
  /** Contracts that burn all the gas, contracts an address does not know yet, and how many events it gives at once. */
  burn = new Set<string>(); unmade = new Set<string>(); most = 10_000;
  /** What a coin calls itself, and how much of it nobody can move again. */
  called = new Map([[STOCK, "GameStop • Robinhood Token"], [CLAIMS, "Anthropic Class A • Robinhood Token"]]); burned = new Map([[ASH, 10n ** 27n / 4n]]);
  /** Pools of the exchange nobody trades in, by the two sides and the fee; and every such question. */
  ways = new Map([[word(LONE) + word(USDG) + word(10000), LONEWAY]]); asked: string[] = [];
  private coinOf = new Map([[POOL, COIN], [LIAR, COIN], [POOL2, COIN2], [POOL3, COIN3], [STOCKPOOL, STOCK], [CLAIMPOOL, CLAIMS], [ASHPOOL, ASH]]);
  clock = () => this.time(this.head);
  time = (n: number) => NOW + Math.floor((n - 1000) / 7.5);
  private block = (n: number) => (n > this.head ? null : { number: `0x${n.toString(16)}`, hash: hash(`${n}/${n > 900 ? this.fork : 0}`), timestamp: `0x${this.time(n).toString(16)}` });
  add(block: number, i: number, address: string, topics: string[], d: string, who = ANN): Log {
    const l: Log = { address, topics, data: d, blockNumber: `0x${block.toString(16)}`, logIndex: `0x${i.toString(16)}`, transactionHash: hash(`tx${block}.${i}`), blockTimestamp: "0x0" };
    this.logs.push(l);
    // The coins go from the pool to whoever buys and from whoever sells to the pool, over a router that keeps nothing.
    const coin = address === CURVE ? NEW : this.coinOf.get(address), buys = address === CURVE ? topics[0] === TOPIC.buy : BigInt.asIntN(256, BigInt(d.slice(0, 66))) < 0n;
    if (coin) for (const [a, b] of buys ? [[address, ROUTER], [ROUTER, who]] : [[who, ROUTER], [ROUTER, address]]) this.move(l, coin, a!, b!);
    return l;
  }
  move(l: Log, coin: string, a: string, b: string, much = 7n): void { this.moves.push({ ...l, address: coin, topics: [MOVED, `0x${word(a)}`, `0x${word(b)}`], data: data(much), logIndex: `0x${(Number(l.logIndex) * 100 + this.moves.length).toString(16)}` });
  }
  /** `usd` dollars for the coin at `price` dollars each. */
  trade(block: number, i: number, buy: boolean, usd: number, price: number, who = ANN, pool = POOL): Log {
    const s = buy ? 1 : -1;
    return this.add(block, i, pool, [TOPIC.v3, `0x${word(ANN)}`, `0x${word(ANN)}`], data(BigInt(Math.round((usd / price) * 1e6)) * 10n ** 12n * BigInt(-s), BigInt(Math.round(usd * 1e6) * s), BigInt(Math.round(Math.sqrt(price * 1e-12) * X96)), 10n ** 18n, 0), who);
  }
  private say(to: string, d: string): string | null {
    const f = d.slice(0, 10), is = (sig: string) => f === toFunctionSelector(`function ${sig}`);
    if (to === V3 && is("getPool(address,address,uint24)") && [LONE, BARE].some((c) => d.includes(c.slice(2)))) { this.asked.push(d.slice(34, 74)); return data(this.ways.get(d.slice(10)) ?? 0); }
    if ([LONEPAIR, BAREPAIR].includes(to)) return is("getReserves()") ? data(25_000n * 10n ** 18n, 25_000_000_000) : null;
    if (to === V3 && is("getPool(address,address,uint24)")) return data(d.includes(WETH.slice(2)) ? (d.endsWith(word(500)) ? YARD : 0) : [...this.coinOf].find(([, c]) => d.includes(c.slice(2)))?.[0] ?? 0);
    if (this.unmade.has(to)) return null;
    if (to === YARD && is("slot0()")) return data(BigInt(Math.round((WETH < USDG ? Math.sqrt(2000 * 1e-12) : 1 / Math.sqrt(2000 * 1e-12)) * X96)), 0);
    const coin = this.coinOf.get(to);
    if (coin && is("token0()")) return data(coin);
    if (coin && is("token1()")) return data(USDG);
    if (coin && is("factory()")) return data(V3);
    if (coin && is("fee()")) return data(3000);
    if (coin && is("tickSpacing()")) return data(60);
    if ((to === POOL || to === LONEWAY) && is("slot0()")) return data(BigInt(Math.round(Math.sqrt(2 * 1e-12) * X96)), 0);
    if ((to === POOL || to === LONEWAY) && is("liquidity()")) return data(10n ** 18n);
    if (to === USDG && is("balanceOf(address)")) return data(d.includes(POOL.slice(2)) ? 50_000_000_000 : 9_000_000_000);
    if (is("balanceOf(address)") && d.endsWith("dead")) return data(this.burned.get(to) ?? 0);
    if (is("name()") && this.called.has(to)) { const b = Buffer.from(this.called.get(to)!); return data(32, b.length) + b.toString("hex").padEnd(Math.ceil(b.length / 32) * 64, "0"); }
    if ([COIN, NEW, COIN2, COIN3, STOCK, CLAIMS, ASH].includes(to)) return is("decimals()") ? data(18) : is("totalSupply()") ? data(10n ** 27n) : is("symbol()") ? data(32, 3) + Buffer.from("ABC").toString("hex").padEnd(64, "0") : null;
    return null;
  }
  answer = ([method, p]: Call): unknown => {
    if (method === "eth_getBlockByNumber") return this.block(p[0] === "latest" ? this.head : Number(p[0]));
    if (method === "eth_getStorageAt") return data(p[0] === STOCK ? STOCK_BEACON : 0);
    if (method === "eth_getLogs") {
      const q = p[0] as { fromBlock: string; toBlock: string; address?: string | string[]; topics: (string | string[] | null)[] }, to = q.toBlock === "latest" ? this.head : Number(q.toBlock);
      const got = [...this.logs, ...(q.address ? this.moves : [])].filter((l) => Number(l.blockNumber) >= Number(q.fromBlock) && Number(l.blockNumber) <= Math.min(to, this.head) && (!q.address || [q.address].flat().includes(l.address)) && q.topics.every((t, i) => t === null || [t].flat().includes(l.topics[i]!)));
      if (got.length > this.most) throw new Error("logs matched by query exceeds limit of 10000");
      return got;
    }
    const { args } = decodeFunctionData({ abi: AGG, data: (p[0] as { data: Hex }).data });
    if (args[0].some((a) => this.burn.has(a.target.toLowerCase()))) throw new Error("out of gas");
    return encodeFunctionResult({ abi: AGG, functionName: "aggregate3", result: args[0].map((a) => { const r = this.say(a.target.toLowerCase(), a.callData); return { success: r !== null, returnData: (r ?? "0x") as Hex }; }) });
  };
  line(): Line {
    return new Line([{ url: "http://one", bundle: 40, span: 300, far: true }, { url: "http://two", bundle: 3, span: 100, far: false }], 0, (async (u: unknown, init: { body: string }) => {
      if (this.shut && String(u).includes("one")) return new Response("{}", { status: 429 });
      const calls = JSON.parse(init.body) as { id: number; method: string; params: unknown[] }[];
      return new Response(JSON.stringify(calls.map((c) => { try { return { id: c.id, result: this.answer([c.method, c.params]) }; } catch (e) { return { id: c.id, error: { code: -32000, message: (e as Error).message } }; } })));
    }) as unknown as typeof fetch);
  }
}

test("Postgres: the coin finder", { skip: !url, timeout: 120_000 }, async (t) => {
  const target = new URL(url!);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(target.hostname), "disposable LOCAL PostgreSQL only");
  const pg = createRequire(import.meta.url)("pg"), admin = new pg.Client({ connectionString: target.toString() });
  await admin.connect();
  const schema = `mm_finder_${randomBytes(8).toString("hex")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const scoped = new URL(target);
  scoped.searchParams.set("options", `-c search_path=${schema} -c statement_timeout=20000`);
  const db = await makePgDb(scoped.toString()), chain = new Chain(), line = chain.line(), clock = () => chain.time(chain.head);
  // One write after the other, as in main.ts.
  let turn: Promise<unknown> = Promise.resolve();
  const write: FinderCtx["write"] = (fn) => { const mine = turn.then(() => db.tx(fn)); turn = mine.catch(() => {}); return mine; };
  const ctx = (over: Partial<FinderCtx> = {}): FinderCtx => ({ db, write, line, say: () => {}, ...over });
  const swaps = async () => ((await db.prepare(`SELECT block, log_index AS i, usd, buy, '0x' || encode(trader, 'hex') AS who FROM swap ORDER BY block, log_index`).all()) as { block: number; i: number; usd: number; buy: boolean; who: string | null }[]);
  const at = async () => (await swaps()).map((s) => `${s.block}.${s.i}`);
  /** Passes until what rode along has come home. */
  const settle = async (r: RobinhoodReader) => { const { busy } = r as unknown as { busy: Set<string> }; for (let i = 0; i < 300 && (i < 2 || busy.size); i++) { await r.pass(ctx()); await new Promise((d) => setTimeout(d, 20)); } assert.equal(busy.size, 0); };
  try {
    assert.equal(await S.coinSnapshot(db), null, "no tables: no finder here, not an empty market");
    await db.exec(S.COIN_SCHEMA);
    await db.exec(S.COIN_SCHEMA);

    chain.trade(800, 1, true, 100, 1);
    chain.trade(850, 1, true, 50, 2, BEN);
    chain.trade(990, 1, false, 30, 2, BEN);
    chain.trade(985, 1, true, 1e6, 9, ANN, LIAR);
    chain.add(970, 1, LAUNCHER, [TOPIC.launch, `0x${word(NEW)}`, `0x${word(CURVE)}`, `0x${word(BEN)}`], data(0, 0, 4n * 10n ** 18n));
    chain.add(971, 1, CURVE, [TOPIC.buy, `0x${word(ANN)}`], data(10n ** 18n, 38n * 10n ** 25n, 10n ** 16n, 10n ** 16n));
    let reader = new RobinhoodReader(0.01, clock);

    await t.test("reads what lies behind it in steps, and only pools the exchange calls its own", async () => {
      for (let i = 0; i < 3; i++) await reader.pass(ctx());
      assert.deepEqual(await at(), ["800.1", "850.1", "971.1", "990.1"]);
      const curve = (await swaps())[2]!;
      assert.equal(Math.round(curve.usd * 1e6) / 1e6, 2000, "one ether, as the deepest pool of ether has it");
      assert.equal((await db.prepare(`SELECT count(*) AS n FROM pool WHERE address = ?`).get(LIAR) as { n: number }).n, 0);
      const mark = await S.readMark(db, RH);
      assert.deepEqual([mark!.block, mark!.at], [1000, NOW]);
    });

    await t.test("who stood behind the trades and what the pools hold come with the next bundles", async () => {
      await settle(reader);
      assert.deepEqual((await swaps()).map((s) => s.who), [ANN, BEN, ANN, BEN]);
      const snap = (await S.coinSnapshot(db, { now: NOW, also: [{ chain: RH, address: NEW }] }))!, coin = snap.coins.find((c) => c.address === COIN)!, young = snap.coins.find((c) => c.address === NEW)!;
      assert.equal(snap.readTo[RH], NOW);
      assert.ok(Math.abs(coin.price! - 2) < 1e-9 && Math.abs(coin.valueUsd! - 2e9) < 1);
      assert.equal(coin.sizeUsd, 100_000, "the dollars in it, twice; not the coins");
      assert.deepEqual([coin.usd1h, coin.usd24h, coin.madeAt, coin.holders], [null, null, null, null], "40 seconds were read: what an hour was is not known");
      assert.equal(coin.usd5m, 180);
      assert.deepEqual(coin.facts, { sell: "unknown", mint: "unknown", stop: "unknown", lock: "unknown" });
      assert.deepEqual([young.launchpad, young.creator, young.madeAt], ["pons", BEN, chain.time(970)]);
      assert.equal(snap.coins.length, 2);
      assert.equal((await S.coinSnapshot(db, { also: [{ chain: RH, address: `0x${NEW.slice(2).toUpperCase()}` }] }))!.coins.length, 2, "however its address is written");
      assert.equal((await S.coinSnapshot(db))!.coins.length, 1, "the young one has too little money behind it");
      const minute = await S.coinCandles(db, coin.coinId, "1h", 0);
      assert.deepEqual([minute.reduce((n, c) => n + c.usd, 0), minute.at(-1)!.buyers], [180, 2]);
    });

    await t.test("reading the last blocks again doubles nothing, and finds the late one", async () => {
      const before = await swaps();
      await reader.pass(ctx());
      assert.deepEqual(await swaps(), before);
      chain.trade(1000 - AGAIN + 2, 7, true, 5, 2);
      await reader.pass(ctx());
      assert.deepEqual(await at(), ["800.1", "850.1", "971.1", "982.7", "990.1"]);
      // An address that says less than before about the same blocks takes nothing away.
      const all = chain.logs;
      chain.logs = [];
      await reader.pass(ctx());
      chain.logs = all;
      assert.equal((await at()).length, 5);
    });

    await t.test("a crash between the trades and the mark leaves neither; the next copy goes on without a hole", async () => {
      chain.head = 1500;
      chain.trade(1100, 1, true, 11, 2); chain.trade(1290, 1, true, 12, 2); chain.trade(1499, 1, true, 13, 2);
      const before = await at(), dead = ctx({ write: (fn) => db.tx(async (own) => { await fn(own); throw new Error("the power went out"); }) });
      await assert.rejects(reader.pass(dead), /power/);
      assert.deepEqual(await at(), before);
      assert.equal((await S.readMark(db, RH))!.block, 1000);
      // The first address refuses, too: the second takes steps of 100 blocks.
      chain.shut = true;
      reader = new RobinhoodReader(0.01, clock);
      await reader.pass(ctx());
      assert.ok((await S.readMark(db, RH))!.block! < 1100);
      for (let i = 0; i < 6; i++) await reader.pass(ctx());
      chain.shut = false;
      assert.deepEqual(await at(), [...before, "1100.1", "1290.1", "1499.1"]);
    });

    await t.test("the chain changes its mind: what it no longer has is taken back, and the minute is counted anew", async () => {
      const usd = async () => ((await db.prepare(`SELECT sum(usd) AS usd, sum(buys) AS n FROM candle_1m WHERE coin_id = (SELECT id FROM coin WHERE address = ?)`).get(COIN)) as { usd: number; n: number });
      const prices = async () => (await db.prepare(`SELECT p.price AS pool, n.price AS coin, n.shown FROM pool p JOIN coin_now n ON n.coin_id = p.coin_id WHERE p.address = ?`).get(POOL)) as { pool: number | null; coin: number | null; shown: boolean };
      await settle(reader);
      chain.head = 1505;
      chain.trade(1505, 1, true, 1, 5);
      await reader.pass(ctx());
      assert.equal(Math.round((await prices()).coin!), 5);
      const was = await usd();
      chain.fork = 1;
      chain.logs = chain.logs.filter((l) => Number(l.blockNumber) !== 1290 && Number(l.blockNumber) !== 1505);
      chain.head = 1510;
      await reader.pass(ctx());
      assert.deepEqual(await prices(), { pool: null, coin: null, shown: false }, "a price from a block that is gone is no price");
      const mark = async () => (await S.readMark(db, RH))!.block!;
      assert.ok((await mark()) < 1290, "back to before it, together with the trades");
      assert.deepEqual((await swaps()).filter((x) => x.block > 1000), []);
      // The copy that saw it dies here. The next one needs nobody to tell it.
      reader = new RobinhoodReader(0.01, clock);
      for (let i = 0; i < 30 && (await mark()) < 1510; i++) await reader.pass(ctx());
      assert.ok(!(await at()).includes("1290.1"));
      const is = await usd();
      assert.deepEqual([was.usd - is.usd, Number(was.n) - Number(is.n)], [13, 2]);
      assert.equal(Math.round((await prices()).coin!), 2);
    });

    await t.test("a jump of ten times in a minute takes a coin off the list, and out of nothing it comes back by itself", async () => {
      const [{ id }] = (await db.prepare(`SELECT id FROM coin WHERE address = ?`).all(COIN)) as [{ id: number }], shown = async () => ((await db.prepare(`SELECT shown FROM coin_now WHERE coin_id = ?`).get(id)) as { shown: boolean }).shown;
      assert.equal(await shown(), true);
      chain.trade(1509, 3, true, 1, 40);
      await settle(reader);
      assert.equal(await shown(), false);
      await S.refreshNow(db, [id], NOW + 7200, NOW - 9000);
      assert.equal(await shown(), true);
      const c = (await S.coinSnapshot(db))!.coins[0]!;
      assert.deepEqual([c.usd1h, c.buys1h, c.buyers1h], [0, 0, 0], "read to the end and empty: that is a zero");
    });

    await t.test("trades larger than all the money behind a coin are no market", async () => {
      const [{ id }] = (await db.prepare(`SELECT id FROM coin WHERE address = ?`).all(COIN)) as [{ id: number }], [{ p }] = (await db.prepare(`SELECT id AS p FROM pool WHERE address = ?`).all(POOL)) as [{ p: number }];
      const swap = { at: NOW + 7100, coinId: id, poolId: p, buy: true, coins: 1e6, price: 2, main: true, trader: ANN, tx: hash("wash") };
      const see = async () => { await S.refreshNow(db, [id], NOW + 7200, NOW - 9000); return ((await db.prepare(`SELECT shown FROM coin_now WHERE coin_id = ?`).get(id)) as { shown: boolean }).shown; };
      await db.tx((x) => S.writeSwaps(x, RH, 9000, 9001, [{ ...swap, block: 9000, logIndex: 1, usd: 2e6 }]));
      assert.equal(await see(), false);
      assert.equal(await db.tx((x) => S.takeBack(x, RH, { block: 8999, at: NOW + 7200, since: NOW - 9000 })), 1);
      assert.equal(await see(), true);
    });

    await t.test("facts: the newest answer counts, and what nobody asked stays unknown", async () => {
      const [{ id }] = (await db.prepare(`SELECT id FROM coin WHERE address = ?`).all(COIN)) as [{ id: number }], f = (fact: "sell" | "mint", answer: "yes" | "no", checkedAt: number) => ({ coinId: id, fact, answer, value: null, source: "test", block: null, checkedAt });
      await db.tx((x) => S.saveFacts(x, [f("sell", "yes", 100), f("mint", "no", 100)]));
      await db.tx((x) => S.saveFacts(x, [f("sell", "no", 200)]));
      await db.tx((x) => S.saveFacts(x, [f("sell", "yes", 150)]));
      await S.saveSecondPrices(db, [{ coinId: id, price: 41, at: NOW + 60 }]);
      const c = (await S.coinSnapshot(db))!.coins[0]!;
      assert.deepEqual([c.facts, c.factsAt, c.secondPrice], [{ sell: "no", mint: "no", stop: "unknown", lock: "unknown" }, 100, 41]);
      assert.equal((await S.factsOf(db, id)).length, 2);
    });

    await t.test("another chain writes its list as it is, with what it does not know left empty", async () => {
      const ids = await S.saveCoins(db, [{ chain: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", address: "So1", symbol: "S", firstSeen: NOW }]);
      await S.saveNow(db, [{ coinId: ids.get("So1")!, chain: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", shown: true, price: 3, usd1h: 1e9, holders: 12 }]);
      const c = (await S.coinSnapshot(db, { most: 1 }))!.coins[0]!;
      assert.deepEqual([c.address, c.price, c.holders, c.sizeUsd, c.agree], ["So1", 3, 12, null, "unknown"]);
    });

    const readTo = async () => (await S.readMark(db, RH))!.block!;
    /** Goes on until the head is read, however small the steps are. A reader that stands still fails here. */
    const upTo = async (head: number, c = ctx()) => { chain.head = head; for (let i = 0; i < 60 && (await readTo()) < head; i++) await reader.pass(c).catch((e) => { if (!(e instanceof TooWide)) throw e; }); assert.equal(await readTo(), head); };
    const sized = async (a: string) => ((await db.prepare(`SELECT size_at AS at FROM pool WHERE address = ?`).get(a)) as { at: number }).at;
    await t.test("a contract that burns all the gas holds up nobody: not as a pool, not as a coin, not when it turns bad later", async () => {
      chain.burn = new Set([BURNER, BADCOIN]);
      chain.trade(1590, 1, true, 1, 2, ANN, BURNER);
      chain.add(1591, 1, LAUNCHER, [TOPIC.launch, `0x${word(BADCOIN)}`, `0x${word(BADCURVE)}`, `0x${word(BEN)}`], data(0, 0, 4n * 10n ** 18n));
      chain.trade(1592, 1, true, 1, 2);
      await upTo(1600);
      assert.ok((await at()).includes("1592.1"));
      // A coin of the list turns bad: it is asked together with the good one.
      chain.burn.add(NEW);
      chain.trade(2190, 1, true, 1, 2);
      await upTo(2200);
      await settle(reader);
      await db.prepare(`UPDATE pool SET size_at = NULL, size_usd = NULL`).run();
      chain.head = 2300;
      await settle(reader);
      assert.deepEqual([await sized(POOL), await sized(CURVE)], [chain.time(2300), chain.time(2300)], "both were asked, and go to the back of the queue");
      assert.match((await reader.pass(ctx())).note, /pools measured \d+ s ago/);
      chain.burn.clear();
    });

    await t.test("more events than an address gives at once: fewer blocks, down to one, and one that is too full alone is passed over", async () => {
      const said: string[] = [], junk = (block: number, n: number) => { for (let i = 0; i < n; i++) chain.add(block, 100 + i, ANN, [TOPIC.sync], data(1, 1)); };
      chain.most = 50;
      for (let b = 2310; b < 2340; b++) junk(b, 40);
      junk(2350, 60);
      chain.trade(2325, 1, true, 1, 2); chain.trade(2351, 1, true, 1, 2);
      await upTo(2360, ctx({ say: (x) => said.push(x) }));
      assert.deepEqual((await at()).slice(-2), ["2325.1", "2351.1"]);
      assert.deepEqual(said.filter((x) => x.includes("left out")), ["block 2350 is left out: no address gives that many events at once"]);
      // It was just told that there are no more blocks, and then many come at once.
      for (let b = 2361; b < 2365; b++) junk(b, 40);
      chain.trade(2363, 1, true, 1, 2);
      Object.assign(reader, { near: true });
      await upTo(2370);
      assert.equal((await at()).at(-1), "2363.1");
      chain.most = 10_000;
    });

    await t.test("an address a moment behind does not know a new pool or a new coin yet: both are asked again", async () => {
      chain.unmade = new Set([POOL2, COIN3]);
      chain.trade(2390, 1, true, 1, 2, ANN, POOL2);
      chain.add(2391, 1, V3, [TOPIC.madeV3, `0x${word(COIN3)}`, `0x${word(USDG)}`, `0x${word(3000)}`], data(60, POOL3));
      await upTo(2400);
      chain.unmade.clear();
      chain.trade(2450, 1, true, 1, 2, ANN, POOL2); chain.trade(2451, 1, true, 1, 2, ANN, POOL3);
      await upTo(2460);
      assert.deepEqual((await at()).slice(-2), ["2450.1", "2451.1"]);
    });

    await t.test("Robinhood's own token is no memecoin, however new; what only calls itself one is left out; burned coins are worth nothing", async () => {
      chain.trade(2470, 1, true, 1, 2, ANN, STOCKPOOL); chain.trade(2471, 1, true, 1, 2, ANN, CLAIMPOOL); chain.trade(2472, 1, true, 1, 2, ANN, ASHPOOL);
      await upTo(2480);
      const row = async (a: string) => (await db.prepare(`SELECT class, supply FROM coin WHERE address = ?`).get(a)) as { class: string; supply: number } | undefined;
      assert.equal((await row(STOCK))!.class, "stock");
      assert.equal(await row(CLAIMS), undefined);
      await upTo(2600);
      await settle(reader);
      assert.deepEqual([(await row(ASH))!.class, Math.round((await row(ASH))!.supply), Math.round((await row(COIN))!.supply)], ["meme", 750_000_000, 1_000_000_000]);
    });

    await t.test("the way in: asked for coins that have none, once in six hours; a pool found is measured like any other, and none is said to be none", async () => {
      const ids = await S.saveCoins(db, [LONE, BARE].map((address) => ({ chain: RH, address, symbol: "L", decimals: 18, supply: 1e9, firstSeen: NOW }))), [lone, bare] = [ids.get(LONE)!, ids.get(BARE)!];
      await S.savePools(db, [[LONEPAIR, lone], [BAREPAIR, bare]].map(([address, coinId]) => ({ chain: RH, address: address as string, coinId: coinId as number, venue: "uniswap-v2", fee: 0.003, hook: null, quote: USDG, coinFirst: true, spacing: null, goal: null, madeAt: null })));
      const on = async () => { await upTo(chain.head + 300); await settle(reader); };
      assert.equal((await S.waysOf(db, [lone, bare])).size, 0, "nobody asked: not known");
      await on();
      if (!chain.asked.length) await on();
      assert.deepEqual([chain.asked.length, new Set(chain.asked).size], [16, 2], "four fees, against dollars and wrapped ether");
      assert.deepEqual((await S.waysOf(db, [lone, bare])).get(lone), { pool: LONEWAY, fee: 0.01, quote: USDG, sizeUsd: null, madeAt: null }, "found and not measured: how large is not known");
      await on();
      const ways = await S.waysOf(db, [lone, bare]), then = chain.clock();
      assert.deepEqual([ways.get(lone)!.sizeUsd, ways.get(bare)], [18_000, null], "its own money, not the 50,000 of the pool that no agent can use");
      assert.equal(chain.asked.length, 16, "and not asked again");
      assert.deepEqual((await S.coinsToAskWays(db, RH, then - 6 * 3600, 60)).map((c) => c.id), []);
      const again = (await S.coinsToAskWays(db, RH, then + 1, 60)).map((c) => c.id);
      assert.ok(again.includes(bare) && again.includes(lone), "who has one is asked about too: there may be a deeper one");
      // Its size is good for a quarter of an hour of the chain's time. Then nobody knows it.
      const old = async (s: number) => { await db.prepare(`UPDATE pool SET size_at = ? WHERE address = ?`).run((await S.readMark(db, RH))!.at! - s, LONEWAY); return (await S.waysOf(db, [lone])).get(lone)!.sizeUsd; };
      assert.deepEqual([await old(900), await old(901)], [18_000, null]);
      // Before the many pools of the busiest coins comes the way in of any coin, once five minutes old; and the others by how overdue they are.
      const turn = async (s: number) => { await old(s); return (await S.poolsToMeasure(db, RH, (await S.readMark(db, RH))!.at!, 500)).filter((p) => [LONEWAY, LONEPAIR].includes(p.address)).map((p) => p.address); };
      await db.prepare(`UPDATE pool SET size_at = ? WHERE address = ?`).run((await S.readMark(db, RH))!.at! - 3_600, LONEPAIR);
      assert.deepEqual([await turn(301), await turn(200), await turn(30)], [[LONEWAY, LONEPAIR], [LONEPAIR, LONEWAY], [LONEPAIR]]);
      await settle(reader);
    });

    await t.test("buys and sells of a day are counted once a whole day was watched; a database from before has no such column and still answers", async () => {
      const [{ id }] = (await db.prepare(`SELECT id FROM coin WHERE address = ?`).all(COIN)) as [{ id: number }], also = [{ chain: RH, address: COIN }], day = async () => { const c = (await S.coinSnapshot(db, { also }))!.coins.find((x) => x.coinId === id)!; return [c.usd24h === null, c.buys24h, c.sells24h]; };
      const n = (await db.prepare(`SELECT count(*) FILTER (WHERE buy) AS buys, count(*) FILTER (WHERE NOT buy) AS sells FROM swap WHERE coin_id = ?`).get(id)) as { buys: number; sells: number }, now = chain.clock();
      await S.refreshDay(db, RH, now, now - S.DAY + 1);
      assert.deepEqual(await day(), [true, null, null]);
      await S.refreshDay(db, RH, now, now - S.DAY);
      assert.ok(Number(n.sells) > 0);
      assert.deepEqual(await day(), [false, Number(n.buys), Number(n.sells)]);
      await db.exec(`alter table coin drop column way_asked_at; alter table coin_now drop column buys_24h, drop column sells_24h`);
      assert.deepEqual(await day(), [false, null, null]);
      const bare = (await db.prepare(`SELECT id FROM coin WHERE address = ?`).get(BARE) as { id: number }).id;
      assert.equal((await S.waysOf(db, [bare])).has(bare), false);
      await db.exec(S.COIN_SCHEMA);
      await S.refreshDay(db, RH, now, now - S.DAY);
      assert.deepEqual(await day(), [false, Number(n.buys), Number(n.sells)]);
    });

    await t.test("a day of trades larger than all the money behind a coin is not known, also when its hour is quiet again", async () => {
      const now = 1_810_000_000, [id] = [...(await S.saveCoins(db, [{ chain: RH, address: addr(0xcb), symbol: "W", decimals: 18, supply: 1e9, firstSeen: now }])).values()] as [number];
      await S.savePools(db, [{ chain: RH, address: addr(0xdb), coinId: id, venue: "uniswap-v4", fee: 0, hook: null, quote: USDG, coinFirst: true, spacing: 1, goal: null, madeAt: null }]);
      const poolId = (await S.poolsAt(db, RH, [addr(0xdb)]))[0]!.id, trade = (block: number, usd: number, buy: boolean): S.SwapRow => ({ block, logIndex: 0, at: now - 4 * 3_600 + block - 6e8, coinId: id, poolId, buy, coins: 1, usd, price: 1, main: true, trader: ANN, tx: hash(`w${block}`) });
      await S.savePoolStates(db, [{ id: poolId, price: 1, priceAt: now, sizeUsd: 10_000, sizeAt: now }]);
      for (const table of ["swap", "candle_1m"] as const) await S.makeDay(db, table, now - 4 * 3_600);
      const day = async (from: number, usd: number) => { await db.tx((x) => S.writeSwaps(x, RH, from, from + 1, [trade(from, usd, true), trade(from + 1, usd, false)])); await S.refreshNow(db, [id], now, now - 2 * S.DAY); await S.refreshDay(db, RH, now, now - 2 * S.DAY);
        const c = (await S.coinSnapshot(db, { also: [{ chain: RH, address: addr(0xcb) }] }))!.coins.find((x) => x.coinId === id)!; return [c.usd1h, c.usd24h, c.buys24h, c.sells24h, c.buyers24h]; };
      assert.deepEqual(await day(6e8, 9_000), [0, 18_000, 1, 1, 1]);
      assert.deepEqual(await day(6e8 + 10, 3e6), [0, null, null, null, null]);
      await db.prepare(`DELETE FROM swap WHERE coin_id = ?`).run(id);
    });

    await t.test("the only pool of a coin begins to keep most of a trade: the last good price does not stay", async () => {
      const [{ id, p }] = (await db.prepare(`SELECT coin_id AS id, id AS p FROM pool WHERE address = ?`).all(POOL)) as [{ id: number; p: number }], T = NOW + 20_000;
      const see = async (price: number, fee: number, sizeUsd: number) => { await S.savePoolStates(db, [{ id: p, price, priceAt: T, fee, sizeUsd, sizeAt: T }]); await S.refreshNow(db, [id], T, NOW); return (await db.prepare(`SELECT price, size_usd AS size, shown FROM coin_now WHERE coin_id = ?`).get(id)) as object; };
      assert.deepEqual(await see(1, 0.003, 90_000), { price: 1, size: 90_000, shown: true });
      assert.deepEqual(await see(0.01, 0.9, 100), { price: null, size: null, shown: false });
    });

    await t.test("old days are dropped whole, by the chain's own time", async () => {
      await S.makeDay(db, "swap", NOW - 5 * S.DAY); await S.makeDay(db, "candle_1m", NOW - 5 * S.DAY);
      const gone = await S.dropOldDays(db, NOW);
      assert.equal(gone.length, 1);
      assert.match(gone[0]!, /^swap_/);
      assert.ok((await at()).length > 3);
    });

    await t.test("a purchase is of whoever keeps the coins; what goes from one pool to another, or never leaves one, is nobody's", async () => {
      let h = chain.head + 1; while (chain.time(h) % 60 !== 20) h++;
      chain.head = h - 1;
      await settle(reader);
      chain.trade(h, 1, true, 20, 2, BEN); chain.trade(h + 1, 1, true, 20, 2, LIAR); const inside = chain.trade(h + 2, 1, true, 20, 2);
      chain.moves = chain.moves.filter((l) => l.transactionHash !== inside.transactionHash);
      chain.head = h + 12;
      const mine = async () => (await swaps()).filter((s) => s.block >= h).map((s) => s.who), real = chain.answer;
      // An address a moment behind gives no moves and does not know the block: that says nothing about anybody.
      chain.answer = (c) => (c[0] === "eth_getBlockByNumber" && Number(c[1][0]) === h + 2 ? null : c[0] === "eth_getLogs" && (c[1][0] as { topics: unknown[] }).topics[0] === MOVED ? [] : real(c));
      const rounds = async (n: number) => { for (let i = 0; i < n; i++) { await reader.pass(ctx()); await new Promise((d) => setTimeout(d, 20)); } };
      await rounds(5);
      assert.deepEqual(await mine(), [null, null, null]);
      // Too much for one question: it is asked for fewer blocks, until it fits.
      chain.answer = (c) => { const q = c[1][0] as { topics?: unknown[]; fromBlock: string; toBlock: string }; if (c[0] === "eth_getLogs" && q.topics?.[0] === MOVED && Number(q.toBlock) - Number(q.fromBlock) > 1) throw new Error("logs matched by query exceeds limit of 10000"); return real(c); };
      await rounds(40);
      chain.answer = real;
      await settle(reader);
      assert.deepEqual(await mine(), [BEN, NOBODY, NOBODY]);
      const id = (await db.prepare(`SELECT id FROM coin WHERE address = ?`).get(COIN) as { id: number }).id, minute = await db.prepare(`SELECT buys, buyers FROM candle_1m WHERE coin_id = ? AND minute = ?`).get(id, chain.time(h) - 20);
      assert.deepEqual({ ...(minute as object) }, { buys: 3, buyers: 1 });
    });

    await t.test("what a review reads: two hours in full five minutes, a quiet one at the price that stood, and the newest trades of the hour with who is known", async () => {
      const now = 1_800_000_120, end = 1_800_000_000, [id] = [...(await S.saveCoins(db, [{ chain: RH, address: addr(0xca), symbol: "R", decimals: 18, supply: 1e9, firstSeen: now }])).values()] as [number];
      await S.savePools(db, [addr(0xda)].map((address) => ({ chain: RH, address, coinId: id, venue: "uniswap-v3", fee: 0.01, hook: null, quote: USDG, coinFirst: true, spacing: 200, goal: null, madeAt: null })));
      const poolId = (await S.poolsAt(db, RH, [addr(0xda)]))[0]!.id;
      const trade = (block: number, at: number, usd: number, price: number, trader: string | null, over: Partial<S.SwapRow> = {}): S.SwapRow => ({ block, logIndex: 0, at, coinId: id, poolId, buy: true, coins: 1, usd, price, main: true, trader, tx: hash(`r${block}`), ...over });
      const made = [trade(5e8, end - 5_000, 10, 2, ANN), trade(5e8 + 1, end - 4_940, 20, 3, ANN), trade(5e8 + 2, end - 3_000, 7, 9, BEN, { main: false }), trade(5e8 + 3, end - 90, 5, 4, null, { buy: false }), trade(5e8 + 4, end + 60, 6, 5, NOBODY)];
      for (const table of ["swap", "candle_1m"] as const) await S.makeDay(db, table, now);
      await db.tx((own) => S.writeSwaps(own, RH, 5e8, 5e8 + 9, made));
      const got = (await S.reviewsOf(db, [id, id + 1], now, 3)), r = got.get(id)!;
      assert.deepEqual([...got.keys()], [id], "a coin without a trade in the hour has nothing to read");
      assert.deepEqual(r.bars[0], [end - 5_100, 2, 3, 2, 3, 30]);
      assert.deepEqual(r.bars.find((b) => b[0] === end - 3_000), [end - 3_000, 3, 3, 3, 3, 7], "traded in another pool only: its dollars, and the price that stood");
      assert.deepEqual([r.bars.length, r.bars.at(-1)], [17, [end - 300, 4, 4, 4, 4, 5]], "from the first trade on without a hole, and never the five minutes that still run");
      assert.deepEqual(r.trades, [[5e8 + 4, 0, end + 60, 1, 6, 5, NOBODY, hash(`r${5e8 + 4}`)], [5e8 + 3, 0, end - 90, 0, 5, 4, null, hash(`r${5e8 + 3}`)], [5e8 + 2, 0, end - 3_000, 1, 7, 9, BEN, hash(`r${5e8 + 2}`)]]);
      assert.equal((await S.reviewsOf(db, [id], now, 1)).get(id)!.trades.length, 1);
      const later = (await S.reviewsOf(db, [id], now + 5_400, 3)).get(id);
      assert.equal(later, undefined, "its last hour is empty");
      await db.tx((own) => S.writeSwaps(own, RH, 5e8 + 20, 5e8 + 20, [trade(5e8 + 20, end + 9_000, 8, 6, ANN)]));
      const quiet = (await S.reviewsOf(db, [id], end + 9_300, 3)).get(id)!;
      assert.deepEqual([quiet.bars.length, quiet.bars[0], quiet.bars.at(-1)], [24, [end + 2_100, 5, 5, 5, 5, 0], [end + 9_000, 6, 6, 6, 6, 8]], "two hours that begin in silence begin with the price that stood before them");
    });

    await t.test("one copy at work: when its connection dies the next one takes over", async () => {
      const did: string[] = [], part = (who: string): FinderPart => ({ name: "test", everyMs: 20, pass: async (c) => { await c.write((x) => x.prepare("SELECT 1").get()); did.push(who); } });
      const stop = new AbortController(), url2 = new URL(scoped), waits = { busyMs: 50, sayMs: 60_000 };
      url2.searchParams.set("application_name", `finder_a_${schema}`);
      const other: Db = await makePgDb(url2.toString()), until = async (ok: () => boolean) => { for (let i = 0; !ok() && i < 200; i++) await new Promise((d) => setTimeout(d, 50)); assert.ok(ok()); };
      const a = runFinder(other, [part("a")], line, stop.signal, waits).then(() => "ended", () => "threw");
      await until(() => did.includes("a"));
      const b = runFinder(db, [part("b")], line, stop.signal, waits).then(() => "ended", (e) => String(e));
      await new Promise((d) => setTimeout(d, 300));
      assert.ok(!did.includes("b"), "the second waits");
      await admin.query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE application_name = $1`, [`finder_a_${schema}`]);
      assert.equal(await a, "threw");
      const n = did.length;
      await until(() => did.includes("b"));
      assert.ok(!did.slice(n).includes("a"));
      stop.abort();
      assert.equal(await b, "ended");
    });
  } finally {
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
});
