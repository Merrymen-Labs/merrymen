import assert from "node:assert/strict";
import { test } from "node:test";
import { chartWishOf, marketIn } from "./chart-wish";
import { leanAt, readChart, type Candle } from "./chart-reading";
import { chartHref, hereOf } from "./place";

test("a chart is asked for in many ways, spoken and written", () => {
  for (const [say, market, asks] of [
    ["Show me the chart of Bitcoin", "BTC", "chart"], ["okay show me the chart of bitcoin", "BTC", "chart"], ["Bitcoin's chart please", "BTC", "chart"], ["open the ETH graph", "ETH", "chart"], ["How is Solana doing?", "SOL", "chart"], ["gold chart", "XAU", "chart"],
    ["Where would you go long on Bitcoin, where short?", "BTC", "sides"], ["If you are the one, where are you going to long, where are you going to short?", "BTC", "sides"], ["long or short on tesla?", "TSLA", "sides"], ["would you go short here", "BTC", "sides"], ["Show me the chart of Nvidia and where you would go long", "NVDA", "sides"],
  ] as const) assert.deepEqual(chartWishOf(say), { market, asks }, say);
  assert.deepEqual(chartWishOf("and where would you go short?", "SOL"), { market: "SOL", asks: "sides" }, "the chart that is open is meant");
  assert.deepEqual(chartWishOf("show me the chart again", "ETH"), { market: "ETH", asks: "chart" });
});
test("an order, a question about the agent and an ordinary word are no chart", () => {
  for (const say of ["go long on bitcoin with $20", "Open a long on BTC, 50 dollars", "long bitcoin 2x now", "buy bitcoin", "What do you hold?", "stop", "send me the link", "are you near?", "I like apple pie", "why did you sell Pepe?", "show me the chart"]) assert.equal(chartWishOf(say), null, say);
  assert.equal(marketIn("send me the link"), null); assert.equal(marketIn("the chart of Chainlink"), "LINK");
});

const H4 = 4 * 3_600_000, bars = (f: (i: number) => number, n = 180): Candle[] => Array.from({ length: n }, (_, i) => { const c = f(i), o = f(Math.max(0, i - 1)); return { timeMs: i * H4, open: o, close: c, high: Math.max(o, c) + 1, low: Math.min(o, c) - 1 }; });
test("it leans the way the past weeks went, and waits when they disagree", () => {
  assert.equal(readChart(bars((i) => 1000 + i))!.lean, "long"); assert.equal(readChart(bars((i) => 2000 - i))!.lean, "short");
  assert.equal(leanAt(bars((i) => i < 130 ? 1000 + i : 1130 - (i - 130) * 2), 179), "wait", "up over four weeks, down over one");
});
test("the zones lie on their own side of the price, where it turned round", () => {
  const r = readChart(bars((i) => 1000 + 50 * Math.sin(i / 6)))!; assert.ok(r.long && r.short);
  assert.ok(r.long.to <= r.price && r.short.from >= r.price); assert.ok(Math.abs(r.long.from - 950) < 8 && Math.abs(r.short.to - 1050) < 8);
  assert.ok(r.long.turned >= 4 && r.short.turned >= 4); assert.ok(r.long.wrongAt < r.long.from && r.short.wrongAt > r.short.to);
});
test("what it was right about is counted with what was known on that day", () => {
  const up = readChart(bars((i) => 1000 + i))!.record; assert.equal(up.right, up.of); assert.ok(up.of >= 20 && up.of <= 23, String(up.of));
  // The last day is turned round: no earlier judgement may change by it, but the one that waited for that very day.
  const a = bars((i) => 1000 + i), b = a.map((x, i) => i < 174 ? x : { ...x, open: 500, close: 500, high: 501, low: 499 }), was = readChart(a)!.record, is = readChart(b)!.record;
  assert.equal(is.of, was.of); assert.ok(was.right - is.right <= 1);
});
test("too little to read says nothing", () => { assert.equal(readChart([]), null); assert.equal(readChart(bars((i) => 1000 + i, 30)), null); assert.equal(readChart(bars(() => NaN)), null); });

test("every chart has an address, and no address asks for more than to be shown", () => {
  assert.deepEqual(hereOf("/home", "#chart-btc"), { place: "home", page: "chart", id: "BTC", open: null }); assert.deepEqual(hereOf("/home", chartHref("eth", true).slice(5)), { place: "home", page: "chart", id: "ETH", open: "sides" });
  assert.equal(hereOf("/home", "#chart-").page, ""); assert.equal(hereOf("/home", "#chart-a/b").page, ""); assert.equal(hereOf("/markets", "#chart-btc").page, "");
});
