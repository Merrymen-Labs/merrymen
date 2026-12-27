/** A HELD COIN THAT MOVES: how fast its agent looks, on made-up time and a made-up chain, and what must never make it look. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { mock, test, type TestContext } from "node:test";
import type { PublicClient } from "viem";
import { CASH, type StockToken } from "../../packages/core/src/index";
import { createTickClock } from "./command-wake";
import { nextTickDelayMs } from "./decision-cadence";
import type { Db } from "./db";
import { createFastLane, hintOf, startFastLane, WAKES_MAX, type AgentHere, type PriceHint } from "./fast-lane";
import { TRENCHER_FAST, makeTrencher, type OpenPosition } from "./strategies/trencher";
import type { Snapshot } from "./strategies/types";
import { createPoolPriceReader } from "./venues/pool-prices";

const START = 1_800_000_000_000, env = { MERRYMEN_FINDER: "1" };
const COIN = `0x${"c1".repeat(20)}` as const, OTHER = `0x${"c2".repeat(20)}` as const;
const pos = (o: Partial<OpenPosition> = {}): OpenPosition => ({ symbol: "CHONK", token: COIN, entryPrice8: 1_000_000n, entryLiquidityUsd: 50_000, entrySec: START / 1000, costUsdg: 2_500_000n, qtyRaw: 250n * 10n ** 18n, ...o });
const hint = (price: number, o: Partial<PriceHint> = {}): PriceHint => ({ lane: 1, coin: COIN, price, sizeUsd: 100_000, at: Date.now() / 1000, waitMs: 0, ...o });
const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r)); };
const fakeTime = (t: TestContext) => { mock.timers.enable({ apis: ["setTimeout", "Date"], now: START }); t.after(() => mock.timers.reset()); };
const pass = async (ms: number, step = 100) => { for (let left = ms; left > 0; left -= step) { mock.timers.tick(Math.min(step, left)); await settle(); } };

/** The finder's three tables, as one question sees them. `lag`: how far behind the chain it reads. */
const finder = (chain: { price: () => number; size?: () => number | null; lag?: number; stands?: () => number }) => {
  const asked: unknown[][] = [];
  const db = { prepare: (sql: string) => ({
    get: async () => ({ t: "coin_now" }),
    all: async (...p: unknown[]) => { asked.push(p); assert.match(sql, /coin_now/); return (p[2] as string[]).filter((c) => c !== OTHER).map((address) => ({ address, price: chain.price(), size_usd: chain.size ? chain.size() : 100_000, at: chain.stands?.() ?? Math.floor((Date.now() - (chain.lag ?? 0)) / 1000) })); },
  }) } as unknown as Db;
  return { db: async () => db, asked };
};
const agent = (coins: string[]) => { const got: PriceHint[] = []; const proc = { connected: true, send: (m: PriceHint) => { got.push(m); return true; } }; return { got, proc, holder: { proc, coins } as unknown as AgentHere }; };
/** The chain as the pool price reader asks it: one pool against USDG, with an average of its own over a quarter of an hour or too young for one. */
const chainOf = (price: (at: number) => number, young: boolean, away: () => boolean): PublicClient => ({
  readContract: async ({ functionName, args }: { functionName: string; args?: readonly unknown[] }) => {
    if (away()) throw new Error("429");
    const raw = (at: number) => price(at) * 1e-12, sqrt = BigInt(Math.round(Math.sqrt(raw(Date.now())) * 2 ** 96));
    switch (functionName) {
      case "getPool": return String(args![0]) === COIN && String(args![1]).toLowerCase() === CASH.USDG.toLowerCase() && args![2] === 3000 ? `0x${"aa".repeat(20)}` : `0x${"0".repeat(40)}`;
      case "balanceOf": return 50_000_000_000n;
      case "token0": return COIN;
      case "slot0": return [sqrt, 0, 0, young ? 1 : 99, 0, 0, true];
      case "liquidity": return (50_000_000_000n * 2n ** 96n) / sqrt;
      case "observe": {
        if (young) throw new Error("OLD");
        let sum = 0;
        for (let s = 0; s < 900; s++) sum += Math.log(raw(Date.now() - s * 1_000)) / Math.log(1.0001);
        return [[0n, BigInt(Math.round(sum))], [0n, 0n]];
      }
    }
    throw new Error(functionName);
  },
}) as unknown as PublicClient;
interface Agent { open: () => OpenPosition[]; price: (at: number) => number; young?: boolean; pretend?: boolean; away?: () => boolean; readMs?: number; sells?: boolean; flight?: () => Promise<unknown> | null; everyMs?: number }
/** One agent: its clock, its lane, its strategy and its price reader as index.ts joins them. A round reads for `readMs` before it can decide. */
function worker(o: Agent) {
  const rounds: number[] = [], orders: number[] = [], searches: number[] = [], everyMs = o.everyMs ?? 60_000;
  let now: { sellFirst: boolean; fresh: ReadonlySet<string> } = { sellFirst: false, fresh: new Set() }, gone = false, unpriced = new Set<string>(), readAtSec: number | undefined;
  const coin: StockToken = { symbol: "CHONK", name: "CHONK", address: COIN, chainlinkFeed: null, kind: "memecoin", decimals: 18 }, pools = createPoolPriceReader(), client = chainOf(o.price, !!o.young, o.away ?? (() => false));
  const set = (fn: () => void, ms: number) => setTimeout(fn, ms).unref(), clear = (h: unknown) => clearTimeout(h as NodeJS.Timeout), sleep = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });
  const lane = createFastLane({ now: Date.now, setTimer: set, clearTimer: clear, cfg: () => TRENCHER_FAST, liquidityOf: () => 50_000, wake: () => { clock.wakeDecision(); } });
  const strategy = makeTrencher({ cfg: TRENCHER_FAST, swapRouter: OTHER, usdgToken: CASH.USDG as `0x${string}`, candidates: () => { searches.push(Date.now()); return []; }, open: () => lane.sees(gone ? [] : o.open()), liquidityOf: () => 50_000,
    unpriceable: () => unpriced, exitsOnly: (selling) => selling && now.sellFirst, notYet: (p, seen) => lane.notYet(p.token, { ...seen, readAtSec }) });
  const clock = createTickClock({
    now: Date.now, setTimer: set, clearTimer: clear, fallbackMs: 60_000, inFlight: o.flight ?? (() => null), onHold: () => {}, command: async () => {}, decided: () => lane.waiting(),
    regular: async () => {
      now = lane.round(); const at = Date.now(), readMs = o.readMs ?? 3_000; rounds.push(at);
      await sleep(readMs / 3);
      const next = () => nextTickDelayMs({ startedAt: lane.countsFrom(at, everyMs), now: Date.now(), tickSeconds: everyMs / 1000 });
      const { quotes, refused } = await pools.read({ client, tokens: [coin], guard: { minLiquidityUsdg: 5_000_000_000n, maxDivergenceBps: 500 }, nowSec: Math.floor(Date.now() / 1000), fresh: now.fresh });
      if (o.away?.()) return next(); // the market could not be read
      const quote = quotes.get("CHONK"); readAtSec = refused[0]?.readAtSec;
      // Real money sells what has lost its price; pretend money has nothing to book such a sale at, and waits.
      unpriced = new Set(quote || o.pretend ? [] : ["CHONK"]);
      await sleep((readMs * 2) / 3);
      const snap = { sequencerUp: true, cashUsdg: 0n, holdings: new Map(quote ? [["CHONK", { token: COIN, rawBalance: 250n * 10n ** 18n, valueUsdg: 2_000_000n, priceStale: false }]] : []), prices: quotes, pausedTokens: new Set(), staleFeeds: new Set(), perTradeCapUsdg: 5_000_000n, spendHeadroomUsdg: 25_000_000n } as unknown as Snapshot;
      const r = await strategy.tick(snap), intents = Array.isArray(r) ? r : r.intents;
      if (intents.length > 0) { orders.push(Date.now()); if (o.sells !== false) gone = true; lane.sees(gone ? [] : o.open()); }
      return next();
    },
  });
  return { rounds, orders, searches, lane, clock };
}

