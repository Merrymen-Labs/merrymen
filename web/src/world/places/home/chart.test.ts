/** The chart page: it shows the prices, says where it would go long and short, and never without how often that was right. A sentence opens it, an order never does. */
import { json, open, NOW } from "../../stand-in";
import assert from "node:assert/strict";
import { it } from "node:test";
import { act } from "react";
import { wait } from "../../kit/test-hand";
import { sayOf } from "../../words";
import { together } from "./chart";
import { chartCopy, chartReply } from "./chart-reply";
import { CHART } from "./words-chart";

const H4 = 4 * 3_600_000, bars = Array.from({ length: 180 }, (_, i) => { const c = 50_000 + 2_000 * Math.sin(i / 6), o = 50_000 + 2_000 * Math.sin((i - 1) / 6); return { timeMs: (Math.floor(NOW / H4) - 180 + i) * H4, open: o, close: c, high: Math.max(o, c) + 90, low: Math.min(o, c) - 90 }; });
const asOfMs = Math.floor(NOW / H4) * H4;
const answer = { market: "BTC", venueSymbol: "BTC", window: "30d", asOfMs, stale: false, bars };
const server = (status = 200) => (url: string) => url.startsWith("/api/chart") ? json(status === 200 ? answer : { error: "x" }, status) : null;

