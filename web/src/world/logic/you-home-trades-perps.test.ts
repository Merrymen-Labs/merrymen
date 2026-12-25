/**
 * WHOSE PAGE THIS IS, ONE LINE OF A TRADE LIST, AND A PERPS PICTURE — asked of
 * the lifted logic, without the old drawings around it.
 *
 * The order in which the owner's pages ask their questions is the point: an
 * owner whose agent is stopped, or whose book has not landed, is never offered
 * a new one.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import React, { act } from "react";
import { autonomyOf } from "@merrymen/core";
import type { ChartResponse } from "@/lib/perps-chart-data";
import type { LiveMine, LiveToken, Thesis } from "@/terminal/live";
import type { StoppedOwner } from "@/terminal/owner-state";
import type { SwapRow } from "@/terminal/swaps";
import { json, testDom } from "@/terminal/test-dom";
import { useHome } from "./useHome";
import { usePerpsChart } from "./usePerpsChart";
import { swapAge, swapLineOf, useSwaps } from "./useSwaps";
import { useYou } from "./useYou";

const originalFetch = globalThis.fetch;
let ui: ReturnType<typeof testDom>;
beforeEach(() => { ui = testDom(); globalThis.fetch = (async () => json({}, 404)) as typeof fetch; });
afterEach(async () => { await ui.close(); globalThis.fetch = originalFetch; });

/** Run one hook and hand back what it says now. */
function on<P extends object, V>(hook: (props: P) => V) {
  let now!: V;
  const Bare = (props: P) => { now = hook(props); return null; };
  return { ask: async (props: P) => { await ui.render(React.createElement(Bare as React.FC<P>, props)); return now; }, now: () => now };
}

const owner = (over: Partial<LiveMine> = {}): LiveMine => ({
  name: "Wren", slug: "0123456789abcdef", handle: null, owner: "0x1234567890abcdef1234567890abcdef12345678", equity: 110, chg24: 10, mode: "trencher",
  thesis: null, moves: [], glance: { id: "custom", label: "" }, positions: [], history: [], autonomy: autonomyOf({ mode: null, liveBlocker: null }), ...over,
});
const stopped: StoppedOwner = { name: "Wren", slug: "0123456789abcdef", stored: false, restart: { href: "/create", label: "Start it again" }, profile: "/a/wren" };

describe("whose page this is, asked in this order", () => {
  it("the owner's own page", async () => {
    const you = on(useYou);
    const phase = async (props: Parameters<typeof useYou>[0]) => (await you.ask(props)).phase;
    assert.equal(await phase({ mine: owner(), stoppedAgent: stopped, hasAgent: true, checking: true }), "ready");
    assert.equal(await phase({ mine: null, stoppedAgent: stopped, hasAgent: true, checking: true }), "stopped");
    assert.equal(await phase({ mine: null, hasAgent: true, checking: true }), "fetching");
    assert.equal(await phase({ mine: null, checking: true }), "checking");
    assert.equal(await phase({ mine: null }), "none", "and only then an invitation");
  });

  it("home, where a read still out comes before an agent whose numbers have not landed", async () => {
    const home = on(useHome);
    const shows = async (props: Partial<Parameters<typeof useHome>[0]>) => (await home.ask({ mine: null, hasAgent: false, ...props })).shows;
    assert.equal(await shows({ mine: owner(), stopped, checking: true, hasAgent: true }), "agent");
    assert.equal(await shows({ stopped, checking: true, hasAgent: true }), "stopped");
    assert.equal(await shows({ checking: true, hasAgent: true }), "checking");
    assert.equal(await shows({ hasAgent: true }), "waiting");
    assert.equal(await shows({}), "none");
    const mood = async (props: Partial<Parameters<typeof useHome>[0]>) => (await home.ask({ mine: null, hasAgent: false, ...props })).mood.word;
    assert.equal(await mood({ stopped, phase: "no-agent" }), "Stopped", "and never greeted as somebody new");
    assert.equal(await mood({ phase: "failed", hasAgent: true }), "Offline");
    assert.equal(await mood({ phase: "no-agent", checking: true }), "…");
  });

  it("the owner's figures: the day's change from yesterday's worth, the whole address behind its short form", async () => {
    const at = Math.floor(Date.now() / 1000);
    const move = (over: Partial<Thesis>) => ({ action: "buy", outcome: "landed", sizeUsdg: 5, at, ...over }) as Thesis;
    const you = await on(useYou).ask({ mine: owner({ moves: [move({}), move({ outcome: "refused" }), move({ outcome: "pending" })] }) });
    assert.ok(you.phase === "ready");
    assert.equal(you.change, 10);
    assert.equal(you.ownerLabel, "0x1234…5678");
    assert.equal(you.spent, 5, "only what landed is spent");
  });

  it("under a money check there is no change of the day, and nothing to renew", async () => {
    const recovery = { tradingPaused: true, state: "history-only", history: "available", memory: "preserved" } as LiveMine["recovery"];
    const home = on(useHome);
    const autonomy = { ...owner().autonomy, expiresSoon: { days: 1 } } as LiveMine["autonomy"];
    const well = await home.ask({ mine: owner({ autonomy }), hasAgent: true, onResign() {} });
    assert.deepEqual([well.chg, typeof well.renew], [10, "function"]);
    const held = await home.ask({ mine: owner({ autonomy, recovery }), hasAgent: true, onResign() {} });
    assert.deepEqual([held.recovery, held.chg, held.renew], [recovery, null, false]);
  });
});