/** One agent and one fall: when it hears, when its round starts, when the order is asked for, in seconds after the price moved. */
async function fall(o: { at: number; finder: boolean; price: (since: number) => number; young?: boolean; pretend?: boolean; watchMs?: number }) {
  const zero = Date.now(), fell = zero + o.at, price = (at: number) => o.price(at - fell);
  const w = worker({ open: () => [pos({ entrySec: zero / 1000 })], price, young: o.young, pretend: o.pretend }), heard: number[] = [];
  const proc = { connected: true, send: (m: unknown) => { heard.push(Date.now()); w.lane.hint(m); return true; } };
  const stop = startFastLane({ env: o.finder ? env : {}, ...finder({ price: () => price(Date.now() - 2_000), lag: 2_000 }), log: () => {}, agents: () => [{ proc, coins: [COIN] } as unknown as AgentHere] });
  w.clock.start(0); await pass(o.at + (o.watchMs ?? 80_000), 250);
  stop?.(); w.clock.stop(); w.lane.stop();
  const s = (ms: number | undefined) => (ms === undefined ? null : (ms - fell) / 1000);
  return { hint: s(heard.find((h) => h >= fell)), round: s(w.rounds.find((r) => r >= fell)), order: s(w.orders[0]), orders: w.orders.length };
}
const AT = [125_000, 135_000, 145_000, 155_000, 165_000, 178_000], STAYS = (since: number) => (since >= 0 ? 0.0088 : 0.01);
const inWords = (l: (number | null)[]) => (l.includes(null) ? `${l.filter((x) => x === null).length} of ${l.length} not at all` : `${Math.round((l.reduce<number>((a, b) => a + b!, 0) / l.length) * 10) / 10} s on average, ${Math.max(...(l as number[]))} at most`);

