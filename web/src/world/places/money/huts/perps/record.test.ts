/** WHAT CAME OF AN ORDER, WHAT WAS RECORDED, AND WHAT A PRICE DID. Queued is not done, a lost answer is not a no, no cause is made up, and no sum is made of a list with a hole in it. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { PerpsActivityItem } from "@/lib/perps-activity";
import type { ChartResponse } from "@/lib/perps-chart-data";
import { causeOf, diaryOf, sumsOf } from "./diary";
import { askable, saidOf } from "./price-said";
import { covers, HIGH, LONG, nearest, ridgeOf, STEP } from "./ridge";
import { slipOf } from "./slip";

describe("the slip of an order", () => {
  const one = (state?: string) => ({ id: "c1", state });
  it("is waiting until the worker says it is done", () => { assert.equal(slipOf("Queued.", one("queued"), null, false)?.state, "waiting"); assert.equal(slipOf("Claimed.", one("claimed"), null, false)?.state, "waiting"); assert.equal(slipOf("BTC-PERP: the practice position was closed.", one("done"), null, false)?.state, "done"); });
  it("finished is not closed: only the sentences the worker itself calls good get the tick", () => {
    // Read from the worker, so that a new sentence there can't be drawn as a success here.
    const src = readFileSync(new URL("../../../../../../../worker/src/perps/lane.ts", import.meta.url), "utf8").replaceAll('${words ? ` (${words})` : ""}', " (the price moved)"), ends = [...src.matchAll(/ok: (true|false|haltSaved),\s*sentence:\s*((?:`[^`]*`|"[^"]*")(?:\s*\+\s*(?:`[^`]*`|"[^"]*"))*)/g)];
    assert.ok(ends.length >= 24, `${ends.length} endings found`); let good = 0;
    for (const [, ok, raw] of ends) for (const kept of ["New practice positions are paused until you reset the practice book.", "New practice positions are paused in this worker, but the pause could not be saved \u2014 switch new trades off in Settings → Perps before it restarts."]) for (const all of ["Every practice perpetual position was closed.", "There were no practice perpetual positions open."]) {
      const text = [...raw!.matchAll(/`([^`]*)`|"([^"]*)"/g)].map((m) => m[1] ?? m[2]).join("").replaceAll("${market}", "BTC-PERP").replaceAll("${paused}", kept).replaceAll("${closed}", all).replace(/\$\{[^}]*\}/g, "2"), did = ok === "true" || (ok === "haltSaved" && !/could not be saved/.test(text));
      assert.equal(slipOf(text, one("done"), null, false)?.state === "done", did, text); if (did) good++;
    }
    assert.ok(good > 0); assert.match(readFileSync(new URL("../../../../../../../worker/src/index.ts", import.meta.url), "utf8"), /ok: true,\s*line: `paper book restarted at /);
    assert.equal(slipOf("paper book restarted at 1000 USDG with no positions. Whether new practice positions are paused by a Close all could not be read just now; if you pressed Close all before asking for this reset, reset again to lift that pause.", one("done"), null, false)?.state, "done");
  });
  it("where the worker can't tell, neither can the slip", () => { for (const t of ["BTC-PERP: a practice close was booked, but what remains could not be read; part of the position may still be open.", "I never heard back from my worker about this Close all, so I cannot tell you how far it got.", "The worker finished without an explanation. Check the book before asking again.", "Every practice perpetual position was closed. New practice positions are paused in this worker, but the pause could not be saved."]) assert.equal(slipOf(t, one("done"), null, false)?.state, "unknown", t); });
  it("where the answer itself says whether it worked, that goes first", () => { assert.equal(slipOf("BTC-PERP: the practice position was closed.", { ...one("done"), ok: false }, null, false)?.state, "back"); assert.equal(slipOf("All closed.", { ...one("done"), ok: true }, null, false)?.state, "done"); assert.equal(slipOf("All closed.", one("done"), null, false)?.state, "back"); });
  it("a word it does not know is still only waiting", () => assert.equal(slipOf("?", one("someday"), null, false)?.state, "waiting"));
  it("an expired one came back", () => assert.equal(slipOf("Expired.", one("expired"), null, false)?.state, "back"));
  it("a refusal came back, and has no order", () => assert.deepEqual(slipOf("That was refused.", null, null, false), { state: "back", text: "That was refused.", id: null }));
  it("a lost answer is not known, whatever order went before", () => { for (const t of ["The request could not be confirmed.", "It may have been queued.", "It may still run."]) assert.deepEqual([slipOf(t, null, null, false)?.state, slipOf(t, one("done"), "c1", false)?.state], ["unknown", "unknown"]); });
  it("a refused second press is not the first order's success", () => assert.equal(slipOf("Too many orders.", one("done"), "c1", false)?.state, "back"));
  it("there is none while it is being sent", () => { assert.equal(slipOf("Queued.", one("queued"), null, true), null); assert.equal(slipOf("", one("queued"), null, false), null); });
});

const NOW = new Date(2027, 0, 13, 13, 0).getTime(), H = 3_600_000;
const fill = (id: string, agoMs: number, o: object = {}) => ({ id, kind: "fill", market: "BTC-PERP", side: "long", effect: "close", timeMs: NOW - agoMs, sizeExact: "0.001", priceExact: "51000", realizedMicro: "1000000", feeMicro: "25000", attribution: "worker", tradeType: "trade", ...o }) as unknown as PerpsActivityItem;
const funding = (id: string, agoMs: number, paymentMicro: string, market = "BTC-PERP") => ({ id, kind: "funding", market, timeMs: NOW - agoMs, paymentMicro }) as unknown as PerpsActivityItem;

describe("the diary", () => {
  it("is day by day, newest first, and an hour's funding is not a line of its own", () => {
    const d = diaryOf([funding("f1", 2 * H, "-3000"), fill("a", 26 * H), funding("f2", 1 * H, "-2000"), fill("b", 30 * 60_000)], NOW);
    assert.deepEqual(d.map((x) => x.ago), [0, 1]); assert.deepEqual(d[0]!.lines.map((l) => l.kind), ["fill", "funding"]); const f = d[0]!.lines[1]!; assert.ok(f.kind === "funding" && f.hours === 2 && f.paid === -0.005);
  });
  it("says only a cause that was written down", () => {
    const of = (attribution: string, tradeType = "trade") => causeOf({ attribution, tradeType } as never);
    assert.equal(of("venue-stop"), "byStop"); assert.equal(of("venue-forced"), "exchange"); assert.equal(of("x", "liquidation"), "exchange"); assert.equal(of("x", "market-settlement"), "settled"); assert.equal(of("owner-recover"), "byYou"); assert.equal(of("orphan-order"), "noNote"); assert.equal(of("worker"), null); assert.equal(of("something-new"), null);
  });
  it("a result that was not reported is not a nought", () => { const [d] = diaryOf([fill("a", H, { realizedMicro: null }), fill("b", H, { effect: "open", realizedMicro: null })], NOW), by = (id: string) => d!.lines.find((l) => l.id === id)!; assert.ok(by("a").kind === "fill" && (by("a") as { result: unknown }).result === null); assert.equal((by("b") as { result: unknown }).result, undefined); });
});

describe("what it all came to", () => {
  const all = (items: PerpsActivityItem[], o = {}) => sumsOf({ items, unknownRows: 0, truncated: false, ...o } as never);
  it("takes the fees off once, and adds what holding cost", () => assert.deepEqual(all([fill("a", H), fill("o", 2 * H, { effect: "open", realizedMicro: null }), funding("f", H, "-5000")]), { ended: 1, prices: 1, fees: 0.05, funding: -0.005, total: 0.945 }));
  it("is not made of a list with a hole in it", () => { assert.equal(all([fill("a", H)], { unknownRows: 1 }), "missing"); assert.equal(all([fill("a", H)], { truncated: true }), "cut"); assert.equal(all([fill("a", H, { realizedMicro: null })]), "no-result"); assert.equal(all([fill("a", H, { effect: "unknown" })]), "no-result"); });
});

const chart = (from: number, n: number, o: { window?: "24h" | "7d"; stale?: boolean; skip?: [number, number] } = {}) => { const window = o.window ?? "24h", step = STEP[window]; const bars = Array.from({ length: n }, (_, i) => ({ timeMs: NOW - from + i * step, open: 100 + i, close: 101 + i, low: 99 + i, high: 102 + i })).filter((_, i) => !o.skip || i < o.skip[0] || i >= o.skip[1]); return { window, generatedAtMs: NOW, entries: [], candles: { bars, stale: o.stale ?? false, gaps: [], state: "ok", asOfMs: NOW } } as unknown as ChartResponse; };
describe("what a price did", () => {
  const sum = (changePct: number) => ({ changePct }) as never;
  it("is said for the whole time only when the prices reach across it", () => {
    assert.equal(saidOf(chart(LONG["24h"], 288), sum(4.2))?.key, "up"); assert.equal(saidOf(chart(LONG["24h"], 288), sum(-4.2))?.key, "down"); assert.equal(saidOf(chart(LONG["24h"], 288), sum(0.01))?.key, "same");
    assert.equal(saidOf(chart(6 * H, 72), sum(4.2))?.key, "upFrom"); assert.equal(saidOf(chart(LONG["24h"], 288, { stale: true }), sum(-4.2))?.key, "downFrom"); assert.equal(covers(chart(6 * H, 72)), false);
  });
  it("is not said where nothing is known", () => { assert.equal(saidOf(chart(H, 0), sum(1)), null); assert.equal(saidOf(chart(H, 12), null), null); });
  it("the markets somebody is in come first, and the one that is looked at is always there", () => { const p = (...m: string[]) => ({ positions: m.map((market) => ({ market })) }) as never; assert.equal(askable(p("DOGE-PERP"), "DOGE-PERP")[0], "DOGE-PERP"); assert.equal(askable(null, "PEPE-PERP")[0], "PEPE-PERP"); assert.equal(new Set(askable(p("BTC-PERP"), "BTC-PERP")).size, askable(p("BTC-PERP"), "BTC-PERP").length); });
});
describe("the price as land", () => {
  it("has a hole where nothing was recorded, and nobody stands over it", () => {
    const whole = ridgeOf(chart(LONG["24h"], 288), 390), torn = ridgeOf(chart(LONG["24h"], 288, { skip: [100, 180] }), 390); assert.equal(whole.lands.length, 1); assert.equal(whole.holes.length, 0); assert.equal(torn.lands.length, 2); assert.equal(torn.holes.length, 1);
    const [a, b] = torn.holes[0]!; assert.equal(torn.height((a + b) / 2), null); assert.notEqual(whole.height((a + b) / 2), null);
  });
  it("ends where the last price was seen", () => { const r = ridgeOf(chart(LONG["24h"], 144), 390); assert.ok(r.holes.some(([from]) => from > 150 && from < 250)); assert.equal(r.height(380), null); });
  it("goes through the exact prices, higher is higher", () => { const r = ridgeOf(chart(LONG["24h"], 288), 390); assert.ok(r.y(300) < r.y(200)); assert.ok(r.walked.every((s) => s.y > 0 && s.y < HIGH)); assert.equal(r.top?.price, 102 + 287); assert.equal(r.foot?.price, 99); });
  it("finds the step nearest to a finger or a moment", () => { const r = ridgeOf(chart(LONG["24h"], 288), 390); assert.equal(nearest(r.walked, { atMs: NOW }), 287); assert.equal(nearest(r.walked, { x: r.walked[40]!.x + 0.1 }), 40); assert.equal(nearest([], { x: 3 }), -1); });
  it("nothing recorded is no land at all", () => { const r = ridgeOf(chart(H, 0), 390); assert.deepEqual([r.lands.length, r.walked.length, r.top], [0, 0, null]); });
});
