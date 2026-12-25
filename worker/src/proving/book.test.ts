/** The arithmetic of a pool, what each way buys, when it sells, and where that leaves it (market.ts, ways.ts, book.ts). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { atLook, dayRows, isoDay, learn, resultOf, type Fact, type Trade } from "./book";
import type { Trees } from "./learner";
import { bought, brought, depthOf, History, leaves, namedLikeACoin, priceOf, sold, type Coin, type Look, type Seen } from "./market";
import { dayOf, RULES, timeOf, wayId, type Rule, type WayKey } from "./rules";
import { grown, pick } from "./ways";

const N = 7_000_002; // a long look
const rule = (key: WayKey): Rule => RULES.find((r) => r.key === key)!;
/** A program that expects nothing of anybody, and one that expects much. */
const says = (x: number): Trees => ({ base: x, rate: 1, trees: [[[0]]] });
const coin = (id: number, over: Partial<Coin> = {}): Coin => ({ id, pool: `0x${String(id).padStart(40, "a")}`, token: `0x${String(id).padStart(40, "b")}`, cashFirst: id % 2 === 0, weth: false, fee: 3_000, part: 1, born: timeOf(N) - 30 * 86_400, supply: 1e27, ...over });
/** A dollar pool at a price (dollars for a whole coin of 18 digits), so many dollars deep, with so much earned on either side. */
const at = (c: Coin, price: number, depth: number, earned = 0): Seen => {
  const raw = price * 1e-18 / 1e-6, root = c.cashFirst ? 1 / Math.sqrt(raw) : Math.sqrt(raw), L = c.cashFirst ? (depth * 1e6) * root : (depth * 1e6) / root;
  const cash = (earned * 1e6 * c.fee) / 1e6 / L, coins = (earned / price * 1e18 * c.fee) / 1e6 / L;
  return c.cashFirst ? [root, L, cash, coins] : [root, L, coins, cash];
};
const look = (n: number, seen: [Coin, Seen][], gas = 0.018): Look => ({ n, block: n * 2_400, at: timeOf(n), ether: 1_600, gas, seen: new Map(seen.map(([c, s]) => [c.id, s])) });
const near = (a: number | null, b: number, by = 1e-6) => assert.ok(a !== null && Math.abs(a - b) <= by, `${a} is not ${b}`);

