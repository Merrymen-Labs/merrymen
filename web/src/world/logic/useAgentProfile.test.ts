/**
 * AN AGENT'S PAGE, ASKED WITHOUT A PAGE.
 *
 * terminal/profile-render.test.ts holds most of these rules through the old
 * drawing. This asks the hooks themselves, so a new drawing keeps them when
 * the old one is gone: which list is unread and which is empty, whose dollars
 * may be shown, and which stretch of time a line really covers.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import React, { act } from "react";
import { json, testDom } from "@/terminal/test-dom";
import type { ProfileAgent } from "@/terminal/profile-view";
import { useAgentProfile } from "./useAgentProfile";
import { useGrowthChart } from "./useGrowthChart";

const originalFetch = globalThis.fetch;
let ui: ReturnType<typeof testDom>;
let page: ReturnType<typeof useAgentProfile>;
let chart: ReturnType<typeof useGrowthChart>;
beforeEach(() => {
  ui = testDom();
  globalThis.fetch = (async () => json({}, 404)) as typeof fetch;
});
afterEach(async () => { await ui.close(); globalThis.fetch = originalFetch; });

const DAY = 86_400;
const now = () => Math.floor(Date.now() / 1000);
const agent = (over: Partial<ProfileAgent> = {}) => ({
  slug: "0123456789abcdef", name: "Tuck", handle: null, owner: null, pnlBps: 210, curve: [1, 1.02], landed: 4, last: null,
  glance: { id: "trencher", label: "new pairs" }, thesis: "", mode: "live", curveKind: "growth", contributionsEvidenced: true,
  recentTrades: [], activityRead: true, publicBook: true, ...over,
}) as ProfileAgent;
const sale = (id: string, bps: number | null) =>
  ({ id, action: "sell", symbol: "PEPE", displayName: null, at: now() - 60, paper: false, sizeUsdg: 5, realizedPnlBps: bps, realizedPnlUsdg: null }) as never;

const Page = (props: Parameters<typeof useAgentProfile>[0]) => { page = useAgentProfile(props); return null; };
const Chart = (props: Parameters<typeof useGrowthChart>[0]) => { chart = useGrowthChart(props); return null; };
const open = (over: Partial<ProfileAgent> = {}, isMine = false) => ui.render(React.createElement(Page, { agent: agent(over), theses: [], isMine }));
const drawn = (over: Partial<ProfileAgent>) => ui.render(React.createElement(Chart, { agent: agent(over) }));

describe("what an agent's page may say", () => {
  it("a list nobody read, one that failed and an empty one are three things", async () => {
    await open({ recentTrades: undefined });
    assert.deepEqual([page.topTradesPhase, page.tradesPhase], ["absent", "loading"]);
    await open({ topTrades: [], topTradesRead: false, activityRead: false });
    assert.deepEqual([page.topTradesPhase, page.tradesPhase], ["unread", "unread"]);
    assert.deepEqual(page.tradeNotes, [], "nothing is said about a list that was not read");
    await open({ topTrades: [], topTradesRead: true });
    assert.deepEqual([page.topTradesPhase, page.tradesPhase], ["none", "ready"]);
    await open({ topTrades: [sale("1", 100)], topTradesRead: true });
    assert.equal(page.topTradesPhase, "ready");
  });

  it("an empty list of positions says private, unread or none", async () => {
    await open({ publicBook: false });
    assert.equal(page.noPositions, "This agent keeps its positions private.");
    await open({ holdingsRead: false });
    assert.equal(page.noPositions, "Public holdings are unavailable right now.");
    await open();
    assert.equal(page.noPositions, "No current positions reported.");
  });

  it("dollars only from a published book, and a sale with no return says which absence it is", async () => {
    await open({ publicBook: false, recentTrades: [sale("1", null)] });
    assert.equal(page.showMoney, false);
    assert.equal(page.tradeNotes[0], "Trade sizes are private.");
    assert.equal(page.tradeNotes.at(-1), "A sale with no return is one whose cost could not be confirmed.");
    await open({ recentTrades: [sale("1", 100)] });
    assert.equal(page.showMoney, true);
    assert.equal(page.tradeNotes.some((words) => /private|no return/.test(words)), false);
  });
});

describe("which stretch of time the growth line covers", () => {
  const points = () => [[41 * DAY, 1], [8 * DAY, 1.1], [2 * DAY, 1.2], [3_600, 1.25], [0, 1.3]].map(([ago, g]) => ({ at: now() - ago!, g: g! }));
  const windows = () => { assert.ok(chart.phase === "windows"); return chart; };

  it("opens on the whole period, and says it is the period of the return above", async () => {
    await drawn({ growthPoints: points(), growthComplete: true });
    assert.equal(windows().active, "ALL");
    assert.deepEqual((windows().slice as { values: number[] }).values, [1, 1.1, 1.2, 1.25, 1.3]);
    assert.match(windows().says, /over this whole trading period, .* It covers the same period as the net return above/);
  });

  it("A CHOSEN PERIOD DRAWS THAT PERIOD ONLY, and no longer claims the other one", async () => {
    await drawn({ growthPoints: points(), growthComplete: true });
    await act(async () => windows().setPicked("24H"));
    assert.equal(windows().active, "24H");
    assert.deepEqual((windows().slice as { values: number[] }).values, [1.2, 1.25, 1.3], "from the last reading before it began");
    assert.match(windows().says, /over the last 24 hours, adjusted for deposits and withdrawals\.$/);
  });

  it("a period it cannot back is closed, and says why", async () => {
    await drawn({ growthPoints: points().slice(2), growthComplete: false });
    const why = Object.fromEntries(windows().windows.map((w) => [w.id, w.available ? "open" : windows().whyNot(w)]));
    assert.deepEqual(why, {
      "24H": "open",
      "7D": "This agent's history does not reach back 7 days.",
      "30D": "This agent's history does not reach back 30 days.",
      ALL: "Only the most recent part of this period was read.",
    });
    assert.equal(windows().active, "24H", "the longest one it can");
  });

  it("a server from before the periods: its line, and only what is known about it", async () => {
    await drawn({ growthPoints: undefined });
    assert.equal(chart.phase, "plain");
    assert.deepEqual(chart.phase === "plain" && chart.values, [1, 1.02]);
  });
});
