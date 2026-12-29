/**
 * WHAT THE LISTS OF THE MARKET SAY WHEN SOMETHING IS MISSING, read off the whole app.
 *
 * "We could not ask" was drawn as "there is nothing" three times in this product: coins that had published plenty were
 * said to have published nothing, a launchpad with 940 launches an hour was called quiet, and an index that refused us
 * was a market without coins. Which is which is decided in logic/market-rows.ts and tested there. Here the server is put
 * together by hand (stand-in.ts) and the page is read, because a reason nobody draws helps nobody.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STOCK_TOKENS } from "@merrymen/core";
import { json, NOW, open, PEPE, sec, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { MARKET } from "./words";

const say = sayOf(MARKET), AT = sec(NOW) - 60, D = "0x00000000000000000000000000000000000000d4", WHOLE = { launchpad: true, meta: true, facts: true, clock: true };
type Page = Awaited<ReturnType<typeof open>>;
type Bag = Record<string, unknown>;
const span = (changePct: number, volumeUsd: number, buyers: number) => ({ changePct, volumeUsd, buys: 50, sells: 20, buyers, sellers: 12 });
const coin = (o: Bag = {}) => ({ token: PEPE, name: "FROG / WETH 1%", venue: "uniswap-v3-robinhood", priceUsd: 0.0000123, reserveUsd: 84_000, fdvUsd: 1_200_000, volume24hUsd: 310_000, change24hPct: 42, buyers24h: 2_100, ageDays: 0.125, graduated: false, onCurve: false, verdict: null, buckets: { m5: span(-1.5, 900, 7), h1: span(6, 21_000, 312), h6: span(18, 90_000, 900), h24: span(42, 310_000, 2_100) }, poolId: `0x${"9".repeat(64)}`, dex: "uniswap-v3-robinhood", ...o });
const launch = (o: Bag = {}) => ({ token: D, curve: PEPE, trades: 41, traders: 9, description: "", twitter: "", telegram: "", website: "", bare: false, symbol: "WISP", name: "Will o the Wisp", logo: "ipfs://picture", ageSec: 120, progressBps: 6_499, ...o });
const lists = (o: Bag = {}) => ({ fetchedAt: AT, scanned: 212, indexUnreachable: false, rows: [coin()], graduated: 0, fresh: [launch()], chain: WHOLE, verdictsWhy: null, truncated: false, degraded: false, ...o });
const server = (body: unknown): Server => ({ answer: (url) => (url.replace(/^https:\/\/app\.example\.test/, "") === "/api/discoveries" ? json(body) : null) });
const at = async (where: string, body: unknown, look: (p: Page) => void | Promise<void>) => { const p = await open(where, server(body)); try { await look(p); } finally { await p.done(); } };
/** Everything there is on the page, for the eye and for the ear. */
const all = (p: Page) => `${p.text()} ${[...p.container.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")).join(" ")}`;
const times = (p: Page, words: string) => p.hill().split(words).length - 1;