test("a pool reads the same whichever side the cash is on", () => {
  for (const c of [coin(1), coin(2)]) {
    const l = look(N, [[c, at(c, 0.002, 50_000)]]);
    near(priceOf(l, c)! * 1e18, 0.002, 1e-9);
    near(depthOf(l, c), 50_000, 1e-3);
    // $25 into $50,000 and out again: the pool's fee twice, and a tenth of a percent for the size of it.
    near(sold(l, c, bought(l, c, 25)) / 25 - 1, -0.007, 0.0001);
  }
});
test("no liquidity, nothing back; and a coin nobody can buy is not bought", () => {
  const c = coin(1), full = look(N, [[c, at(c, 1, 50_000)]]), empty = look(N + 1, [[c, [1e-6, 0, 0, 0]]]), h = new History([full, empty]);
  assert.equal(sold(empty, c, bought(full, c, 25)), 0);
  near(brought(h, c, N, N + 1, 25), -1 - 0.036 / 25);
  assert.equal(brought(h, c, N + 1, N, 25), null);
});
test("sold at the first look that says so; a missed look says nothing; after its time the next look there is ends it", () => {
  const c = coin(1), out = rule("trencher").out, h = (prices: (number | null)[], depths: number[] = []) => new History(prices.flatMap((p, k) => (p === null ? [] : [look(N + k, [[c, at(c, p, depths[k] ?? 50_000)]])])));
  const when = (x: History, upTo = N + 60) => leaves(x, c, N, out, upTo);
  assert.deepEqual(when(h([1, 1.1, 1.21, 0.5])), { look: N + 2, why: "up" });
  assert.deepEqual(when(h([1, 0.95, 0.89])), { look: N + 2, why: "down" });
  assert.deepEqual(when(h([1, 1.3], [50_000, 24_000])), { look: N + 1, why: "drained" });
  assert.deepEqual(when(h([1, null, null, 1.05, 1.3])), { look: N + 4, why: "up" });
  assert.equal(when(h([1, 1, 1, 1, 1, 1, 1, 1])), null, "seven looks are not half an hour");
  assert.deepEqual(when(h([1, 1, 1, 1, 1, 1, 1, 1, null, null, 1])), { look: N + 10, why: "time" });
  assert.equal(when(h([1, 1, 1.3]), N + 1), null, "what comes later is not known yet");
});
test("what was traded is read off what the pool earned, all of it when the pool is younger than the time asked about", () => {
  const c = coin(1), old = new History([look(N - 15, [[c, at(c, 1, 50_000, 1_000)]]), look(N - 6, [[c, at(c, 1, 50_000, 6_000)]]), look(N, [[c, at(c, 1, 50_000, 31_000)]])]);
  near(old.traded(c, N, 3_600).buys, 30_000, 1);
  near(old.traded(c, N, 1_440).sells, 25_000, 1);
  near(old.traded({ ...c, born: timeOf(N - 14) }, N, 3_600).buys, 31_000, 1);
  assert.equal(old.tradedLately(c, N, 86_400), true);
  assert.equal(new History([look(N - 6, [[c, at(c, 1, 50_000, 5)]]), look(N, [[c, at(c, 1, 50_000, 5)]])]).tradedLately(c, N, 86_400), false);
});
test("dollars, shares and wrapped ether are no coins", () => {
  for (const [s, n] of [["USDe", "Ethena USDe"], ["syrupUSDG", "Syrup"], ["cbBTC", "Coinbase Wrapped BTC"], ["WETH", "Wrapped Ether"], ["GME", "GameStop • Robinhood Token"], ["PAXG", "Paxos Gold"]]) assert.equal(namedLikeACoin(s!, n!), false, s);
  for (const [s, n] of [["CHUMP", "Chump"], ["BUSDRIVER", "The Bus Driver"], ["ETHAN", "Ethan"], ["", ""]]) assert.equal(namedLikeACoin(s!, n!), true, s);
});

/** Six grown-up coins, one of them (id 1) busy and hot; the others are traded, but little. `now` changes one of them at the last look. */
function market(now: (c: Coin) => { price?: number; depth?: number; earned?: number } = () => ({}), coins = [1, 2, 3, 4, 5, 6].map((i) => coin(i))) {
  const h = new History(), of = (c: Coin, k: number) => {
    const x = k === 0 ? now(c) : {}, busy = c.id === 1 ? 400 : 4;
    return at(c, x.price ?? 1 + ((k * c.id) % 7) / 1_000, x.depth ?? 20_000 + 10_000 * c.id, x.earned ?? (3_000 - k) * busy);
  };
  for (let k = 366; k >= 0; k--) h.add(look(N - 3 * k, coins.map((c) => [c, of(c, 3 * k)])));
  for (let k = 74; k >= 0; k--) if (k % 3) h.add(look(N - k, coins.map((c) => [c, of(c, k)])));
  return { history: h, coins, look: h.at(N)!, trees: says(0) };
}