test("a coin that falls 12% and stays there: heard and looked at within seconds, sold after the second reading", async (t) => {
  fakeTime(t);
  for (const [name, young] of [["a pool with an average of its own", false], ["a pool too young for one", true]] as const) {
    const before = [], after = [];
    for (const at of AT) { before.push(await fall({ at, finder: false, price: STAYS, young })); after.push(await fall({ at, finder: true, price: STAYS, young })); }
    t.diagnostic(`${name}, real money, before: round ${inWords(before.map((r) => r.round))}; order ${inWords(before.map((r) => r.order))}`);
    t.diagnostic(`${name}, real money, after: hint ${inWords(after.map((r) => r.hint))}; round ${inWords(after.map((r) => r.round))}; order ${inWords(after.map((r) => r.order))}`);
    assert.ok(before.every((r) => r.orders === 1) && Math.max(...before.map((r) => r.order!)) > 50, JSON.stringify(before));
    assert.ok(after.every((r) => r.orders === 1 && r.hint! <= 5 && r.round! <= 5 && r.order! <= 30), JSON.stringify(after));
  }
});

test("a price that comes back within seconds: the hints add no sale", async (t) => {
  fakeTime(t);
  for (const young of [false, true]) for (const [lasts, there] of [[8_000, 0.0088], [15_000, 0.0088], [15_000, 0.0125]] as const) {
    let before = 0, after = 0;
    for (const at of AT) {
      const price = (since: number) => (since >= 0 && since < lasts ? there : 0.01);
      before += (await fall({ at, finder: false, price, young })).orders; after += (await fall({ at, finder: true, price, young })).orders;
    }
    assert.ok(after <= before, `${there} for ${lasts} ms, ${young ? "young pool" : "own average"}: ${after} and ${before}`);
  }
});

test("pretend money waits until the average has come after the price, with the finder as without it", async (t) => {
  fakeTime(t);
  for (const young of [false, true]) {
    const o = { at: AT[1]!, price: STAYS, pretend: true, young, watchMs: 900_000 }, before = await fall({ ...o, finder: false }), after = await fall({ ...o, finder: true });
    t.diagnostic(`pretend money, ${young ? "young pool" : "own average"}: order after ${before.order} s without the finder, ${after.order} s with it`);
    assert.ok(before.orders === 1 && after.orders === 1 && after.order! <= before.order! && after.order! > 200, JSON.stringify([before, after]));
  }
});

test("without the switch nothing is asked, and a finder that stands still is not believed", async (t) => {
  fakeTime(t);
  const a = agent([COIN]), off = finder({ price: () => 1 }), said: string[] = [];
  assert.equal(startFastLane({ env: {}, db: off.db, agents: () => [a.holder], log: () => {} }), null);
  let price = 1; const f = finder({ price: () => price, stands: () => START / 1000 });
  const stop = startFastLane({ env, db: f.db, agents: () => [a.holder], log: (l) => said.push(l) })!;
  await pass(10_000); assert.equal(a.got.length, 1, "the first word");
  price = 0.5; await pass(12_000); assert.equal(a.got.length, 2);
  price = 0.1; await pass(60_000); stop();
  assert.equal(a.got.length, 2, "nothing older than 20 seconds is told"); assert.equal(off.asked.length, 0);
  assert.deepEqual(said, ["fast look at held coins: on", "fast look at held coins: waits, the finder's reading is old"]);
});

