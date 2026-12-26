/**
 * WHEN THE DAY HAS NO ROOM FOR EVERY LEG, WHO GOES WITHOUT?
 *
 * It was always the same ones. On the limits a first permission carries — 10
 * USDG a trade, 50 a day — a round of 25 fits twice, and live the day is a
 * trailing 24 hours: the room comes back in pieces, as yesterday's orders age
 * out one by one. The legs were asked in the token registry's order, so the
 * first one took nearly every piece, cut smaller each day, and parking idle
 * cash took what was left before the others could use it. Replayed over July to
 * December 2026, a basket the screen calls equal put 77% into NVDA, 18% into
 * TSLA and 5% into QQQ.
 *
 * NO SINGLE TICK WAS WRONG, which is why the tick tests next door all passed.
 * So most of these live through days: one check a minute, and every proposal
 * put to the real checkPolicy with a true trailing-24-hour count. A refusal
 * fails the test wherever it happens.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { runBacktest, type Bar } from "../backtest";
import { entryGatesOf } from "../entry-gates";
import { checkPolicy, type AgentLimits } from "../policy";
import { renderWhy } from "./reasons";
import { steadyBasketTick, type SteadyBasketConfig } from "./steady-basket";
import { opsHeadroomOf, takeTick, type Snapshot, type Tick } from "./types";

const addr = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as `0x${string}`;
const USDG = addr(1);
const ROUTER = addr(2);
const VAULT = addr(3);
const NAMES = ["NVDA", "TSLA", "QQQ", "AAPL", "MSFT", "AMZN", "META", "AMD", "COIN", "SPY"];
const tokenOf = (symbol: string) => addr(100 + NAMES.indexOf(symbol));

const U = (v: number) => BigInt(Math.round(v * 1e6));
const DAY = 86_400;
/** Midnight UTC, so a day here is the day the turns are taken by. */
const START = Date.UTC(2026, 6, 6) / 1000;

const cfg = (n: number, over: Partial<SteadyBasketConfig> = {}): SteadyBasketConfig => ({
  legs: NAMES.slice(0, n).map((symbol) => ({ symbol, token: tokenOf(symbol), weightBps: Math.floor(10_000 / n) })),
  buyPerTickUsdg: U(25),
  idleFloorUsdg: U(50),
  swapRouter: ROUTER,
  vault: VAULT,
  usdg: USDG,
  ...over,
});

const snap = (over: Partial<Snapshot> = {}): Snapshot => ({
  cashUsdg: U(900),
  vaultUsdg: 0n,
  holdings: new Map(),
  prices: new Map(),
  pausedTokens: new Set(),
  staleFeeds: new Set(),
  sequencerUp: true,
  spendHeadroomUsdg: U(50),
  dailyCapUsdg: U(50),
  perTradeCapUsdg: U(10),
  opsHeadroom: 24,
  nowSec: START,
  ...over,
});

const symbolOf = (token: string) => NAMES.find((s) => tokenOf(s) === token) ?? token;
/** What a tick buys, in order: [symbol, amount]. */
const buys = (t: Tick) =>
  t.intents.flatMap((i) => (i.kind === "swap" && i.sellToken === USDG ? [[symbolOf(i.buyToken), i.sellAmountRaw] as const] : []));
const parked = (t: Tick) => t.intents.reduce((sum, i) => sum + (i.kind === "vault-deposit" ? i.amountUsdg : 0n), 0n);

interface Life {
  days: number;
  legs?: number;
  perTrade: number;
  daily: number;
  ops: number;
  cash?: number;
  /** Is this leg's price too old to buy on, this many seconds in? */
  shut?: (symbol: string, sec: number) => boolean;
}

