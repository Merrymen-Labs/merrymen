/** The 600 ways: from the same prices the sizes the first keeper of this record wrote down, and the same again however the hours are cut. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyNews, pack, seed, unpack, want, type Memory } from "./memory";
import { RULES } from "./rules";
import { hourOf, type News } from "./tape";
import { draws } from "./ways";

/** Its line of the round of 28 December 2026, 04:00 UTC. The seed ends an hour before. */
const LINE = {
  AAVE: 0.00696, BNB: -0.00607, BTC: -0.0299, DOGE: -0.00069, ENA: 0.00272, ETH: 0.00436, LINK: -0.00425, NEAR: -0.02065, "1000PEPE": 0.01403, SOL: -0.01358, SUI: 0.00372, TRX: 0.01902, UNI: 0.00456, WLD: 0.01387,
  XRP: 0.00691, ZEC: -0.00833, ASTER: -0.00343, HYPE: 0.00459, ZRO: -0.00752, PUMP: 0.0026, XPL: -0.00466, SPY: 0.02154, QQQ: 0.03991, XAU: 0, XAG: 0, WTI: 0.01265, NATGAS: 0.01112,
};
const begin = seed(), HOUR = hourOf(Date.UTC(2026, 11, 28, 4)), all = [...RULES.patient.coins, ...RULES.patient.six], sizes = (w: Awaited<ReturnType<typeof want>>["wanted"]) => Object.fromEntries(Object.entries(w).map(([n, x]) => [n, x.w]));
/** Made-up prices of the hours after the seed: every market drifts its own way. */
const news = (m: Memory, upto: number, without = -1): News[] => all.map((_, k) => {
  const n = emptyNews(), last = (m.coins[k] ?? m.six[k - m.coins.length]!).close.at(-1)!;
  for (let h = m.hour + 1; h <= upto; h++) { const x = last * (1 + 0.004 * Math.sin(k + h)); if (k !== without) n.candles.set(h, [x * 1.002, x * 0.998, x]); n.funding.set(h, 1e-5 * ((k % 5) - 2)); if (k < m.coins.length) n.spot.set(h, [x, x, x, 1e6]); }
  return n;
});

test("the 600 want what they wanted on the first keeper's line", async () => {
  assert.equal(new Set(draws().map((d) => JSON.stringify(d))).size, 600);
  const { wanted, memory } = await want(begin, all.map(emptyNews), HOUR, true);
  assert.deepEqual(Object.fromEntries(Object.entries(wanted).map(([n, x]) => [n, Number(x.w.toFixed(5)) + 0])), LINE);
  assert.ok(Object.values(wanted).every((x) => x.on));
  assert.equal(memory.hour, HOUR - 1);
});
test("hour by hour, packed and read again, or all at once: the same sizes", async () => {
  let m = begin;
  const end = HOUR + 28, once = await want(m, news(m, end - 1), end, false), pieces = news(m, end - 1);
  for (const h of [HOUR, HOUR + 4, HOUR + 18, HOUR + 19, end]) {
    const part = pieces.map((n) => { const x = emptyNews(); for (const k of ["candles", "funding", "spot"] as const) for (const [q, v] of n[k]) if (q > m.hour && q < h) (x[k] as Map<number, unknown>).set(q, v); return x; });
    m = unpack(pack((await want(m, part, h, true)).memory));
  }
  const cut = sizes((await want(m, all.map(emptyNews), end, false)).wanted), whole = sizes(once.wanted);
  assert.ok(Object.keys(whole).length === 27 && Object.keys(whole).every((n) => Math.abs(whole[n]! - cut[n]!) < 1e-9), JSON.stringify([whole, cut]));
  assert.notDeepEqual(whole, sizes((await want(begin, all.map(emptyNews), HOUR, false)).wanted));
  assert.ok(m.coins.every((c) => c.close.length === begin.coins[0]!.close.length), "it does not grow");
});
test("with a price missing nothing is remembered, and an hour that was gone through is never gone through again", async () => {
  const r = await want(begin, news(begin, HOUR, 2), HOUR + 1, false);
  assert.equal(r.memory, begin);
  await assert.rejects(want(begin, [], begin.hour, true), /further than that hour/);
});
test("a market the venue has closed is wanted at nothing", async () => {
  const m: Memory = { ...begin, coins: begin.coins.map((c, j) => (j === 2 ? { ...c, off: [[Date.UTC(2026, 11, 28, 3, 30), null]] } : c)) };
  const { wanted } = await want(m, all.map(emptyNews), HOUR, false);
  assert.deepEqual([wanted.BTC?.on ?? false, wanted.BTC?.w ?? 0, wanted.ETH!.on], [false, 0, true]);
});