test("one question for everybody, and each agent hears only of what it holds, only when it moved, and anew after a new start", async (t) => {
  fakeTime(t);
  let price = 1, size = 100_000; const f = finder({ price: () => price, size: () => size });
  const a = agent([COIN]), b = agent([COIN.toUpperCase().replace("0X", "0x")]), c = agent([OTHER]), perps = agent([COIN]); perps.proc.connected = false;
  let here = [a.holder, b.holder, c.holder, perps.holder];
  const stop = startFastLane({ env, db: f.db, agents: () => here, log: () => {} })!;
  await pass(10_000); assert.ok(f.asked.length >= 4 && f.asked.length <= 6, `${f.asked.length} questions in ten seconds`); assert.deepEqual(f.asked[0]![2], [COIN, OTHER]);
  assert.deepEqual([a.got.length, b.got.length, c.got.length, perps.got.length], [1, 1, 0, 0]);
  price = 1.009; await pass(2_000); assert.equal(a.got.length, 1, "less than one per cent"); price = 1.011; await pass(2_000); assert.equal(a.got.length, 2, "together it is more");
  size = 81_000; await pass(2_000); assert.equal(a.got.length, 2); size = 79_000; await pass(2_000); assert.deepEqual([a.got.length, a.got.at(-1)!.sizeUsd], [3, 79_000]);
  // One after another, and another one first each time.
  const row = [a, b].map((x) => x.got.at(-1)!.waitMs).sort(); assert.deepEqual(row, [0, 200]); const firstOnce = new Set<number>(); for (let i = 1; i <= 3; i++) { price *= 1.02; await pass(2_000); firstOnce.add([a, b].findIndex((x) => x.got.at(-1)!.waitMs === 0)); } assert.equal(firstOnce.size, 2);
  const again = agent([COIN]); here = [again.holder]; await pass(2_000); stop(); assert.equal(again.got.length, 1);
  price = 2; await pass(10_000); assert.equal(again.got.length, 1, "stopped is stopped");
});

test("the database away: one word about it, and the look goes on", async (t) => {
  fakeTime(t);
  const a = agent([COIN]), said: string[] = [], f = finder({ price: () => 1 }); let away = true;
  const stop = startFastLane({ env, db: async () => { if (away) throw new Error("gone"); return f.db(); }, agents: () => [a.holder], log: (l) => said.push(l) })!;
  await pass(20_000); away = false; await pass(3_000); stop();
  assert.deepEqual([said, a.got.length], [["fast look at held coins: not read: gone", "fast look at held coins: on"], 1]);
});

test("a message crosses a real channel, and one to a process that has left harms nobody", async () => {
  const child = spawn(process.execPath, ["-e", "process.on('message', (m) => process.send(m, () => process.exit(0)))"], { stdio: ["ignore", "ignore", "ignore", "ipc"] });
  const back = new Promise((ok) => child.once("message", ok)), left = new Promise((ok) => child.once("exit", ok));
  const awake = setInterval(() => {}, 1_000);
  const stop = startFastLane({ env, db: finder({ price: () => 0.5 }).db, agents: () => [{ proc: child, coins: [COIN] }], log: () => {}, everyMs: 20 })!;
  assert.equal(hintOf(await back)?.price, 0.5); await left; await new Promise((r) => setTimeout(r, 100)); stop(); clearInterval(awake);
});

test("only a hint is a hint", () => {
  assert.ok(hintOf(hint(1))); assert.ok(hintOf(hint(1, { sizeUsd: null })));
  for (const m of [null, 1, "x", { fomo: 1 }, { flow: 1, id: "a" }, { ...hint(1), lane: 2 }, hint(0), hint(-1), hint(NaN), hint(1, { coin: "0x12" }), hint(1, { sizeUsd: -1 }), hint(1, { at: NaN }), hint(1, { waitMs: -1 }), hint(1, { waitMs: 60_000 }), { ...hint(1), price: "1" }]) assert.equal(hintOf(m), null, JSON.stringify(m));
  assert.deepEqual(Object.keys(hintOf({ ...hint(1), sell: true, tenant: "x" })!), ["lane", "coin", "price", "sizeUsd", "at", "waitMs"]);
});