/** Live through some days: the tick, the wall, and a day that is the last 24 hours. */
function live(o: Life) {
  const c = cfg(o.legs ?? 3);
  const limits: AgentLimits = {
    perTradeUsdg: U(o.perTrade),
    dailyUsdg: U(o.daily),
    maxOpsPerDay: o.ops,
    maxDrawdownBps: 10_000,
    expiresAt: START + 1_000 * DAY,
    allowedTargets: [ROUTER, VAULT],
    allowedAssets: [USDG, ...c.legs.map((l) => l.token)],
    cashToken: USDG,
  };
  let cash = U(o.cash ?? 20_000);
  let vault = 0n;
  const done: { at: number; usdg: bigint; symbol: string | null }[] = [];
  let first = 0; // the oldest order still inside the last 24 hours
  // A check takes a little longer than a minute and orders land seconds apart,
  // which is what makes the room come back in pieces.
  for (let at = START, n = 0; at < START + o.days * DAY; at += 60 + (n % 4), n += 1) {
    while (first < done.length && done[first]!.at <= at - DAY) first += 1;
    const today = done.slice(first);
    let spent = today.reduce((sum, d) => sum + d.usdg, 0n);
    let ops = today.length;
    const t = takeTick(
      steadyBasketTick(
        c,
        snap({
          nowSec: at,
          cashUsdg: cash,
          vaultUsdg: vault,
          staleFeeds: new Set(c.legs.map((l) => l.symbol).filter((s) => o.shut?.(s, at - START))),
          perTradeCapUsdg: limits.perTradeUsdg,
          dailyCapUsdg: limits.dailyUsdg,
          spendHeadroomUsdg: limits.dailyUsdg > spent ? limits.dailyUsdg - spent : 0n,
          opsHeadroom: opsHeadroomOf(o.ops, ops),
        }),
      ),
    );
    assert.equal(t.why.length, t.intents.length, "every intent has its reason beside it");
    t.intents.forEach((intent, k) => {
      const verdict = checkPolicy(intent, limits, {
        spentTodayUsdg: spent,
        opsToday: ops,
        highWaterMarkUsdg: 0n,
        equityUsdg: 0n,
        nowSec: at,
      });
      assert.ok(verdict.ok, `${((at - START) / DAY).toFixed(2)} days in: ${verdict.ok ? "" : `${verdict.rule}, ${verdict.detail}`}`);
      if (intent.kind !== "swap" && intent.kind !== "vault-deposit") throw new Error(`nothing here should propose ${intent.kind}`);
      const usdg = intent.kind === "swap" ? intent.notionalUsdg : intent.amountUsdg;
      cash -= usdg;
      if (intent.kind === "vault-deposit") vault += usdg;
      spent += usdg;
      ops += 1;
      done.push({ at: at + 4 * (k + 1), usdg, symbol: intent.kind === "swap" ? symbolOf(intent.buyToken) : null });
    });
  }
  const orders = done.filter((d) => d.symbol !== null);
  const total = orders.reduce((sum, d) => sum + d.usdg, 0n);
  /** Each leg's part of the money, in percent. */
  const share = c.legs.map(
    (l) => Number((orders.filter((d) => d.symbol === l.symbol).reduce((sum, d) => sum + d.usdg, 0n) * 10_000n) / total) / 100,
  );
  return { orders, total, share, vault };
}

const between = (share: number[], low: number, high: number) =>
  assert.ok(share.every((s) => s >= low && s <= high), `each leg's part of the money, in percent: ${share.join(", ")}`);