test("the grown-up coins: three days old, deep, seen an hour ago, and traded in the last two days", () => {
  const m = market((c) => (c.id === 5 ? { depth: 24_000 } : {}));
  m.coins[2] = { ...m.coins[2]!, born: timeOf(N) - 2 * 86_400 };
  m.coins[3] = { ...m.coins[3]!, born: null };
  assert.deepEqual(grown(m).map((c) => c.id), [1, 2, 6]);
});
test("a coin that is only ever bought is none that could be bought: it may be one that cannot be sold", () => {
  const m = market(), cash = (c: Coin) => (c.cashFirst ? 2 : 3);
  for (const n of m.history.numbers()) { const l = m.history.at(n)!, seen = new Map(l.seen); for (const c of m.coins.slice(0, 2)) { const s = [...seen.get(c.id)!] as [number, number, number, number]; s[5 - cash(c)] = 7; seen.set(c.id, s); } m.history.add({ ...l, seen }); }
  assert.deepEqual(grown({ ...m, look: m.history.at(N)! }).map((c) => c.id), [3, 4, 5, 6]);
});
test("the hunt takes the hottest coin that passes its checks; with the savings one that costs little to trade, and only then", () => {
  const both = (c: Coin) => (c.id === 6 ? { earned: 3_000 * 4 + 130_000 } : {});
  const m = market(both);
  // Coin 1 trades $6,000 in an hour and $144,000 a day; coin 6 traded $130,000 at the last look.
  assert.equal(pick(rule("trencher"), m, new Set(), 0)!.coin.id, 6);
  assert.equal(pick(rule("trencher"), m, new Set([m.coins[5]!.token]), 0)!.coin.id, 1, "it does not buy twice what it holds");
  assert.deepEqual(pick(rule("trencher"), m, new Set(), 0)!.could.map((c) => c.id).sort(), [1, 2, 3, 4, 5, 6], "a flipper chooses among all grown-up coins");
  assert.equal(pick(rule("trencher-thrift"), m, new Set(), 0)!.coin.id, 6, "the deeper of two at the same fee");
  const dear = market(both, [1, 2, 3, 4, 5, 6].map((i) => coin(i, { fee: 10_000 })));
  assert.equal(pick(rule("trencher"), dear, new Set(), 0)!.coin.id, 6);
  assert.equal(pick(rule("trencher-thrift"), dear, new Set(), 0), null, "one percent is too much");
  assert.equal(pick(rule("trencher-thrift"), m, new Set(), 2), null, "twice a day");
  assert.equal(pick(rule("trencher-thrift"), { ...m, look: { ...m.look, gas: 0.03 } }, new Set(), 0), null, "the network takes too much of $2.50");
});
test("the sharp fall takes the coin that fell most, and none that fell slowly", () => {
  const fell = (to: Record<number, number>) => market((c) => (to[c.id] ? { price: to[c.id]! } : {}));
  assert.equal(pick(rule("sharp-fall"), fell({ 2: 0.79, 4: 0.7 }), new Set(), 0)!.coin.id, 4);
  assert.equal(pick(rule("sharp-fall"), fell({ 2: 0.82 }), new Set(), 0), null);
  const slow = fell({ 2: 0.78 });
  slow.history.add(look(N - 3, slow.coins.map((c) => [c, at(c, c.id === 2 ? 0.8 : 1, 50_000, 11_000)])));
  assert.equal(pick(rule("sharp-fall"), slow, new Set(), 0), null, "it has all but stopped");
  assert.equal(pick(rule("sharp-fall"), { ...fell({ 4: 0.7 }), look: { ...fell({ 4: 0.7 }).look, gas: 0.2 } }, new Set(), 0), null, "a dear network");
});
test("the learning program buys what it expects most of, at its bar and above", () => {
  const m = market();
  assert.equal(pick(rule("learner"), { ...m, trees: says(0.036) }, new Set(), 0), null);
  assert.ok(pick(rule("learner"), { ...m, trees: says(0.0367) }, new Set(), 0));
  // One tree that likes deep pools.
  const deep: Trees = { base: 0, rate: 1, trees: [[[0, 65_000], [0], [0.1]]] };
  assert.equal(pick(rule("learner"), { ...m, trees: deep }, new Set(), 0)!.coin.id, 5);
});
/** The same market, so many long looks later. */
const later = (m: ReturnType<typeof market>, k: number) => { const h = new History(m.history.numbers().map((n) => ({ ...m.history.at(n)!, n: n + 3 * k }))); return { ...m, history: h, look: h.at(N + 3 * k)! }; };
test("the coin-flip buys at about one look in forty, always the same coin at the same look", () => {
  const m = market(), all = Array.from({ length: 200 }, (_, k) => pick(rule("coin-flip"), later(m, k), new Set(), 0)?.coin.id), buys = all.filter(Boolean).length;
  assert.ok(buys >= 1 && buys <= 14, `${buys} of 200`);
  const k = all.findIndex(Boolean);
  assert.equal(pick(rule("coin-flip"), later(m, k), new Set(), 0)!.coin.id, all[k]);
});