/** A lane alone, with the rounds counted by hand. */
function alone(o: { cfg?: () => typeof TRENCHER_FAST | null } = {}) {
  const wakes: number[] = [];
  const lane = createFastLane({ now: Date.now, setTimer: (fn, ms) => setTimeout(fn, ms), clearTimer: (h) => clearTimeout(h as NodeJS.Timeout), cfg: o.cfg ?? (() => TRENCHER_FAST), liquidityOf: () => 50_000, wake: () => { wakes.push(Date.now()); } });
  return { lane, wakes, look: (open = [pos({ entrySec: Date.now() / 1000 })]) => { const its = lane.round(); lane.sees(open); return its.fresh; } };
}

test("a coin that is not held, a move that sells nothing, a price below eight places, another strategy: no round is moved", (t) => {
  fakeTime(t);
  const k = alone(); k.lane.hint(hint(0.001)); k.look();
  k.lane.hint(hint(0.001, { coin: OTHER })); k.lane.hint(hint(0.0095)); k.lane.hint(hint(0.0119)); k.lane.hint(hint(1e-10)); k.lane.hint("nonsense");
  assert.deepEqual([k.wakes.length, k.lane.waiting()], [0, false]);
  k.lane.hint(hint(0.0088)); assert.deepEqual([k.wakes.length, k.lane.waiting(), [...k.look()], k.lane.waiting()], [1, true, [COIN], false]);
  const other = alone({ cfg: () => null }); other.look(); other.lane.hint(hint(0.0001)); assert.equal(other.wakes.length, 0);
});

test("money that leaves the pool counts by its own change, however differently the two measure a pool", (t) => {
  fakeTime(t);
  const k = alone(); k.look(); k.lane.hint(hint(0.01, { sizeUsd: 10_000 })); k.look();
  k.lane.hint(hint(0.01, { sizeUsd: 6_000 })); assert.equal(k.wakes.length, 0, "four tenths gone, the rule waits for half");
  k.lane.hint(hint(0.01, { sizeUsd: 4_000 })); assert.equal(k.wakes.length, 1);
});

test("a flood of hints: one round in twenty seconds, ten in five minutes, and the last word is judged when the pause ends", async (t) => {
  fakeTime(t);
  const k = alone(), minutes = 10; k.look();
  // Up and down, so that no pause ever grows: the hardest case for the two limits.
  for (let i = 0; i < minutes * 600; i++) { k.lane.hint(hint(i % 2 ? 0.0088 : 0.01)); if (k.lane.waiting()) k.look(); await pass(100); }
  for (const [i, at] of k.wakes.entries()) { assert.ok(i === 0 || at - k.wakes[i - 1]! >= 20_000); assert.ok(k.wakes.filter((w) => w >= at && w < at + 300_000).length <= WAKES_MAX); }
  assert.ok(k.wakes.length > 10 && k.wakes.length <= 2 * WAKES_MAX, `${k.wakes.length}`);
  k.lane.hint(hint(0.01)); await pass(300_000, 1_000);
  const n = k.wakes.length; k.lane.hint(hint(0.0088)); assert.equal(k.wakes.length, n + 1); k.look();
  await pass(5_000); k.lane.hint(hint(0.0087)); k.lane.hint(hint(0.0086)); assert.equal(k.wakes.length, n + 1, "held back");
  await pass(15_000); assert.equal(k.wakes.length, n + 2, "and not lost"); k.look();
  await pass(5_000); k.lane.hint(hint(0.0085)); k.lane.hint(hint(0.0099)); await pass(60_000); assert.equal(k.wakes.length, n + 2, "back above: there is nothing left to say");
});

test("a coin that cannot be sold does not keep its agent running", async (t) => {
  fakeTime(t);
  let price = 0.0088; const w = worker({ open: () => [pos()], price: () => price, sells: false });
  w.clock.start(0); await pass(10_000);
  for (let s = 0; s < 1_700; s += 10) { price *= 0.98; w.lane.hint(hint(price)); await pass(10_000, 1_000); }
  const extra = w.rounds.length - Math.ceil(1_710 / 60);
  assert.ok(extra <= 12, `${w.rounds.length} rounds in 28 minutes, ${extra} more than without`);
  // Its other work goes on: only the first round of each wake leaves the search for a purchase out.
  assert.ok(w.orders.length > 25 && w.searches.length >= w.orders.length - 3, `${w.searches.length} searches beside ${w.orders.length} tries`);
  w.clock.stop(); w.lane.stop();
});

