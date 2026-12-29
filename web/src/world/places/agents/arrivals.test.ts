/**
 * SOMETHING NEW IS SEEN COMING IN, AND NOTHING ELSE MOVES, in the whole app with a server put together by hand.
 *
 * Every post once had its time in its key, so every read handed the page forty new rows: all of them came in again, and
 * "which of these is new?" had no answer. Now a post keeps its key, a real trade is new when its newest fill is, and the
 * page marks what it has drawn. How a key is kept is held in terminal/feed-fresh.test.ts. That the page asks at the right
 * moment is held here: if it marked anything else than it looks up, every trade would come in again with every read.
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { act } from "react";
import { forgetKeysForTest } from "@/terminal/beat";
import { forgetSeenForTest } from "@/terminal/feed-fresh";
import { json, NOW, open, sec, type Server } from "../../stand-in";

type Page = Awaited<ReturnType<typeof open>>;
const MIN = 60;
/** A buy, as the server sends it: `ago` in seconds before the clock of this test, and its times in seconds too. */
const buy = (symbol: string, ago: number, o: Record<string, unknown> = {}) => { const at = sec(NOW) - ago; return { name: "Wren", slug: "wren", handle: null, handleVerified: false, head: `buy ${symbol}`, action: "buy", symbol, displayName: null, token: null, paper: false, sizeUsdg: null, outcome: "landed", outcomeText: "bought", shadow: false, reason: `Buyers came back to ${symbol}.`, post: null, said: 1, at, firstAt: at, unchangedSince: at, postId: symbol.padEnd(32, "0"), entryPriceUsd: null, realizedPct: null, realizedUsd: null, markUsd: null, mcapUsd: null, moreNames: false, trencher: false, ...o }; };
const server = (theses: unknown[]): Server => ({ answer: (url) => (url.replace(/^https:\/\/app\.example\.test/, "") === "/api/theses" ? json({ source: "db", theses, tradesComplete: true }) : null) });
/** The coin of every row, and whether that row comes in now. */
const drawn = (p: Page) => Object.fromEntries([...p.container.querySelectorAll(".ag-news > .ag-w")].map((e) => [/\b(TSLA|NVDA|AAPL)\b/.exec(e.textContent ?? "")?.[1] ?? "?", e.classList.contains("ag-l-new")]));
/** The server answers this from now on, half a minute goes by, and the page asks again as it does when somebody comes back to it. */
const again = async (p: Page, theses: unknown[]) => { p.now(server(theses)); p.later(31_000); const asked = p.sent.length; await act(async () => { document.dispatchEvent(new p.dom.window.Event("visibilitychange")); }); await p.settle(); assert.ok(p.sent.slice(asked).some((s) => s.url.endsWith("/api/theses")), "nobody asked again"); };
const look = async (theses: unknown[], see: (p: Page) => Promise<void> | void) => { const p = await open("/feed", server(theses)); try { await see(p); } finally { await p.done(); } };

describe("Just now, read again and again", () => {
  beforeEach(() => { forgetKeysForTest(); forgetSeenForTest(); });
  const tsla = buy("TSLA", 9 * MIN), nvda = buy("NVDA", 4 * MIN), aapl = buy("AAPL", 2 * MIN);

  it("the first read is the page and no news; then only what arrived comes in, and once", () => look([tsla], async (p) => {
    assert.deepEqual(drawn(p), { TSLA: false }); await again(p, [nvda, tsla]); assert.deepEqual(drawn(p), { NVDA: true, TSLA: false }); await again(p, [aapl, nvda, tsla]); assert.deepEqual(drawn(p), { AAPL: true, NVDA: false, TSLA: false });
  }));
  it("whoever goes somewhere else and comes back sees nothing come in twice", () => look([tsla], async (p) => {
    await again(p, [nvda, tsla]); await p.go("/leaders"); assert.deepEqual(drawn(p), {}); await p.go("/feed"); assert.deepEqual(drawn(p), { NVDA: false, TSLA: false });
  }));
  it("a second buy under the same post is news, once", () => look([nvda, tsla], async (p) => {
    // Same coin, same reason: the server puts it into the same row, with a count and a newer time.
    const twice = buy("TSLA", 30, { said: 2, firstAt: sec(NOW) - 9 * MIN }); await again(p, [twice, nvda]); assert.deepEqual(drawn(p), { TSLA: true, NVDA: false }); assert.match(p.hill(), /2 times, the last just now/);
    await again(p, [twice, aapl, nvda]); assert.deepEqual(drawn(p), { TSLA: false, AAPL: true, NVDA: false });
  }));
  it("a trade that was turned back again and again does not come in with every try", () => look([buy("TSLA", 9 * MIN, { outcome: "refused", outcomeText: "past today's spending cap" })], async (p) => {
    await again(p, [buy("TSLA", 20, { outcome: "refused", outcomeText: "past today's spending cap", said: 2, firstAt: sec(NOW) - 9 * MIN, unchangedSince: sec(NOW) - 9 * MIN })]); assert.deepEqual(drawn(p), { TSLA: false }); assert.match(p.hill(), /2 times in 9 min/);
  }));
});

describe("how long ago", () => {
  it("one trade is as old in the news as on the page of its agent, and never 56 years", async () => {
    // "It says 20688d, while when I click the agent itself it tells the trade was 2 minutes ago." The time of a post is in
    // seconds; the news took it for milliseconds, and every row had the age of the clock itself.
    forgetKeysForTest(); forgetSeenForTest(); const one = buy("TSLA", 2 * MIN), profile = { name: "Wren", slug: "wren", handle: null, mode: "live", how: null, beatAt: sec(NOW) - 20, landed: 1, filledPaper: 0, pnlBps: null, unrankedWhy: null, gas: { usdg: null, unpricedTrades: 0 }, funded: true, contributionsEvidenced: true, publicBook: false, holdingsRead: true, holdings: [], growth: [], growthComplete: true, recentTrades: [], activityRead: true, topTrades: [], topTradesRead: true, theses: [one], thesesRead: true };
    const p = await open("/feed", { answer: (url, init) => (url.endsWith("/api/agents/wren") ? json(profile) : server([one]).answer!(url, init)) });
    try { assert.match(p.hill(), /Wren bought TSLA.*2 min ago/); await p.go("/a/wren"); assert.match(p.hill(), /Bought TSLA.*2 min ago/); assert.doesNotMatch(p.hill(), /years/); } finally { await p.done(); }
  });
});