/** One way through some looks in which nothing but the clock moves. Sales bring what our own arithmetic says. */
function run(key: WayKey, looks: number, start = market(), price: (n: number, c: Coin) => number = () => 1) {
  const r = rule(key), way = wayId(r), trades: Trade[] = [], h = start.history;
  for (let n = N; n <= N + looks; n++) {
    if (n > N) h.add(look(n, start.coins.map((c) => [c, at(c, price(n, c) + ((n * c.id) % 7) / 1_000, 60_000, (3_000 + n - N) * (c.id === 1 ? 400 : 4))])));
    const did = atLook(r, way, trades, { ...start, look: h.at(n)! });
    for (const f of did.facts) {
      const t = trades.find((x) => x.no === f.no)!;
      learn(t, f);
      if ("outBlock" in f) learn(t, { way, no: t.no, back: "0", result: brought(h, start.coins.find((c) => c.id === t.coin)!, t.look, f.out, t.stake)! });
    }
    if (did.bought) { did.bought.got = "1"; trades.push(did.bought); }
  }
  return { r, way, trades, h };
}
test("never more at once than it may hold, nor more in a day than it may buy, and each sale after its time", () => {
  const m = run("trencher-thrift", 400);
  assert.equal(m.trades.filter((t) => t.look < N + 360).length, 2, "two in the first 24 hours");
  assert.ok(m.trades.length > 2 && m.trades[2]!.look === N + 360, "and the next one a day after the first");
  assert.deepEqual([...new Set(m.trades.filter((t) => t.out).map((t) => t.out! - t.look))], [8]);
  const wild = run("trencher", 60);
  for (let n = N; n <= N + 60; n++) assert.ok(wild.trades.filter((t) => t.look <= n && (t.out === null || t.out > n)).length <= 3);
  assert.equal(wild.trades.length, 1 + Math.floor(60 / 8), "one coin passes its checks here, and it is bought again once it is sold");
});
test("a way whose money is out or gone buys nothing", () => {
  const m = market(), r = rule("coin-flip"), way = wayId(r), k = Array.from({ length: 400 }, (_, i) => i).find((i) => pick(r, later(m, i), new Set(), 0))!, scene = later(m, k);
  const row = (no: number, over: Partial<Trade>): Trade => ({ way, no, look: N - 1_000 + no, block: 1, coin: 1, token: "0x1", stake: 25, paid: "1", could: [1], got: "1", gone: false, out: N - 900, outBlock: 1, why: "time", unit: 1, gas: 0, back: "0", result: -1, calc: -1, others: [0], ...over });
  const buys = (many: number, over: Partial<Trade> = {}) => atLook(r, way, Array.from({ length: many }, (_, no) => row(no, over)), scene).bought !== null;
  assert.equal(buys(0), true);
  assert.equal(buys(3), true, "$25 are left");
  assert.equal(buys(4), false, "nothing is left");
  assert.equal(buys(4, { gone: true }), true, "a purchase nobody filled never was one");
  assert.equal(buys(4, { result: null, back: null }), false, "what came back is not known yet");
});
test("each coin that could have been bought is followed to its own way out, the empty ones too", () => {
  const start = market(), m = run("trencher", 8, start, (_, c) => (c.id === 3 ? 0.4 : 1)), t = m.trades[0]!;
  assert.deepEqual(t.could, [1, 2, 3, 4, 5, 6]);
  assert.equal(t.others!.length, 6);
  assert.ok(t.others![2]! < -0.55, "the third one fell, and that counts");
  near(t.calc, t.others![0]!, 1e-9);
});
test("a fact is written once", () => {
  const t = { got: null, gone: false, out: null, result: null, calc: null } as unknown as Trade, id = { way: "x", no: 0 };
  const twice: [Fact, Fact][] = [[{ ...id, got: "5" }, { ...id, got: "6" }], [{ ...id, out: 9, outBlock: 90, why: "up", unit: 1, gas: 2 }, { ...id, out: 10, outBlock: 91, why: "down", unit: 3, gas: 4 }], [{ ...id, back: "7", result: 0.1 }, { ...id, back: "8", result: 0.9 }], [{ ...id, calc: 0.2, others: [1] }, { ...id, calc: 0.3, others: [2] }]];
  for (const [a, b] of twice) { learn(t, a); learn(t, b); }
  learn(t, { ...id, gone: true });
  assert.deepEqual([t.got, t.out, t.outBlock, t.why, t.gas, t.back, t.result, t.calc, t.others, t.gone], ["5", 9, 90, "up", 2, "7", 0.1, 0.2, [1], false]);
});
test("a refused sale is worth nothing, and the network is paid all the same", () => near(resultOf({ stake: 2.5, gas: 0.036, unit: 1e-6 }, 0n), -1 - 0.0144));