describe("one line of a list of trades", () => {
  const row = (over: Partial<SwapRow> = {}): SwapRow => ({
    id: "1", tradeId: 7, fillCashUsdg: 6.1, op: "trade", side: "sell", status: "filled", symbol: "PEPE", displayName: null, at: 1_790_000_000,
    paper: false, sizeUsdg: 5, realizedBps: null, realizedUsd: 1.1, reason: null, why: null, ...over,
  });
  const tokens = [{ id: "0xaa", symbol: "pepe", name: "Pepe Classic" }] as unknown as LiveToken[];

  it("cash that moved is not a trade, and has no coin", () => {
    const line = swapLineOf({ row: row({ op: "transfer", symbol: null }), tokens, showMoney: true });
    assert.equal(line.phase, "move");
    assert.deepEqual(line.phase === "move" && line.words, { pill: "Transfer", line: "Sent out of the account" });
  });

  it("a private book shows no size and no dollars of a result", () => {
    const line = swapLineOf({ row: row(), tokens, showMoney: false });
    assert.ok(line.phase === "swap");
    assert.deepEqual([line.size, line.chip, line.name], [null, null, "Pepe Classic"]);
    const own = swapLineOf({ row: row(), tokens, showMoney: true });
    assert.ok(own.phase === "swap");
    assert.deepEqual([own.size, own.chip], ["$5.00", { text: "+$1.10", tone: "up" }]);
  });

  it("a picture of a profit is offered for a measured real sale only", () => {
    const card = (over: Partial<SwapRow>) => { const line = swapLineOf({ row: row(over), tokens, showMoney: true }); return line.phase === "swap" && line.card; };
    assert.deepEqual(card({}), { tradeId: 7, symbol: "PEPE" });
    assert.equal(card({ paper: true }), null);
    assert.equal(card({ realizedUsd: null }), null);
  });

  it("a time nobody read is no time", () => {
    assert.equal(swapAge(null, 0), null);
    assert.equal(swapAge(Number.NaN, 0), null);
    assert.deepEqual(swapAge(1_790_000_000, 1_790_000_240_000), { iso: "2026-09-21T14:13:20.000Z", title: swapAge(1_790_000_000, 0)!.title, text: "4m" });
  });

  it("another kind starts at the top of its own list, and pictures are the owner's alone", async () => {
    const rows = Array.from({ length: 12 }, (_, i) => row({ id: String(i), at: 1_790_000_000 - i }));
    const list = on(useSwaps);
    await list.ask({ rows, showMoney: true, emptyTitle: "Nothing yet." });
    assert.deepEqual([list.now().shown.length, list.now().onPnlCard], [8, undefined]);
    await act(async () => list.now().toggleExpanded());
    assert.equal(list.now().shown.length, 12);
    await act(async () => list.now().pickTab("buys"));
    assert.deepEqual([list.now().expanded, list.now().empty], [false, "No buys in this list."]);
    await list.ask({ rows, showMoney: false, emptyTitle: "Nothing yet.", allowPnlCards: true });
    assert.equal(list.now().onPnlCard, undefined, "a private book makes no picture for a visitor");
    await list.ask({ rows, showMoney: true, emptyTitle: "Nothing yet.", allowPnlCards: true });
    assert.equal(typeof list.now().onPnlCard, "function");
  });
});

describe("a perps market's picture", () => {
  const at = 1_790_000_000_000;
  const data = (over: Partial<ChartResponse> = {}): ChartResponse => ({
    state: "ok", owner: null, account: null, market: "BTC-PERP", book: "paper", window: "24h", generatedAtMs: at,
    candles: { state: "ok", bars: [{ timeMs: at - 43_200_000, open: 100, high: 120, low: 90, close: 110 }], gaps: [], stale: false, asOfMs: at }, entries: [], unknownFills: 0, truncated: false, ...over,
  });

  it("an unread history infers no price, and an empty one is not unread", async () => {
    const chart = on(usePerpsChart);
    assert.equal((await chart.ask({ data: data({ state: "unreadable" }) })).phase, "unreadable");
    assert.equal((await chart.ask({ data: data({ candles: { ...data().candles, state: "unreadable" } }) })).phase, "unreadable");
    const none = await chart.ask({ data: data({ candles: { ...data().candles, state: "none", bars: [] } }) });
    assert.deepEqual([none.phase, none.phase === "ready" && none.hasPrices], ["ready", false]);
  });

  it("places a price and an hour where they belong, and an entry outside the candles stays in sight", async () => {
    const chart = await on(usePerpsChart).ask({ data: data({ entries: [{ id: "1", timeMs: at, price: 200, priceExact: "200", size: "1", side: "long", book: "paper", epoch: 1, attribution: "", kind: "open" }] }) });
    assert.ok(chart.phase === "ready");
    assert.deepEqual([chart.width, chart.plotRight, chart.x(at), chart.x(at - 86_400_000)], [810, 716, 716, 18]);
    assert.equal(chart.lower, 79);
    assert.ok(chart.y(200) > 32 && chart.y(200) < chart.y(120), "higher prices higher up, and inside the frame");
    assert.deepEqual(chart.ticks, [0, 1, 2, 3, 4]);
  });
});