describe("New", () => {
  it("one bad moment of the chain is said once over the list, and not by every coin about itself", () => at("/markets#new", lists({ fresh: [1, 2, 3].map((n) => launch({ token: `0x00000000000000000000000000000000000000${n}a`, symbol: "", name: "", logo: "", ageSec: null, progressBps: null })), chain: { ...WHOLE, meta: false, facts: false, clock: false } }), (p) => {
    // Thirty rows that each say "unknown" read as thirty broken coins.
    assert.equal(times(p, say("freshGap")), 1, p.text());
    // The coin has a name; it is we who did not get it. So nothing is claimed about the coin, and its address, which is true and still of use, stands in its row.
    assert.equal(p.container.querySelectorAll('a.mk-row-in[href^="/t/0x"]').length, 3); assert.equal(times(p, say("noName")), 3); assert.doesNotMatch(say("noName"), /unnamed|no name/i); assert.doesNotMatch(all(p), /unnamed|no name|published nothing|no socials/i); assert.match(p.text(), /0x0000…001a/);
    // What was counted is still counted.
    assert.match(p.text(), /9 wallets · 41 trades/);
  }));
  it("nothing is said about the chain when it answered", () => at("/markets#new", lists(), (p) => { assert.equal(times(p, say("freshGap")), 0); assert.match(p.text(), /WISP/); }));

  it("a launchpad that could not be read is not called quiet", async () => {
    // The node caps one answer at 10,000 entries, and both sides of every curve trade are more than that on a busy day. So the
    // read fails for good exactly when there is most to see, and the page said that nothing had launched.
    await at("/markets#new", lists({ fresh: [], chain: { launchpad: false, meta: false, facts: false, clock: false } }), (p) => { assert.match(p.hill(), /could not|cannot|can't/i); assert.doesNotMatch(p.hill(), /nothing (has )?launched/i); assert.ok(p.find(say("again"))); });
    await at("/markets#new", lists({ fresh: [] }), (p) => { assert.match(p.hill(), /launched/i); assert.doesNotMatch(p.hill(), /could not|cannot|can't/i); });
  });
});

describe("Trending", () => {
  it("what all of a coin is worth is called fully diluted for the eye and the ear, and nowhere the market cap", () => at("/markets", lists(), (p) => {
    // The index hands out the fully diluted figure wherever it has no circulating supply. Under the other name a coin reads bigger, older and safer than it is.
    assert.ok(p.text().includes(say("valueNote")), p.text()); assert.match(all(p), /Fully diluted value \$1\.2M/); assert.doesNotMatch(all(p), /market ?cap/i);
  }));
  it("a quiet market is one we looked at, and a refusal of the index is ours", async () => {
    // Quiet first: an answer without coins also lets go of the list that was kept from the pages above, so the refusal after it has nothing to show in its place.
    await at("/markets", lists({ fetchedAt: AT + 30, rows: [], fresh: [] }), (p) => { assert.match(p.hill(), /Nothing passed our bar today\.\s*We looked at 212 coins\./); assert.doesNotMatch(p.hill(), /our trouble/i); });
    await at("/markets", lists({ fetchedAt: AT + 40, rows: [], scanned: 0, indexUnreachable: true, fresh: [], chain: { launchpad: false, meta: false, facts: false, clock: false } }), (p) => { assert.match(p.hill(), /That is our trouble\.\s*It does not mean nothing trades\./); assert.doesNotMatch(p.hill(), /Nothing passed our bar/); assert.ok(p.find(say("again"))); });
  });
});

describe("Stocks", () => {
  // Bloom Energy is on our list and nobody publishes a price for it on the chain. "Not read" says that it is our trouble and will pass.
  const none = STOCK_TOKENS.find((t) => t.chainlinkFeed === null)!, some = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!;
  const stock = (t: typeof none, priceUsd: number | null) => ({ symbol: t.symbol, name: t.name, kind: "stock", address: t.address, logo: "", priceUsd, priceUpdatedAt: priceUsd === null ? null : AT, paused: false, uiMultiplier: 1, rialtoLiquid: true, volume24hUsd: null, holders: null });
  const row = (p: Page, t: typeof none) => { const e = p.container.querySelector<HTMLElement>(`a.mk-row-in[href="/t/${t.address.toLowerCase()}"]`); assert.ok(e, `${t.symbol} is not in: ${p.text()}`); return `${e.textContent} ${e.getAttribute("aria-label")}`; };
  const look = async (rows: unknown[], see: (p: Page) => void) => { const p = await open("/markets#stocks", { answer: (url) => (url.endsWith("/api/market") ? json({ source: "db", tokens: rows }) : null) }); try { see(p); } finally { await p.done(); } };
  it("one that has no published price is told apart from one whose price we could not read", () => look([stock(none, null), stock(some, null)], (p) => {
    assert.ok(row(p, none).includes(say("priceNone"))); assert.ok(!row(p, none).includes(say("priceUnread"))); assert.ok(row(p, some).includes(say("priceUnread"))); assert.ok(!row(p, some).includes(say("priceNone")));
  }));
  it("and a price that somebody does give for it is shown like any other", () => look([stock(none, 31.5)], (p) => { assert.match(row(p, none), /\$31\.50/); assert.ok(!row(p, none).includes(say("priceNone"))); }));
});