test("a round that could not read the chain has not answered the hint: it is asked again after the pause, with nothing new heard", async (t) => {
  fakeTime(t);
  const k = alone(); k.look(); k.lane.hint(hint(0.0088)); assert.equal(k.wakes.length, 1);
  assert.deepEqual([...k.lane.round().fresh], [COIN]); await pass(19_000); assert.equal(k.wakes.length, 1);
  await pass(2_000); assert.equal(k.wakes.length, 2); k.look(); await pass(300_000, 1_000); assert.equal(k.wakes.length, 2, "and one that read it has");
});

test("a coin just bought is watched at once, and one just sold no longer", async (t) => {
  fakeTime(t);
  const k = alone(); k.look([]); k.lane.hint(hint(0.0088)); k.lane.sees([pos()]); assert.equal(k.wakes.length, 1, "what was said a moment before counts");
  k.lane.round(); k.lane.sees([pos()]); k.lane.hint(hint(0.0087)); k.lane.sees([]); await pass(60_000, 1_000); assert.deepEqual([k.wakes.length, k.lane.waiting()], [1, false]);
  k.lane.hint(hint(0.0088)); await pass(21_000); k.lane.sees([pos()]); assert.equal(k.wakes.length, 1, "what was said long ago does not");
  k.lane.hint(hint(0.0095)); await pass(1_000); const other = alone(); other.look([]); other.lane.hint(hint(0.0088)); other.look(); assert.equal(other.wakes.length, 0, "the round that finds it judges it itself");
});

test("a sale on a kept price is no second reading, and what is believed at once is", (t) => {
  fakeTime(t);
  const k = alone(), at = () => Math.floor(Date.now() / 1000); k.look(); k.lane.hint(hint(0.0088)); k.look();
  const seen = { cause: "unpriceable", source: null, readAtSec: at() } as const;
  assert.deepEqual([k.lane.notYet(COIN, { cause: "stop", source: "pool" }), k.lane.notYet(COIN, { cause: "aged", source: "v4" }), k.lane.notYet(OTHER, seen)], [false, false, false]);
  assert.ok(k.lane.notYet(COIN, { cause: "stop", source: "v4" }) && k.lane.notYet(COIN, { cause: "drain", source: "pool" }) && k.lane.notYet(COIN, seen));
  mock.timers.tick(20_000); assert.equal(k.wakes.length, 2); assert.deepEqual([...k.look()], [COIN]);
  assert.equal(k.lane.notYet(COIN, seen), true, "the chain did not answer: it is the same reading");
  k.lane.hint(hint(0.01)); k.look(); assert.equal(k.lane.notYet(COIN, seen), true, "nor in a round in its own time");
  mock.timers.tick(20_000); k.look(); assert.equal(k.lane.notYet(COIN, { ...seen, readAtSec: at() }), false);
  const own = alone(); own.look(); own.look(); assert.equal(own.lane.notYet(COIN, seen), false, "a round in its own time decides as without the lane");
});

