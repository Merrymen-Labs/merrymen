import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { OwnerTrade } from "../../../logic/owner-feed";
import { countOf, daysOf, shown } from "./days";
import { coinsBetween, heightsOf, pictureName, stacksOf } from "./one";

const NOW = new Date(2026, 11, 25, 15).getTime(), H = 3_600_000;
let id = 100;
const t = (o: Partial<OwnerTrade> = {}): OwnerTrade => { id++; const outcome = o.outcome ?? "landed"; return { key: `${id}:${outcome}`, id, kind: "swap", op: "trade", side: "buy", status: "landed", outcome, rule: null, label: null, remedy: null, token: "0xa1", symbol: "PEPE", name: "PEPE", sizeUsdg: 5, cashUsdg: null, realizedUsdg: null, realizedVouched: false, hash: null, atMs: NOW - H, reason: null, ...o }; };

describe("all trades, day by day", () => {
  it("counts real ones and practice apart, and never what was not a trade", () => {
    assert.deepEqual(countOf([t(), t({ outcome: "paper" }), t({ outcome: "refused" }), t({ outcome: "reverted" }), t({ outcome: "dropped" }), t({ outcome: "pending" }), t({ outcome: "unknown" }), t({ op: "vault-in" }), t({ op: "energy" })]), { real: 1, practice: 1, back: 3, way: 2 });
  });
  it("folds what was turned back for the same reason on the same day, and counts it", () => {
    const no = (o: Partial<OwnerTrade> = {}) => t({ outcome: "refused", rule: "daily-cap", ...o });
    const days = daysOf([no(), no({ atMs: NOW - 2 * H }), no({ side: "sell" }), no({ rule: "slippage" }), no({ token: "0xb2" }), no({ atMs: NOW - 24 * H })], NOW);
    assert.deepEqual(days.map((d) => [d.nights, d.lines.map((l) => l.all.length)]), [[0, [2, 1, 1, 1]], [1, [1]]]);
  });
  it("tells two coins of one name apart, and folds nothing it cannot name", () => {
    assert.equal(daysOf([t({ outcome: "refused", token: "0xa1" }), t({ outcome: "refused", token: "0xb2" })], NOW)[0]!.lines.length, 2);
    assert.equal(daysOf([t({ outcome: "refused", token: null, symbol: null }), t({ outcome: "refused", token: null, symbol: null })], NOW)[0]!.lines.length, 2);
  });
  it("never folds what reached the chain or may have cost a fee", () => { for (const outcome of ["landed", "paper", "pending", "reverted", "dropped", "unknown"] as const) assert.equal(daysOf([t({ outcome }), t({ outcome })], NOW)[0]!.lines.length, 2, outcome); });
  it("loses nothing: every row is on some line, and one without a time comes last", () => {
    const all = [t({ atMs: null }), t(), t({ outcome: "refused" }), t({ outcome: "refused" }), t({ atMs: NOW - 60 * H })], days = daysOf(all, NOW); assert.equal(days.flatMap((d) => d.lines.flatMap((l) => l.all)).length, all.length); assert.equal(days.at(-1)!.nights, null);
    assert.equal(shown(all, "all").length, 5); assert.equal(shown(all, "done").length, 3); assert.equal(shown(all, "turned").length, 2);
  });
  it("shows only what was bought or only what was sold, and never counts a try as either", () => {
    const all = [t(), t({ outcome: "paper" }), t({ side: "sell" }), t({ side: null }), t({ outcome: "refused" }), t({ outcome: "reverted", side: "sell" }), t({ outcome: "pending" })];
    assert.deepEqual(shown(all, "bought").map((x) => [x.side, x.outcome]), [["buy", "landed"], ["buy", "paper"]]); assert.deepEqual(shown(all, "sold").map((x) => [x.side, x.outcome]), [["sell", "landed"]]);
    assert.equal(shown(all, "done").length, 4, "one whose side was not recorded went through all the same");
  });
});

describe("one sale, as two heaps", () => {
  const sale = (o: Partial<OwnerTrade> = {}) => t({ side: "sell", cashUsdg: 6.1, realizedUsdg: 1.1, realizedVouched: true, ...o });
  it("only where the result is proven, and only for real money", () => {
    assert.deepEqual([stacksOf(sale())!.costUsd.toFixed(2), stacksOf(sale())!.gotUsd, stacksOf(sale())!.way], ["5.00", 6.1, "more"]); assert.equal(stacksOf(sale({ realizedUsdg: -0.6 }))!.way, "less"); assert.equal(stacksOf(sale({ realizedUsdg: 0 }))!.way, "even");
    for (const o of [{ realizedVouched: false }, { realizedUsdg: null }, { cashUsdg: null }, { outcome: "paper" }, { outcome: "refused" }, { side: "buy" }, { op: "transfer" }, { realizedUsdg: 6.1 }] as Partial<OwnerTrade>[]) assert.equal(stacksOf(sale(o)), null, JSON.stringify(o));
  });
  it("are true to scale, to a part of a coin", () => {
    const h = heightsOf(stacksOf(sale())!, 122), sum = (from: number, to: number) => coinsBetween(from, to, 10).reduce((n, c) => n + c.h, 0); assert.equal(h.got.toFixed(3), "122.000"); assert.equal(h.cost.toFixed(3), "100.000"); assert.equal(h.both, h.cost);
    assert.equal(sum(0, h.cost).toFixed(3), "100.000"); assert.equal(sum(h.both, h.got).toFixed(3), "22.000"); assert.deepEqual(coinsBetween(0, 25, 10), [{ at: 0, h: 10 }, { at: 10, h: 10 }, { at: 20, h: 5 }]); assert.deepEqual(coinsBetween(12, 12, 10), []);
    const lost = heightsOf(stacksOf(sale({ cashUsdg: 0.05, realizedUsdg: -4.95 }))!, 100); assert.equal(lost.got.toFixed(2), "1.00"); assert.equal(lost.cost, 100); assert.equal(coinsBetween(0, lost.got, 10)[0]!.h.toFixed(2), "1.00", "a cent is a sliver, and never a whole coin");
  });
  it("a picture is offered for a gain and a loss alike, never for practice or what is not proven", () => {
    assert.equal(pictureName(sale()), "PEPE"); assert.equal(pictureName(sale({ realizedUsdg: -3 })), "PEPE"); assert.equal(pictureName(sale({ symbol: "T0123456789A", name: "Wisp" })), "Wisp");
    for (const o of [{ outcome: "paper" }, { realizedVouched: false }, { side: "buy" }, { id: null }, { symbol: null, name: null }] as Partial<OwnerTrade>[]) assert.equal(pictureName(sale(o)), null, JSON.stringify(o));
  });
});
