/**
 * A CHART THAT CANNOT DRAW DOES NOT TAKE THE PAGE WITH IT.
 *
 * The candles are drawn by somebody else's library, from an effect, and they come as a piece of script of their own. Either
 * can fail in one browser and in no other: no canvas, or a piece that is gone because a new version went out. The way of
 * looking is remembered on the device, so whoever chose candles once would lose every coin's page with it, the price, what
 * they hold of it and the word that sells it, and the switch that turns the candles off as well.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { json, NOW, open, PEPE, sec, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { WORLD } from "../../words-world";
import { COIN } from "./words-coin";

const say = sayOf(COIN), world = sayOf(WORLD), AT = sec(NOW) - 60, span = { changePct: 6, volumeUsd: 21_000, buys: 50, sells: 20, buyers: 312, sellers: 200 }, KEPT = "merrymen.candles";
const coin = { token: PEPE, name: "FROG / WETH 1%", venue: "uniswap-v3-robinhood", priceUsd: 0.0000123, reserveUsd: 84_000, fdvUsd: 1_200_000, volume24hUsd: 310_000, change24hPct: 42, buyers24h: 2_100, ageDays: 0.125, graduated: false, onCurve: false, verdict: null, buckets: { m5: span, h1: span, h6: span, h24: span }, poolId: `0x${"9".repeat(64)}`, dex: "uniswap-v3-robinhood" };
const server: Server = {
  feed: { positions: [{ symbol: "FROG", token: PEPE, display_symbol: "FROG", qty: 1, price_usd: 1, value_usdg: 5.6, cost_usdg: 5, price_stale: 0, cost_from_quote: false, price_source: "pool", stop_floor_bps: null }] },
  answer: (url) => {
    const path = url.replace(/^https:\/\/app\.example\.test/, "");
    if (path === "/api/discoveries") return json({ fetchedAt: AT, scanned: 212, indexUnreachable: false, rows: [coin], graduated: 0, fresh: [], chain: { launchpad: true, meta: true, facts: true, clock: true }, verdictsWhy: null, truncated: false, degraded: false });
    if (path.startsWith("/api/tokens/")) return json(path.includes("activity=1") ? { ledger: { symbol: "FROG", holders: [], privateHolders: 0, fillsRead: true }, market: { symbolClash: false, coin }, evidence: null } : { candles: { state: "ok", reason: null, stale: false, candles: [1, 2, 3].map((n) => ({ t: AT - (4 - n) * 3_600, o: 0.00001, h: 0.000013, l: 0.000009, c: 0.000009 + n * 0.000001 })) } });
    return null;
  },
};

describe("whoever sees candles", () => {
  it("sees who made what draws them, with a link, as its licence asks; and nobody else reads about it", async () => {
    const p = await open(`/t/${PEPE}`, server); try {
      const link = () => p.container.querySelector<HTMLAnchorElement>('a[href="https://www.tradingview.com/"]'); assert.equal(link(), null); assert.match(readFileSync(new URL("./Coin.tsx", import.meta.url), "utf8"), /candles && land \? <p className="mk-by">/);
      assert.match(say("candlesBy", { maker: "X" }), /^Candles drawn by X\.$/);
    } finally { await p.done(); }
  });
});

describe("whoever chose candles, in a browser that cannot draw them", () => {
  it("still has the whole page: the price, what they hold, the land and the switch", async () => {
    // This window has nothing of what the library asks a browser for, so it throws while it sets itself up.
    const warned = console.error; let fell = 0; console.error = (...a: unknown[]) => { if (String(a[0]).startsWith("[candles]")) fell++; };
    const p = await open(`/t/${PEPE}`, server, { before: (w) => { w.localStorage.setItem(KEPT, "1"); } });
    try {
      assert.ok(!p.text().includes(world("broke")), `the page is gone: ${p.text()}`); assert.match(p.text(), /FROG/); assert.match(p.text(), /\$5\.60/, "what they hold of it");
      assert.ok(p.text().includes(say("highest")), "the land stands where the candles would"); assert.equal(p.find(say("candles"))?.getAttribute("aria-pressed"), "false", "and the switch says so");
      assert.equal(fell, 1, "they were tried, and did not draw");
      // It is only for this visit: another browser of theirs can draw them, and this one may tomorrow.
      assert.equal(p.dom.window.localStorage.getItem(KEPT), "1");
    } finally { await p.done(); console.error = warned; }
  });
});