test("three hundred holders of one falling coin start one after another, and keep their old places in the minute", async (t) => {
  fakeTime(t);
  const n = 300, zero = Date.now(), fell = zero + 90_000, starts: number[] = [], sold: number[] = [], here: AgentHere[] = [], ends: (() => void)[] = [];
  const price = () => (Date.now() >= fell ? 0.0088 : 0.01), set = (fn: () => void, ms: number) => setTimeout(fn, ms).unref(), clear = (h: unknown) => clearTimeout(h as NodeJS.Timeout);
  for (let i = 0; i < n; i++) {
    let held = [pos({ entrySec: zero / 1000 })];
    const lane = createFastLane({ now: Date.now, setTimer: set, clearTimer: clear, cfg: () => TRENCHER_FAST, liquidityOf: () => 50_000, wake: () => { clock.wakeDecision(); } });
    const clock = createTickClock({ now: Date.now, setTimer: set, clearTimer: clear, fallbackMs: 60_000, inFlight: () => null, onHold: () => {}, command: async () => {}, decided: () => lane.waiting(), regular: async () => {
      const at = Date.now(); lane.round(); starts.push(at);
      await new Promise<void>((r) => { setTimeout(r, 3_000); });
      if (lane.sees(held).length > 0 && price() < 0.009 && !lane.notYet(COIN, { cause: "unpriceable", source: null })) { sold.push(Date.now() - fell); held = []; lane.sees(held); }
      return nextTickDelayMs({ startedAt: lane.countsFrom(at, 60_000), now: Date.now(), tickSeconds: 60 });
    } });
    here.push({ proc: { connected: true, send: (m: unknown) => { lane.hint(m); return true; } }, coins: [COIN] } as unknown as AgentHere);
    clock.start((i * 60_000) / n); ends.push(() => { clock.stop(); lane.stop(); });
  }
  const stop = startFastLane({ env, db: finder({ price }).db, agents: () => here, log: () => {} })!;
  await pass(330_000, 250); stop(); for (const end of ends) end();
  const most = (from: number, to: number) => { const a = new Map<number, number>(); for (const s of starts) if (s >= from && s < to) { const k = Math.floor(s / 1000); a.set(k, (a.get(k) ?? 0) + 1); } return Math.max(...a.values()); };
  const m = [most(zero, fell), most(fell, fell + 80_000), most(fell + 80_000, zero + 330_000)] as const; sold.sort((x, y) => x - y);
  t.diagnostic(`rounds begun in one second: ${m[0]} before, ${m[1]} at most while it falls, ${m[2]} in the minutes after; sold after ${sold[0]! / 1000} s, ${sold[n / 2]! / 1000} s in the middle, ${sold.at(-1)! / 1000} s the last`);
  assert.ok(sold.length === n && m[1] <= 25 && m[2] <= m[0] + 2 && sold.at(-1)! <= 75_000, JSON.stringify([m, sold.at(-1)]));
});

test("time that runs out wakes once, by itself, and never again for the same position", async (t) => {
  fakeTime(t);
  const w = worker({ open: () => [pos({ entrySec: START / 1000 - 1_800 + 100 })], price: () => 0.01, sells: false, everyMs: 300_000 });
  w.clock.start(0); await pass(95_000); assert.equal(w.orders.length, 0); await pass(10_000);
  assert.deepEqual([w.rounds.length, w.orders.length], [2, 1]); assert.ok(w.orders[0]! - START <= 104_100, `${w.orders[0]! - START}`);
  await pass(190_000, 1_000); assert.equal(w.rounds.length, 2); await pass(10_000); assert.equal(w.rounds.length, 3, "the next is the regular one, at its old time"); w.clock.stop(); w.lane.stop();
});

test("while a trade is on its way the round waits for it, and finds nothing left to sell", async (t) => {
  fakeTime(t);
  let land: (() => void) | null = null, flight: Promise<void> | null = null, held = true;
  const w = worker({ open: () => (held ? [pos()] : []), price: () => 0.0088, flight: () => flight, readMs: 10, sells: false });
  held = false; w.clock.start(0); await pass(1_000); held = true; w.lane.sees([pos()]);
  flight = new Promise((ok) => { land = () => { flight = null; ok(); }; });
  const before = w.rounds.length; w.lane.hint(hint(0.0088)); await pass(15_000); assert.equal(w.rounds.length, before, "it waits");
  held = false; land!(); await pass(1_000); assert.deepEqual([w.rounds.length, w.orders.length], [before + 1, 0]);
  w.clock.stop(); w.lane.stop();
});

test("a hint during a round is owed to its end; one about a coin a round no longer found is dropped", async (t) => {
  fakeTime(t);
  let price = 0.01; const w = worker({ open: () => [pos()], price: () => price, sells: false });
  w.clock.start(0); await pass(61_000); assert.equal(w.rounds.length, 2, "one is running"); price = 0.0088; w.lane.hint(hint(price));
  await pass(1_000); assert.equal(w.rounds.length, 2); await pass(2_500); assert.equal(w.rounds.length, 3);
  w.lane.sees([]); w.lane.hint(hint(0.005)); assert.equal(w.lane.waiting(), false); w.clock.stop(); w.lane.stop();
});