describe("an equal basket gets equal money", () => {
  it("ON THE LIMITS A FIRST PERMISSION CARRIES, where a day holds two rounds", () => {
    const r = live({ days: 27, perTrade: 10, daily: 50, ops: 24 });
    between(r.share, 32, 35);
    assert.ok(r.total >= U(50 * 26), "and the day's money still all goes to work");
    // Every order costs the same gas, so a day of slivers is a day of gas.
    assert.ok(r.orders.every((d) => d.usdg >= U(5)), "no order is cut below five dollars");
    const waits = r.orders.slice(1).map((d, i) => d.at - r.orders[i]!.at);
    assert.ok(Math.max(...waits) <= DAY + 120, "and nothing waits longer than the day takes to come back");
  });

  it("where the COUNT runs out before the money", () => {
    const r = live({ days: 27, perTrade: 10, daily: 50, ops: 2 });
    between(r.share, 30, 37);
    assert.equal(r.vault, 0n, "two trades a day are for buying, not for parking");
  });

  it("where the whole day is smaller than one part", () => {
    const r = live({ days: 27, perTrade: 1, daily: 1, ops: 24 });
    between(r.share, 30, 37);
    assert.ok(r.orders.every((d) => d.usdg === U(1)), "the day's one dollar goes out whole");
  });

  it("with more legs than the day has money for, once each has had its turns", () => {
    const r = live({ days: 100, legs: 10, perTrade: 5, daily: 10, ops: 24 });
    between(r.share, 8, 12);
  });

  it("AND A LEG THAT IS SHUT misses its own turns, never somebody else's", () => {
    const r = live({ days: 27, perTrade: 10, daily: 50, ops: 24, shut: (s) => s === "TSLA" });
    assert.equal(r.share[1], 0);
    between([r.share[0]!, r.share[2]!], 47, 53);
    assert.ok(r.total >= U(16 * 26), "two parts of a round a day, at least");
  });
});

describe("who goes first", () => {
  const firstOn = (n: number, day: number) => buys(steadyBasketTick(cfg(n), snap({ nowSec: START + day * DAY })))[0]![0];

  it("each leg as often as the others", () => {
    for (const n of [2, 3, 5, 7, 10]) {
      const count = new Map<string, number>();
      for (let day = 0; day < n * n; day += 1) count.set(firstOn(n, day), (count.get(firstOn(n, day)) ?? 0) + 1);
      assert.deepEqual([...count.values()], Array.from({ length: n }, () => n), `${n} legs over ${n * n} days`);
    }
  });

  it("and never the same one two days running, whatever the size of the basket", () => {
    for (let n = 2; n <= NAMES.length; n += 1) {
      for (let day = 0; day < 60; day += 1) assert.notEqual(firstOn(n, day + 1), firstOn(n, day), `${n} legs, day ${day}`);
    }
  });

  it("and seven legs do not each own a day of the week", () => {
    const saturdays = new Set(Array.from({ length: 7 }, (_, week) => firstOn(7, 5 + 7 * week)));
    assert.equal(saturdays.size, 7);
  });

  it("the others follow in the basket's order, and nobody is asked twice", () => {
    for (let day = 0; day < 9; day += 1) {
      const order = buys(steadyBasketTick(cfg(3), snap({ nowSec: START + day * DAY, spendHeadroomUsdg: U(500) }))).map(([s]) => s);
      assert.ok(["NVDA,TSLA,QQQ", "TSLA,QQQ,NVDA", "QQQ,NVDA,TSLA"].includes(order.join()), order.join());
    }
  });

  it("NEVER BY WHAT IS HELD: a coin on its way to zero does not collect every buy", () => {
    const book = (nvda: number): Snapshot["holdings"] =>
      new Map(NAMES.slice(0, 3).map((s) => [s, { token: tokenOf(s), rawBalance: 1n, valueUsdg: U(s === "NVDA" ? nvda : 400), priceStale: false, costUsdg: U(400) }]));
    for (let day = 0; day < 9; day += 1) {
      const at = { nowSec: START + day * DAY, spendHeadroomUsdg: U(8.4) };
      const even = buys(steadyBasketTick(cfg(3), snap({ ...at, holdings: book(400) })));
      assert.equal(even.length, 1, "room for one");
      assert.deepEqual(buys(steadyBasketTick(cfg(3), snap({ ...at, holdings: book(0.01) }))), even);
    }
  });

  it("A LEG REFUSED TODAY GOES LAST, and is still asked", () => {
    const order = (refused: string[], over: Partial<Snapshot> = {}) =>
      buys(steadyBasketTick(cfg(3), snap({ refusedToday: new Set(refused.map((s) => tokenOf(s).toLowerCase())), ...over }))).map(([s]) => s);
    const plain = order([]);
    assert.equal(plain.length, 3);
    for (const [i, name] of plain.entries()) {
      assert.deepEqual(order([name!]), [...plain.slice(0, i), ...plain.slice(i + 1), name], `${name} refused`);
    }
    assert.deepEqual(order(plain as string[]), plain, "all of them refused is the ordinary order");
    // With room for one, it goes to a leg that can be bought.
    assert.deepEqual(order([plain[0]!], { spendHeadroomUsdg: U(9) }), [plain[1]]);
  });

  it("without a clock there are no turns, only the basket's own order", () => {
    assert.deepEqual(buys(steadyBasketTick(cfg(3), snap({ nowSec: undefined }))).map(([s]) => s), ["NVDA", "TSLA", "QQQ"]);
  });
});