it("the chart is shown first, and where it would go long or short only when that is asked", async () => {
  const p = await open("/home#chart-btc", { answer: server() });
  try {
    assert.match(p.text(), /Bitcoin closed at \$\d\d,\d{3}\./, "whole dollars"); assert.match(p.hill(), /(Up|Down) [\d.]+% in 24 hours\. (Up|Down) [\d.]+% in 30 days\./); assert.doesNotMatch(p.text(), /I'd lean|I'd wait|Below|Above/); assert.match(p.container.querySelector("[role=img][aria-label*='Bitcoin']")!.getAttribute("aria-label")!, /^Bitcoin, the last 30 days\. Lowest \$47,9\d\d, highest \$52,0\d\d\.$/); assert.equal(p.container.querySelector(".ch-zone"), null);
    await p.go("/home#sides-btc"); assert.match(p.hill(), /I'd (lean long on|lean short on|wait with) Bitcoin\./); assert.match(p.hill(), /Long from \$[\d,]+ to \$[\d,]+\. Below \$[\d,]+ I was wrong\./); assert.match(p.hill(), /Short from \$[\d,]+ to \$[\d,]+\. Above \$[\d,]+ I was wrong\./);
    assert.match(p.hill(), /was right on 11 of 16 days\./, "never without its record, over all days"); assert.match(p.hill(), /Right means the price had gone that way a day later\. It says nothing about what a trade would have earned\./); assert.match(p.hill(), /Nothing is bought or sold here\./); assert.equal(p.container.querySelectorAll(".ch-zone").length, 0, "nothing has a size in this window, so nothing is drawn");
    assert.ok(p.sent.every((s) => s.method === "GET"), "looking at a chart sends nothing");
  } finally { await p.done(); }
});
it("what is not there and what can't be read are two different things", async () => {
  for (const [status, words] of [[404, "I have no chart of that."], [503, "I can't read the prices right now."]] as const) { const p = await open("/home#chart-nope", { answer: server(status) }); try { assert.ok(p.text().includes(words), p.text()); } finally { await p.done(); } }
});
it("candles that would be too thin to see become fewer, and lose nothing", () => {
  const few = together(bars, 60); assert.equal(few.length, 60); assert.equal(few.at(-1)!.close, bars.at(-1)!.close); assert.equal(few[0]!.open, bars[0]!.open);
  assert.equal(Math.max(...few.map((b) => b.high)), Math.max(...bars.map((b) => b.high))); assert.equal(together(bars, 500).length, 180);
});

const page = (at: string, more: object = {}) => open(at, { answer: (url) => (url.startsWith("/api/chart?") ? json({ ...answer, ...more }) : null) });
const say = sayOf(CHART), series = (f: (i: number) => number, n = 180, wide = 1) => ({ asOfMs, late: false, bars: Array.from({ length: n }, (_, i) => { const c = f(i), o = f(Math.max(0, i - 1)); return { timeMs: asOfMs - (n - i) * H4, open: o, close: c, high: Math.max(o, c) + wide, low: Math.min(o, c) - wide }; }) });

it("where it would go long and short is said also when it would wait, and with how often that was right", async () => {
  // Up over four weeks, down over the last one, with turns on both sides.
  const torn = series((i) => 1500 + (i < 130 ? i : 130 - (i - 130) * 2) + 40 * Math.sin(i / 4)), copy = chartCopy(torn, "BTC", true, say);
  assert.equal(copy.headline, "I'd wait with Bitcoin."); assert.match(copy.under, /^The last weeks don't agree with each other\. Reading it this way was right on \d+ of \d+ days\./); assert.match(copy.levels!.lower, /^Long from \$/); assert.match(copy.levels!.upper, /^Short from \$/); assert.ok(copy.speech!.includes(copy.levels!.lower) && copy.speech!.endsWith(copy.levels!.upper));
  const none = chartCopy(series(() => 100), "BTC", true, say); assert.match(none.under, /There is no day in this chart to check this against yet\./); assert.match(none.levels!.lower + none.levels!.upper, /I see no good place for a long\.I see no good place for a short\./);
  assert.equal(chartCopy(series((i) => 100 + i, 30), "BTC", true, say).headline, CHART.few);
});
it("no better than a coin is said when it is not, and only then", () => {
  const up = chartCopy(series((i) => 1000 + i), "ETH", true, say); assert.match(up.under, /right on 19 of 19 days\.$/);
  const zigzag = chartCopy(series((i) => 1000 + i / 4 + (Math.floor(i / 6) % 2 ? 60 : 0)), "ETH", true, say), [, right, of] = /right on (\d+) of (\d+) days/.exec(zigzag.under)!; assert.ok(Number(right) / Number(of) < 0.6, zigzag.under); assert.match(zigzag.under, /That is no better than tossing a coin\.$/);
});
it("whole dollars from a thousand on, and more digits only where two numbers would look the same", () => {
  const wide = chartCopy(series((i) => 50_000 + 2_000 * Math.sin(i / 6), 180, 90), "BTC", true, say); assert.doesNotMatch(wide.speech! + wide.picture + wide.levels!.small, /\$[\d,]+\.\d/);
  const cents = (i: number) => 1000.22 + (Math.abs((i + 25) % 25 - 12) - 6) / 100, tight = chartCopy(series(cents, 180, 0.01), "ETH", true, say), shown = (tight.levels!.lower.match(/\$[\d,.]*\d/g) ?? []); assert.equal(new Set(shown).size, 3, tight.levels!.lower);
  assert.match(chartCopy(series((i) => 0.13 + 0.01 * Math.sin(i / 6), 180, 0.001), "DOGE", false, say).headline, /^Dogecoin closed at \$0\.1\d{3}\.$/);
});
it("Pepe is quoted by the thousand, and the page says so and what one is", async () => {
  const p = await page("/home#chart-pepe", { market: "PEPE", venueSymbol: "1000PEPE", bars: bars.map((b) => ({ timeMs: b.timeMs, open: 0.0075, high: 0.0076, low: 0.0074, close: 0.007501 })) });
  try { assert.match(p.hill(), /1,000 Pepe closed at \$0\.007501\. ?That is \$0\.000007501 for one Pepe\./); assert.match(p.container.querySelector("[role=img][aria-label*='Pepe']")!.getAttribute("aria-label")!, /^1,000 Pepe, /); await p.go("/home#sides-pepe"); } finally { await p.done(); }
  assert.match(chartCopy(series((i) => 0.0075 + 0.0005 * Math.sin(i / 6), 180, 0.00001), "PEPE", true, say).speech!, /Prices for 1,000 Pepe\. Long from/);
});
it("another market, another unit, a broken or impossible candle and a time to come are not read", async () => {
  for (const fault of [{ market: "SOL" }, { venueSymbol: "ETH" }, { window: "24h" }, { stale: "false" }, { asOfMs: undefined }, { asOfMs: asOfMs - 1 }, { bars: bars.filter((_, i) => i !== 155) }, { bars: [...bars.slice(1), null] }, { bars: bars.map((b, i) => (i === 15 ? { ...b, high: b.low - 1 } : b)) }, { bars: bars.map((b, i) => (i === 15 ? { ...b, low: 1e-20 } : b)) }, { bars: [] }]) assert.equal(chartReply({ ...answer, ...fault }, "BTC", NOW), "unread", JSON.stringify(fault).slice(0, 60));
  for (const x of [null, "x", undefined, []]) assert.equal(chartReply(x, "BTC", NOW), "unread");
  assert.equal(typeof chartReply(answer, "BTC", asOfMs - 60_000), "object", "a clock a minute behind"); assert.equal(chartReply(answer, "BTC", asOfMs - H4), "unread");
  const p = await page("/home#sides-btc", { venueSymbol: "ETH" }); try { assert.match(p.hill(), /can't read the prices/); assert.doesNotMatch(p.hill(), /lean|Long from|\$/); } finally { await p.done(); }
});
it("when a candle ends the page asks by itself, keeps the picture and says that it is old, and takes back what it would do", async () => {
  const next = { ...answer, asOfMs: asOfMs + H4, bars: [...bars.slice(1), { timeMs: asOfMs, open: 50_000, close: 51_000, high: 51_100, low: 49_900 }] }; let now: object = answer, asked = 0, fails = false;
  const p = await open("/home#sides-btc", { answer: (url) => (url.startsWith("/api/chart?") ? (asked++, fails ? json({ error: "x" }, 503) : json(now)) : null) });
  try {
    const focus = async () => { await act(async () => { p.dom.window.dispatchEvent(new p.dom.window.Event("focus")); }); await wait(30); };
    await focus(); assert.equal(asked, 1, "nothing is asked for while the prices are new"); assert.match(p.hill(), /Long from/);
    p.later(asOfMs + H4 - NOW); fails = true; await focus();
    assert.equal(asked, 2); assert.ok(p.container.querySelector(".ch-paper"), "the picture stays"); assert.match(p.hill(), /These prices are a while old\. I'm asking for new ones\./); assert.match(p.hill(), /Bitcoin closed at/); assert.doesNotMatch(p.hill(), /lean|I'd wait|Long from|right on/);
    await focus(); assert.equal(asked, 2, "looking at it again does not ask again at once");
    fails = false; now = next; await p.go("/home"); await p.go("/home#sides-btc"); assert.match(p.hill(), /Long from/); assert.doesNotMatch(p.hill(), /a while old/);
  } finally { await p.done(); }
});
it("a page that slept past the end shows no old lean when another view of it is opened", async () => {
  const p = await page("/home#chart-btc"); try { p.later(asOfMs + H4 - NOW); await p.go("/home#sides-btc"); assert.match(p.hill(), /a while old/); assert.doesNotMatch(p.hill(), /lean|I'd wait|Long from/); assert.ok(p.container.querySelector(".ch-paper")); } finally { await p.done(); }
});
it("a clock that runs out while somebody looks brings the new prices without a touch", async () => {
  const next = { ...answer, asOfMs: asOfMs + H4, bars: [...bars.slice(1), { timeMs: asOfMs, open: 50_000, close: 51_000, high: 51_100, low: 49_900 }] }; let now: object = answer;
  const p = await open("/home", { answer: (url) => (url.startsWith("/api/chart?") ? json(now) : null) });
  try { p.later(asOfMs + H4 - NOW - 200); await p.go("/home#chart-btc"); now = next; assert.doesNotMatch(p.hill(), /\$51,000/); p.later(200); await wait(700); assert.match(p.hill(), /Bitcoin closed at \$51,000\./); } finally { await p.done(); }
});
it("both places are drawn, also while it would wait, and neither lies across the price of now", async () => {
  const torn = series((i) => 1500 + (i < 130 ? i : 130 - (i - 130) * 2) + 40 * Math.sin(i / 4)), p = await open("/home#sides-btc", { answer: (url) => (url.startsWith("/api/chart?") ? json({ ...answer, bars: torn.bars }) : null) }, { before(win) {
    const proto = (win as Window & typeof globalThis).HTMLElement.prototype; for (const [key, size] of [["offsetWidth", 350], ["offsetHeight", 250]] as const) Object.defineProperty(proto, key, { configurable: true, get() { return (this as HTMLElement).classList.contains("ch-paper") ? size : 0; } });
  } });
  try {
    assert.match(p.hill(), /I'd wait with Bitcoin\./); const now = Number(/^M10 ([\d.]+)H/.exec(p.container.querySelector(".ch-now")!.getAttribute("d")!)![1]), rect = (is: string) => { const r = p.container.querySelector(`.ch-${is} rect`)!, y = Number(r.getAttribute("y")); return [y, y + Number(r.getAttribute("height"))] as const; };
    assert.ok(rect("long")[0] >= now - 0.2 && rect("short")[1] <= now + 0.2, `${rect("long")} ${now} ${rect("short")}`); assert.deepEqual([...p.container.querySelectorAll(".ch-tag b")].map((b) => b.textContent), ["Short", "Last", "Long"]);
  } finally { await p.done(); }
});