test("on the way out nothing is woken: not by a hint, not by a pause that ends, not by the clock of a position", async (t) => {
  fakeTime(t);
  const k = alone(); k.look([pos({ entrySec: Date.now() / 1000 - 1_770 })]); k.lane.hint(hint(0.0088)); k.look([pos({ entrySec: Date.now() / 1000 - 1_770 })]); k.lane.hint(hint(0.0087));
  k.lane.stop(); k.lane.hint(hint(0.005)); await pass(120_000, 1_000);
  assert.deepEqual([k.wakes.length, k.lane.waiting()], [1, false]);
  const w = worker({ open: () => [pos()], price: () => 0.0088 }); w.clock.start(60_000); w.lane.sees([pos()]); w.lane.hint(hint(0.0088)); assert.equal(w.rounds.length, 0, "and not before the first round");
  w.clock.stop(); await pass(120_000, 1_000); assert.equal(w.rounds.length, 0);
});

test("a round that sells leaves the search for a purchase to the next one, and a round without stock prices never buys", async () => {
  const desk = async (price: number, exitsOnly?: (selling: boolean) => boolean) => {
    let looked = 0; const raw = 250n * 10n ** 18n;
    const s = makeTrencher({ cfg: TRENCHER_FAST, swapRouter: OTHER, usdgToken: CASH.USDG as `0x${string}`, candidates: () => { looked++; return []; }, open: () => [pos({ entrySec: Date.now() / 1000 })], liquidityOf: () => 50_000, exitsOnly });
    const snap = { sequencerUp: true, cashUsdg: 0n, holdings: new Map([["CHONK", { token: COIN, rawBalance: raw, valueUsdg: 2_000_000n, priceStale: false }]]), prices: new Map([["CHONK", { price8: BigInt(Math.round(price * 1e8)), stale: false, source: "pool" }]]), pausedTokens: new Set(), staleFeeds: new Set(), perTradeCapUsdg: 5_000_000n, spendHeadroomUsdg: 25_000_000n } as unknown as Snapshot;
    const r = await s.tick(snap);
    return [Array.isArray(r) ? r.length : r.intents.length, looked];
  };
  const woken = (selling: boolean) => selling, noPrices = () => true;
  assert.deepEqual([await desk(0.0088), await desk(0.0088, woken), await desk(0.01, woken), await desk(0.0088, noPrices), await desk(0.01, noPrices)], [[1, 1], [1, 0], [0, 1], [1, 0], [0, 0]]);
});

test("the agent's loop: what the exception for coins may and may not do", () => {
  const src = readFileSync(new URL("./index.ts", import.meta.url), "utf8"), at = (s: string) => { const i = src.indexOf(s); assert.ok(i > 0, s); return i; };
  assert.match(src, /coinsOnly = market\.onlyStockPricesMissing && plan\.kind === "regular" && cfg\.strategy === "trencher";/);
  // No order of an owner's, no entry of any route, no perps.
  assert.match(src, /const drainReads = coinsOnly \? tickBook\.unread\("market"\) :/); assert.match(src, /if \(entry && coinsOnly\) continue;/);
  const end = at("if (coinsOnly) return;"); assert.ok(end > at("const exits = await proposeClassExits();") && end < at("await classGate.entries(") && end < at("await perpLane.runRoute("));
  // Never sold for having no price while prices as such are missing.
  assert.match(src, /unpriceable: \(\) => \(coinsOnly \? new Set<string>\(\) : lastUnpricedSymbols\),/);
  // Only a round's first word from a coin leaves the review out, and a sale on one moment's reading waits for a second.
  assert.match(src, /\(\{ sellFirst, fresh: freshCoins \} = plan\.kind === "regular" && fastLane \? fastLane\.round\(\) : /); assert.match(src, /if \(cfg\.workerWallet !== "perps" && [^\n]+ && !sellFirst\) \{/);
  assert.match(src, /notYet: \(pos, seen\) => fastLane\?\.notYet\(pos\.token, \{ \.\.\.seen, readAtSec: refusedReadAt\.get\(pos\.symbol\) \}\) \?\? false,/); assert.match(src, /startedAt: fastLane\?\.countsFrom\(startedAt, /);
  assert.ok(at("trenchOpen().then(fastLane.sees") > at("strategy.carriedOut?.(intent, facts?.status ?? null);"));
  // Off without the finder, and gone with the signal to leave.
  assert.match(src, /const fastLane = finderOn\(process\.env\) \? createFastLane\(/); assert.match(src, /tickClock\.stop\(\);\s*fastLane\?\.stop\(\);/);
});
