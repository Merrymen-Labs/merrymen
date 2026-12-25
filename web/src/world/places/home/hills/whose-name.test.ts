/**
 * WHAT A COIN IN THE BAG IS CALLED, AND WHICH PAGE ITS NAME OPENS, read off the whole app.
 *
 * The books know a launched coin as "T" and the end of its address; its ticker comes beside that. The list once printed the
 * one instead of the other. It also looked for the coin's page by its ticker, and anybody can launch a coin with a ticker
 * that somebody holds: its name then led to a stranger's coin. So a name leads to the address in the books, or nowhere.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { json, NOW, open, sec, type Server } from "../../../stand-in";
import { sayOf } from "../../../words";
import { holdingsOf } from "./holding";
import { HILLS } from "./words";

const say = sayOf(HILLS), SWARM = "0x7eebda046d451bc7a7d12491eff72a861aa8136e", SWARM_ID = "TA861AA8136E", STRANGER = `0x${"1".repeat(40)}`;
const held = (o: Record<string, unknown> = {}) => ({ symbol: SWARM_ID, token: SWARM, display_symbol: "SWARM", qty: 1, price_usd: 1, value_usdg: 5.6, cost_usdg: 5, price_stale: 0, cost_from_quote: false, price_source: "pool", stop_floor_bps: null, ...o });
const span = { changePct: 6, volumeUsd: 21_000, buys: 50, sells: 20, buyers: 312, sellers: 12 };
const listed = (token: string, name: string) => ({ token, name: `${name} / WETH 1%`, venue: "uniswap-v3-robinhood", priceUsd: 1, reserveUsd: 84_000, fdvUsd: 1_200_000, volume24hUsd: 310_000, change24hPct: 42, buyers24h: 2_100, ageDays: 0.125, graduated: false, onCurve: false, verdict: null, buckets: { m5: span, h1: span, h6: span, h24: span }, poolId: `0x${"9".repeat(64)}`, dex: "uniswap-v3-robinhood" });
/** The bag of an owner, and the coins that our lists have. */
async function bag(positions: unknown[], coins: unknown[]) {
  const server: Server = { feed: { positions }, answer: (url) => (url.endsWith("/api/discoveries") ? json({ fetchedAt: sec(NOW) - 60, scanned: 212, indexUnreachable: false, rows: coins, graduated: 0, fresh: [], chain: { launchpad: true, meta: true, facts: true, clock: true }, verdictsWhy: null, truncated: false, degraded: false }) : null) }, p = await open("/home#holdings", server);
  try { const rows = [...p.container.querySelectorAll(".hl-coin .hl-name")].map((e) => [e.textContent, e.querySelector("a")?.getAttribute("href") ?? null]); return { rows, text: p.hill() }; } finally { await p.done(); }
}

describe("a coin in the bag", () => {
  it("has the ticker from the books, and opens its own page, whatever our lists call it", async () => {
    const { rows, text } = await bag([held()], [listed(STRANGER, "SWARM"), listed(SWARM, "RENAMED")]);
    assert.deepEqual(rows, [["SWARM", `/t/${SWARM}`]]); assert.ok(!text.includes(SWARM_ID), "what the books call it is for the books");
  });
  it("opens nothing where no list of ours has it, and never the coin that has only its ticker", async () => { assert.deepEqual((await bag([held()], [listed(STRANGER, "SWARM")])).rows, [["SWARM", null]]); });
  it("opens nothing either where an older server says no address: a name alone is anybody's", async () => { assert.deepEqual((await bag([held({ symbol: "SWARM", token: null })], [listed(STRANGER, "SWARM")])).rows, [["SWARM", null]]); });
  it("without a ticker it is a coin that we cannot name, and neither its mark in the books nor its address is passed off as one", async () => {
    for (const display_symbol of [null, "", SWARM_ID, SWARM_ID.toLowerCase(), SWARM]) { const { rows, text } = await bag([held({ display_symbol })], []); assert.deepEqual(rows, [[say("noName"), null]], String(display_symbol)); assert.ok(!new RegExp(`${SWARM_ID}|${SWARM}`, "i").test(text), String(display_symbol)); }
  });
  it("whose ticker breaks the line or hides letters is read as one line, and the mark in the books stays what an order carries", () => {
    const one = (o: Record<string, unknown>) => holdingsOf({ positions: [held(o)] })![0]!; assert.equal(one({ display_symbol: "line\nbreak" }).name, "line break"); assert.equal(one({ display_symbol: "SW\u200bARM" }).name?.replace(/\s/g, ""), "SWARM"); assert.deepEqual([one({}).name, one({}).symbol], ["SWARM", SWARM_ID]);
  });
});