describe("a part is bought whole, or cut by half at most, or not yet", () => {
  // Three legs of 25: a part is 8.3325.
  const at = (room: number, over: Partial<Snapshot> = {}) => steadyBasketTick(cfg(3), snap({ spendHeadroomUsdg: U(room), ...over }));
  const amounts = (t: Tick) => buys(t).map(([, usdg]) => usdg);

  it("what is left goes to the next in line while it is five dollars or more", () => {
    assert.deepEqual(amounts(at(25)), [U(8.3325), U(8.3325), U(8.3325)]);
    assert.deepEqual(amounts(at(22)), [U(8.3325), U(8.3325), U(5.335)]);
    assert.deepEqual(amounts(at(21)), [U(8.3325), U(8.3325)], "4.335 is left for the third, and it waits for more");
    assert.deepEqual(amounts(at(5)), [U(5)]);
  });

  it("LESS THAN THAT IS NOT BOUGHT, and the tick says so without naming the figure", () => {
    const t = at(4.99);
    assert.deepEqual(t.intents, []);
    assert.deepEqual(t.idle, { code: "budget-spent", capRaw: U(25), waits: true });
    for (const who of ["owner", "public"] as const) {
      const said = renderWhy(t.idle!, who);
      assert.match(said, /too little of today's buying budget is left/);
      // One sentence for every amount: the owner is told once per change of it.
      assert.equal(said, renderWhy(at(1.23).idle!, who));
    }
    // Spent is still said as spent.
    assert.deepEqual(at(0).idle, { code: "budget-spent", capRaw: U(25) });
    assert.match(renderWhy(at(0).idle!), /today's buying budget is spent/);
  });

  it("a larger part may lose half", () => {
    const big = (room: number) => amounts(steadyBasketTick(cfg(3, { buyPerTickUsdg: U(120) }), snap({ spendHeadroomUsdg: U(room), dailyCapUsdg: U(500), perTradeCapUsdg: U(40) })));
    assert.deepEqual(big(19.99), [], "a part is 39.996");
    assert.deepEqual(big(20), [U(20)]);
  });

  it("A PART SMALLER THAN FIVE GOES OUT WHOLE, so a small owner is not made to wait for five", () => {
    const small = (room: number) => amounts(steadyBasketTick(cfg(3, { buyPerTickUsdg: U(6) }), snap({ spendHeadroomUsdg: U(room) })));
    assert.deepEqual(small(1.9), [], "a part is 1.9998");
    assert.deepEqual(small(2), [U(1.9998)]);
  });

  it("AND THE REASON DOES NOT CHANGE WITH THE FEEDS, or each stale hour is a new post", () => {
    const shut = { staleFeeds: new Set(NAMES) };
    assert.deepEqual(at(0.005, shut).idle, at(0.005).idle);
    assert.deepEqual(at(0.005, shut).idle, { code: "budget-spent", capRaw: U(25), waits: true });
    // With room for an order the feeds are the reason, as before.
    assert.equal(at(5, shut).idle?.code, "all-legs-stale");
    // A basket the key can sell nothing of is locked, whatever is left of the day.
    const none = entryGatesOf({ allowedAssets: [USDG, ...cfg(3).legs.map((l) => l.token)], sellableAssets: [USDG] });
    assert.equal(at(0.005, { entryGates: none }).idle?.code, "legs-locked");
  });

  it("AND NOBODY JUMPS THE QUEUE, or a small leg would take every piece that came back", () => {
    const uneven = cfg(2, { buyPerTickUsdg: U(10) });
    const legs = [{ ...uneven.legs[0]!, weightBps: 8_000 }, { ...uneven.legs[1]!, weightBps: 2_000 }];
    // Eight dollars and two, with four left, on a day that starts with the eight.
    const t = steadyBasketTick({ ...uneven, legs }, snap({ nowSec: undefined, spendHeadroomUsdg: U(4) }));
    assert.deepEqual(t.intents, []);
    assert.equal(t.idle?.code === "budget-spent" && t.idle.waits, true);
  });

  it("NEVER WAITS FOR MORE THAN THE DAY CAN GIVE", () => {
    // Two dollars a day against a part of 8.33: the two dollars are the part.
    assert.deepEqual(amounts(at(2, { dailyCapUsdg: U(2) })), [U(2)]);
    // A day of 95 is one part of 66.66 and 28.34 beside it. Half a part is
    // 33.33, which nothing would ever have made of those 28.34.
    const day95 = (room: number, dailyCapUsdg = U(95)) =>
      amounts(steadyBasketTick(cfg(3, { buyPerTickUsdg: U(200) }), snap({ spendHeadroomUsdg: U(room), dailyCapUsdg, perTradeCapUsdg: U(100) })));
    assert.deepEqual(day95(95), [U(66.66), U(28.34)]);
    assert.deepEqual(day95(28.34), [U(28.34)]);
    assert.deepEqual(day95(28.33), [], "but not finer than that");
    // Where the day holds whole parts and only crumbs beside them, half a part stays the line.
    assert.deepEqual(day95(33.32, U(200)), []);
    assert.deepEqual(day95(33.33, U(200)), [U(33.33)]);
    // And not at all where the day's cap was never read.
    assert.deepEqual(amounts(at(1, { dailyCapUsdg: undefined })), [U(1)]);
  });

  it("counts the TRADES left the same way", () => {
    assert.equal(buys(at(50, { opsHeadroom: 2 })).length, 2);
    assert.equal(buys(at(50, { opsHeadroom: 1 })).length, 1);
    assert.equal(buys(at(50, { opsHeadroom: null })).length, 3, "a count nobody read is not a small one");
  });

  it("the end of the cash is not sent in cents", () => {
    const cash = (usdg: number) => steadyBasketTick(cfg(3), snap({ cashUsdg: U(usdg) }));
    for (const usdg of [0.000002, 0.009, 0.99]) {
      assert.deepEqual(cash(usdg).intents, [], `${usdg} USDG in the account`);
      assert.equal(cash(usdg).idle?.code, "under-one-buy");
    }
    assert.equal(buys(cash(1)).length, 3, "a dollar is the smallest size the settings take");
    const own = steadyBasketTick(cfg(3, { buyPerTickUsdg: U(0.6) }), snap());
    assert.equal(buys(own).length, 3, "and a smaller one, set by hand, is still the owner's own size");
  });

  it("a sale beside it is not called a spent budget", () => {
    // The wall does not count a sale against the day; this tick does, to be
    // careful, and has the room back on the next one.
    const held = (usdg: number): Snapshot["holdings"] =>
      new Map([["NVDA", { token: tokenOf("NVDA"), rawBalance: 1n, valueUsdg: U(usdg), priceStale: false, costUsdg: U(10) }]]);
    const t = steadyBasketTick(cfg(3, { takeProfitBps: 1_000 }), snap({ holdings: held(46) }));
    assert.equal(t.why[0]?.code, "take-profit");
    assert.deepEqual(buys(t), []);
    assert.equal(t.idle, undefined);
    assert.equal(buys(steadyBasketTick(cfg(3, { takeProfitBps: 1_000 }), snap({ holdings: held(20) }))).length, 3);
  });
});

describe("parking leaves the buys what they need", () => {
  const allShut = new Set(NAMES);

  it("a whole ROUND of the day's money, not one trade of it", () => {
    const park = (room: number) => parked(steadyBasketTick(cfg(3), snap({ staleFeeds: allShut, spendHeadroomUsdg: U(room) })));
    assert.equal(park(50), U(50) - 3n * U(8.3325));
    assert.equal(park(30), U(30) - 3n * U(8.3325));
    assert.equal(park(24.9975), 0n);
    // It gave up keeping anything here, so every piece that came back was
    // parked before the next could join it.
    assert.equal(park(9), 0n);
  });

  it("NEVER BELOW ONE BUY, or the same dollars go in on one check and out on the next", () => {
    const wide = { spendHeadroomUsdg: U(500), dailyCapUsdg: U(500), perTradeCapUsdg: U(50), opsHeadroom: 48 };
    // A shut market, sixty dollars and a size of a hundred over a cushion of fifty:
    // it parked ten, was short of one buy, pulled it back, and did so again all weekend.
    const c = cfg(3, { buyPerTickUsdg: U(100) });
    assert.deepEqual(steadyBasketTick(c, snap({ ...wide, staleFeeds: allShut, cashUsdg: U(60) })).intents, []);
    const rich = steadyBasketTick(c, snap({ ...wide, staleFeeds: allShut, cashUsdg: U(160) }));
    assert.deepEqual(rich.why, [{ code: "park", usdgRaw: U(60.01), floorRaw: U(99.99), clamped: false }], "a round is 99.99, and it says what it kept");
    // A cushion of nothing, or of cents, with the rest already in shares.
    for (const idleFloorUsdg of [0n, U(0.1), U(0.99)]) {
      const last = steadyBasketTick(cfg(3, { idleFloorUsdg }), snap({ ...wide, cashUsdg: U(0.995) }));
      assert.deepEqual(last.intents, [], `cushion ${idleFloorUsdg}`);
    }
  });

  it("pulls back one round and the cushion, counted as the wall would take it", () => {
    // 900 a buy on 10 a trade is a round of 30, not of 900.
    const t = steadyBasketTick(
      cfg(3, { buyPerTickUsdg: U(900), idleFloorUsdg: U(50) }),
      snap({ cashUsdg: U(20), vaultUsdg: U(1_000), perTradeCapUsdg: U(10), spendHeadroomUsdg: U(500), dailyCapUsdg: U(500) }),
    );
    assert.deepEqual(t.intents.map((i) => (i.kind === "vault-withdraw" ? i.amountUsdg : i.kind)), [U(60)]);
  });

  it("BUT NOT FOR LESS THAN A CENT, which costs a network fee to fetch and buys nothing", () => {
    // Interest that came in while the last withdrawal was being sent.
    const t = (vaultUsdg: bigint) => steadyBasketTick(cfg(3), snap({ cashUsdg: U(5), vaultUsdg })).intents.filter((i) => i.kind === "vault-withdraw");
    assert.deepEqual(t(9_999n), []);
    assert.equal(t(10_000n).length, 1);
    // And it is not promised either: that speck was going to "clear itself" for good.
    const said = (vaultUsdg: bigint) => renderWhy(steadyBasketTick(cfg(3), snap({ cashUsdg: U(0.4), vaultUsdg })).idle!);
    assert.equal(said(9_999n), said(0n));
    assert.doesNotMatch(said(9_999n), /pull back|clear itself/);
  });

  it("and settles: money pulled back is not parked again while nothing can be bought", () => {
    // Two days of a shut market, every check, for sizes under, at and over the
    // cushion, and over the per-trade cap: that one looped for good, because
    // cash was "under one buy" for a buy the wall never takes whole.
    for (const [size, floor, perTrade] of [[25, 50, 1e6], [50, 50, 1e6], [100, 50, 1e6], [200, 50, 1e6], [100, 0, 1e6], [900, 50, 10], [5_000, 0, 50]] as const) {
      const c = cfg(3, { buyPerTickUsdg: U(size), idleFloorUsdg: U(floor) });
      let cash = U(60);
      let vault = U(1_000);
      let moves = 0;
      for (let i = 0; i < 2_880; i++) {
        const t = steadyBasketTick(c, snap({ staleFeeds: allShut, cashUsdg: cash, vaultUsdg: vault, spendHeadroomUsdg: U(1e6), dailyCapUsdg: U(1e6), perTradeCapUsdg: U(perTrade), opsHeadroom: 1e6 }));
        for (const x of t.intents) {
          moves += 1;
          if (x.kind === "vault-withdraw") (cash += x.amountUsdg), (vault -= x.amountUsdg);
          if (x.kind === "vault-deposit") (cash -= x.amountUsdg), (vault += x.amountUsdg);
        }
      }
      assert.ok(moves <= 2, `size ${size}, cushion ${floor}, ${perTrade} a trade: ${moves} moves`);
    }
  });

  it("AND WHAT A ROUND LEAVES OVER IS NOT IDLE CASH: no trip to the vault for a cent, or for a leg that cannot be bought", () => {
    // Every round paid out of the vault, and the parts add up to a little less
    // than it: the rest went straight back, an operation for one to four cents.
    const locked = entryGatesOf({ allowedAssets: [USDG, ...cfg(3).legs.map((l) => l.token)], sellableAssets: [USDG, tokenOf("NVDA"), tokenOf("TSLA")] });
    for (const [legs, size, floor, entryGates] of [[3, 100, 150, undefined], [3, 100, 50, undefined], [6, 50, 100, undefined], [3, 100, 150, locked]] as const) {
      const c = cfg(legs, { buyPerTickUsdg: U(size), idleFloorUsdg: U(floor) });
      let cash = U(floor);
      let vault = U(5_000);
      let bought = 0n;
      const deposits: bigint[] = [];
      for (let i = 0; i < 40; i++) {
        const t = steadyBasketTick(c, snap({ cashUsdg: cash, vaultUsdg: vault, spendHeadroomUsdg: U(1e6), dailyCapUsdg: U(1e6), perTradeCapUsdg: U(1e6), opsHeadroom: 1e6, entryGates }));
        for (const x of t.intents) {
          if (x.kind === "vault-withdraw") (cash += x.amountUsdg), (vault -= x.amountUsdg);
          if (x.kind === "vault-deposit") (cash -= x.amountUsdg), (vault += x.amountUsdg), deposits.push(x.amountUsdg);
          if (x.kind === "swap") (cash -= x.sellAmountRaw), (bought += x.sellAmountRaw);
        }
      }
      assert.deepEqual(deposits, [], `${legs} legs, size ${size}, cushion ${floor}`);
      assert.ok(bought > U(900), "and it went on buying out of the vault");
    }
    // Money that really is idle still goes, cents and all.
    const t = steadyBasketTick(cfg(3, { buyPerTickUsdg: U(100), idleFloorUsdg: U(150) }), snap({ cashUsdg: U(260), spendHeadroomUsdg: U(1e6), dailyCapUsdg: U(1e6), perTradeCapUsdg: U(1e6) }));
    assert.equal(parked(t), U(10.01));
  });

  it("and a round of the day's TRADES", () => {
    const parks = (opsHeadroom: number | null) => parked(steadyBasketTick(cfg(3), snap({ staleFeeds: allShut, opsHeadroom }))) > 0n;
    assert.equal(parks(4), true);
    assert.equal(parks(3), false);
    assert.equal(parks(null), true);
  });

  it("SO A MARKET THAT OPENS HALFWAY THROUGH A DAY GETS ITS ROUND, whole and at once", () => {
    const opens = 1.5 * DAY;
    const r = live({ days: 2, perTrade: 10, daily: 50, ops: 24, shut: (_, sec) => sec < opens });
    assert.ok(r.vault >= U(50), "the idle cash was put to work meanwhile");
    assert.deepEqual(r.orders.slice(0, 3).map((d) => d.usdg), [U(8.3325), U(8.3325), U(8.3325)]);
    assert.ok(r.orders[2]!.at - (START + opens) < 120);
  });

  it("nothing is kept for a leg the key can never sell back, except the one buy the fallback needs", () => {
    const gates = (...sellable: string[]) => entryGatesOf({ allowedAssets: [USDG, ...cfg(3).legs.map((l) => l.token)], sellableAssets: [USDG, ...sellable.map(tokenOf)] });
    const two = snap({ staleFeeds: allShut, entryGates: gates("NVDA", "TSLA") });
    assert.equal(parked(steadyBasketTick(cfg(3), two)), U(50) - 2n * U(8.3325));
    const none = snap({ staleFeeds: allShut, entryGates: gates() });
    assert.equal(parked(steadyBasketTick(cfg(3), none)), U(40), "one trade at the cap stays free, as before");
    assert.equal(parked(steadyBasketTick(cfg(3), { ...none, opsHeadroom: 1 })), 0n, "and the last trade of the day");
  });
});

describe("the clock and the cap reach it", () => {
  it("a replay takes turns too", async () => {
    // Room for one part a day: whoever goes first is all that is bought.
    const c = cfg(3);
    const bought: string[] = [];
    const bars: Bar[] = Array.from({ length: 9 }, (_, day) => ({
      tSec: START + day * DAY + 3_600,
      prices: new Map(c.legs.map((l) => [l.symbol, 100_00000000n])),
    }));
    const r = await runBacktest(
      {
        strategy: {
          name: "steady-basket",
          tick: (s) => {
            const t = steadyBasketTick(c, s);
            bought.push(...buys(t).map(([symbol]) => symbol));
            return t;
          },
        },
        limits: {
          perTradeUsdg: U(10),
          dailyUsdg: U(8.5),
          maxOpsPerDay: 24,
          maxDrawdownBps: 10_000,
          expiresAt: START + 1_000 * DAY,
          allowedTargets: [ROUTER, VAULT],
          allowedAssets: [USDG, ...c.legs.map((l) => l.token)],
        },
        legs: new Map(c.legs.map((l) => [l.symbol, l.token])),
        initialCashUsdg: U(900),
      },
      bars,
    );
    assert.deepEqual(r.rejected, []);
    assert.deepEqual([...bought].sort(), ["NVDA", "NVDA", "NVDA", "QQQ", "QQQ", "QQQ", "TSLA", "TSLA", "TSLA"]);
  });

  it("AND THE LIVE WORKER HANDS THEM OVER — without them this is the old basket again", () => {
    const src = readFileSync(new URL("../index.ts", import.meta.url), "utf8");
    const built = src.slice(src.indexOf("const snap: Snapshot = {"));
    const literal = built.slice(0, built.indexOf("\n    };"));
    assert.match(literal, /\n\s+dailyCapUsdg: active\.limits\.dailyUsdg,/);
    assert.match(literal, /\n\s+nowSec: Math\.floor\(Date\.now\(\) \/ 1000\),/);
    assert.match(literal, /\n\s+refusedToday: refusedToday\.today\(Math\.floor\(Date\.now\(\) \/ 1000\)\),/);
    assert.match(literal, /\n\s+refusedCoins: refusedToday\.coins\(Math\.floor\(Date\.now\(\) \/ 1000\)\),/);
    // And the list is written where a buy is held, and where one was tried.
    const loop = src.slice(src.indexOf("for (const [proposedAt, intent] of proposed.entries())"));
    assert.match(loop, /liveHold\(intent\)\) \{[^}]*refusedToday\.note\(intent, null, /);
    assert.match(loop, /const facts = await processIntentReporting\(intent, equityUsdg, !bookIncomplete\);\n\s+refusedToday\.note\(intent, facts\?\.status, /);
  });
});