test("where a way stands at the end of its days, and what the gate said on the seventh", () => {
  const r = rule("sharp-fall"), way = wayId(r), d0 = 20_000, look0 = (d0 * 86_400) / 240;
  const trades = Array.from({ length: 16 }, (_, no): Trade => ({ way, no, look: look0 + no * 180, block: 1, coin: 1, token: "0x1", stake: 25, paid: "1", could: [1, 2], got: "1", gone: no === 3, out: look0 + no * 180 + 60, outBlock: 1, why: "time", unit: 1, gas: 0, back: "0", result: no % 2 ? 0.1 : -0.05, calc: no % 2 ? 0.1 : -0.05, others: [-0.02, 0.01] }));
  const rows = dayRows(r, way, trades, Array.from({ length: 9 }, (_, k) => d0 + k), d0, 5);
  assert.deepEqual(rows.map((x) => x.trades), [2, 3, 5, 7, 9, 11, 13, 15, 15], "the one nobody filled does not count");
  assert.equal(rows[0]!.dollars, 101.25);
  near(rows.at(-1)!.dollars, 100 + 25 * (7 * 0.1 - 8 * 0.05), 0.001);
  assert.deepEqual(rows.map((x) => x.gate?.asked ?? null), [null, null, null, null, null, null, null, isoDay(d0 + 7), null]);
  const g = rows[7]!.gate!;
  assert.deepEqual([g.may, g.long, g.rest.dollars], [false, { ok: false, days: 7, trades: 13 }, Math.round(25 * (0.1 * 3 - 0.05 * 7) * 100) / 100]);
  assert.ok(rows.every((x) => x.low <= x.mid && x.mid <= x.high));
  assert.equal(rows.at(-1)!.ahead, 1_000, "no flipper could make that of these");
  assert.equal(dayOf(look0), d0);
});
test("before the first purchase is over nobody is ahead of anybody", () => {
  const r = rule("trencher"), row = dayRows(r, wayId(r), [], [20_000], 20_000, 5)[0]!;
  assert.deepEqual([row.trades, row.dollars, row.ahead, row.middle, row.low, row.mid, row.high, row.gate], [0, 100, null, null, 100, 100, 100, null]);
});
test("a flipper has a hundred dollars as well, and buys no more when less than one stake is left", () => {
  const r = rule("coin-flip"), way = wayId(r), d0 = 20_000, look0 = (d0 * 86_400) / 240;
  const trades = Array.from({ length: 20 }, (_, no): Trade => ({ way, no, look: look0 + no * 20, block: 1, coin: 1, token: "0x1", stake: 25, paid: "1", could: [1], got: "1", gone: false, out: look0 + no * 20 + 15, outBlock: 1, why: "time", unit: 1, gas: 0, back: "0", result: 0, calc: 0, others: [-0.9] }));
  const [row] = dayRows(r, way, trades, [d0 + 1], d0, 5);
  // Four times 90 % of $25 is $90, and with $10 left nothing more is bought.
  assert.deepEqual([row!.low, row!.mid, row!.high, row!.dollars, row!.ahead], [10, 10, 10, 100, 1_000]);
});
