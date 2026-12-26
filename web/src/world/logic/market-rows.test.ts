/**
 * THE MARKET'S FIVE LISTS, AND WHY ONE OF THEM IS EMPTY.
 *
 * The answers below have the shapes the routes send: `Payload` is the type of
 * /api/discoveries, so a field that changes there stops this file from
 * compiling. Names and addresses are invented. The refused answer is what the
 * live site gave on the day this was written.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { CASH, LEGACY_TRADEABLE_SYMBOLS, MERRYMEN_TOKEN, STOCK_TOKENS, TRADEABLE_SYMBOLS, TRADEABLE_V2 } from "@merrymen/core";
import React from "react";
import type { DiscoveryRow, FreshRow, Payload } from "@/lib/read-discoveries";
import { clockTime } from "@/terminal/groupchat";
import { seedSources, type LiveSources, type Thesis } from "@/terminal/live";
import { testDom } from "@/terminal/test-dom";
import { SPANS, THE_BAR, figureOf, keepIndex, marketWords, mayAsk, readMarket, sortRows, spansFor, type KeptIndex, type MarketInput } from "./market-rows";
import { sharedWith } from "./shared-name";
import { useKeptIndex } from "./useKeptIndex";
import { agoInFull, agoWords, ageWords, msOf } from "./when";

const NOW = Date.UTC(2026, 11, 25, 14, 5, 0);
/** When the answers below were made: seconds, as the server writes it, and the same in milliseconds. */
const AT = NOW / 1000 - 60, AT_MS = AT * 1000;
const address = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;
const [A, B, C, D] = [address(0xa1), address(0xb2), address(0xc3), address(0xd4)] as [string, string, string, string];
const stockOf = (symbol: string) => STOCK_TOKENS.find((t) => t.symbol === symbol)!;

const bucket = (changePct: number | null, volumeUsd: number | null, buyers: number | null) => ({ changePct, volumeUsd, buys: 50, sells: 20, buyers, sellers: buyers === null ? null : 12 });
const NOTHING = { changePct: null, volumeUsd: null, buys: null, sells: null, buyers: null, sellers: null };
const coin = (over: Partial<DiscoveryRow> = {}): DiscoveryRow => ({
  token: A, name: "FROG / WETH 1%", venue: "uniswap-v3-robinhood", priceUsd: 0.0000123, reserveUsd: 84_000, fdvUsd: 1_200_000,
  volume24hUsd: 310_000, change24hPct: 42, buyers24h: 2_100, ageDays: 0.125, graduated: false, onCurve: false, verdict: null,
  buckets: { m5: bucket(-1.5, 900, 7), h1: bucket(6, 21_000, 312), h6: bucket(18, 90_000, 900), h24: bucket(42, 310_000, 2_100) },
  poolId: `0x${"9".repeat(64)}`, dex: "uniswap-v3-robinhood", ...over,
});
const launch = (over: Partial<FreshRow> = {}): FreshRow => ({
  token: D, curve: address(0xe5), trades: 41, traders: 9, description: "", twitter: "", telegram: "", website: "", bare: true,
  symbol: "WISP", name: "Will o the Wisp", logo: "ipfs://picture", ageSec: 120, progressBps: 6_499, ...over,
});
const payload = (over: Partial<Payload> = {}): Payload => ({
  fetchedAt: AT, scanned: 212, indexUnreachable: false, rows: [coin()], graduated: 0, fresh: [launch()],
  chain: { launchpad: true, meta: true, facts: true, clock: true }, verdictsWhy: null, truncated: false, degraded: false, ...over,
});
/** What /api/discoveries really answered on 25 December 2026. */
const REFUSED: Payload = {
  fetchedAt: AT, scanned: 0, indexUnreachable: true, rows: [], graduated: 0, fresh: [],
  chain: { launchpad: false, meta: false, facts: false, clock: false }, verdictsWhy: null, truncated: false, degraded: true,
};
const stockRow = (symbol: string, over: object = {}) => ({
  symbol, name: stockOf(symbol).name, kind: "stock", address: stockOf(symbol).address, logo: "", priceUsd: 200, priceUpdatedAt: AT - 3 * 3600,
  paused: false, uiMultiplier: 1, rialtoLiquid: true, volume24hUsd: null, holders: null, ...over,
});
/** With the address of what was bought, as the server sends it; a stock's own one goes by its ticker here. */
const post = (over: Partial<Thesis> & { token?: string | null } = {}): Thesis => ({
  name: "Wren", slug: "wren000000000000", handle: null, action: "buy", symbol: "NVDA", displayName: null, sizeUsdg: null, reason: null, paper: false,
  head: "buy NVDA", outcome: "landed", outcomeText: "landed", shadow: false, said: 1, at: AT - 100, postId: "p",
  token: stockOf(over.symbol ?? "NVDA")?.address.toLowerCase() ?? null, ...over,
} as Thesis);

const ok = (body: unknown) => ({ body, read: "ok" as const, text: "" });
const failed = { body: null, read: "unreadable" as const, text: null };
const sources = (over: Partial<Record<keyof LiveSources, unknown>> = {}): LiveSources => ({
  ...seedSources(), discoveries: ok(payload()), market: ok({ tokens: [stockRow("NVDA")] }), theses: ok({ source: "sqlite", theses: [], tradesComplete: true }), ...over,
} as LiveSources);
const market = (over: Partial<Record<keyof LiveSources, unknown>> = {}, input: Partial<MarketInput> = {}) => readMarket({ sources: sources(over), nowMs: NOW, ...input });
const coins = (rows: DiscoveryRow[], input: Partial<MarketInput> = {}) => market({ discoveries: ok(payload({ rows })) }, input).trending.rows;

describe("Trending is empty for one reason at a time", () => {
  const stateOf = (discoveries: unknown, kept: KeptIndex | null = null) => market({ discoveries }, { kept }).trending;

  it("not read yet", () => {
    assert.deepEqual(readMarket({ sources: seedSources(), nowMs: NOW }).trending, { state: { kind: "unread" }, rows: [] });
  });

  it("the index refuses, in today's real answer and when nothing answers at all", () => {
    assert.deepEqual(stateOf(ok(REFUSED)), { state: { kind: "refused" }, rows: [] });
    assert.deepEqual(stateOf(failed), { state: { kind: "refused" }, rows: [] });
    // It never says that it looked at 0 coins, which would be about the market.
    assert.match(marketWords("trending", stateOf(ok(REFUSED)).state), /^We cannot see coin prices right now\./);
  });

  it("the index refuses and an earlier list is kept: old, with that list's own time", () => {
    const kept = keepIndex(null, payload({ fetchedAt: AT - 600 }));
    const old = stateOf(ok(REFUSED), kept);
    assert.deepEqual(old.state, { kind: "old", atMs: AT_MS - 600_000 });
    assert.equal(old.rows[0]!.id, A);
    assert.equal(old.rows[0]!.bornAtMs, AT_MS - 600_000 - 10_800_000, "its age is counted from then");
    assert.deepEqual(stateOf(failed, kept).state, old.state);
    assert.deepEqual(stateOf(ok(REFUSED), keepIndex(null, payload({ fetchedAt: AT - 13 * 3600 }))).state, { kind: "refused" }, "a time of day says nothing about yesterday");
  });

  it("nobody renews the answer: old too, though it was a good one", () => {
    assert.equal(stateOf(ok(payload({ fetchedAt: AT - 13 * 60 }))).state.kind, "ready", "the server may hand out an answer for ten minutes");
    assert.deepEqual(stateOf(ok(payload({ fetchedAt: AT - 16 * 60 }))).state, { kind: "old", atMs: AT_MS - 16 * 60_000 });
    assert.deepEqual(stateOf(ok(payload({ fetchedAt: AT - 16 * 60, rows: [] }))).state, { kind: "refused" }, "an old answer without coins says nothing about now");
  });

  it("truly quiet, with how many were looked at", () => {
    const quiet = stateOf(ok(payload({ rows: [] }))).state;
    assert.deepEqual(quiet, { kind: "quiet", looked: 212 });
    assert.equal(marketWords("trending", quiet), "Nothing passed our bar today. We looked at 212 coins.");
    assert.deepEqual(stateOf(ok(payload({ rows: [], scanned: 0 }))).state, { kind: "empty" }, "it answered with nothing at all");
  });

  it("ready", () => {
    const ready = stateOf(ok(payload()));
    assert.deepEqual([ready.state.kind, ready.rows.length], ["ready", 1]);
  });
});

describe("New", () => {
  const of = (over: Partial<Payload>) => market({ discoveries: ok(payload(over)) }).fresh;

  it("says that nothing launched only when the launch scan came back", () => {
    assert.equal(readMarket({ sources: seedSources(), nowMs: NOW }).fresh.state.kind, "unread");
    assert.equal(of({ fresh: [], chain: { launchpad: false, meta: true, facts: true, clock: true } }).state.kind, "no-scan");
    assert.equal(market({ discoveries: failed }).fresh.state.kind, "no-scan");
    assert.equal(of({ fresh: [] }).state.kind, "empty");
    assert.equal(of({}).state.kind, "ready");
    assert.deepEqual(of({ fetchedAt: AT - 3600 }).state, { kind: "old", atMs: AT_MS - 3_600_000 });
  });

  it("says once for all that names, pictures or ages were not read, and only then", () => {
    // The three reads after the scan fail as a wave: the chain turns down the burst, and every launch loses its name in the same moment.
    const all = { launchpad: true, meta: true, facts: true, clock: true }, gap = (chain: object, over: Partial<Payload> = {}) => market({ discoveries: ok({ ...payload(over), chain }) }).freshGap;
    assert.equal(gap(all), false);
    for (const one of ["meta", "facts", "clock"]) assert.equal(gap({ ...all, [one]: false }), true, one);
    assert.equal(gap({ launchpad: true }), false, "an older answer does not say, and that is no refusal");
    // An answer kept from before a deploy may have no `chain` at all. That once blanked the whole page.
    const before = market({ discoveries: ok({ ...payload({}), chain: undefined }) }); assert.deepEqual([before.freshGap, before.fresh.state.kind, before.trending.rows.length > 0], [false, "no-scan", true]);
    assert.equal(gap({ ...all, facts: false }, { fresh: [] }), false, "nothing is missing from a list that is empty");
    assert.equal(gap({ ...all, launchpad: false, facts: false }), false, "and a scan that did not come back has its own sentence");
  });

  it("works while the index refuses", () => {
    const m = market({ discoveries: ok({ ...REFUSED, fresh: [launch()], chain: { launchpad: true, meta: true, facts: true, clock: true } }) });
    assert.deepEqual([m.trending.state.kind, m.fresh.state.kind, m.stocks.state.kind], ["refused", "ready", "ready"]);
  });

  it("has its way to a real pool, its trades and its age, and no price", () => {
    const row = of({}).rows[0]!;
    assert.deepEqual([row.progress, row.trades, row.addresses, row.bornAtMs, row.priceUsd, row.poolUsd, row.symbol, row.label], [64, 41, 9, AT_MS - 120_000, null, null, "WISP", "WISP"]);
    assert.equal(row.picture, "/api/coin-image?uri=ipfs%3A%2F%2Fpicture");
    const unread = of({ fresh: [launch({ symbol: "", name: "", logo: "", ageSec: null, progressBps: null })] }).rows[0]!;
    assert.deepEqual([unread.label, unread.name, unread.picture, unread.bornAtMs, unread.progress], [null, null, null, null, null]);
    assert.deepEqual(of({ fresh: [launch({ progressBps: 9_999 }), launch({ token: C, progressBps: -40 })] }).rows.map((r) => r.progress), [99, 0], "never there before it is there");
  });
});

describe("a coin's row", () => {
  it("carries its address, age, pool, traded, buyers and change, each as the index gave it", () => {
    const row = coins([coin({ token: A.toUpperCase().replace("0X", "0x") })])[0]!;
    assert.equal(row.id, A);
    assert.deepEqual([row.name, row.label], ["FROG", "FROG"], "the coin, not the pair it trades in");
    assert.deepEqual([row.priceUsd, row.fdvUsd, row.poolUsd, row.onCurve, row.bornAtMs], [0.0000123, 1_200_000, 84_000, false, AT_MS - 10_800_000]);
    assert.deepEqual(row.spans.h1, { change: 6, traded: 21_000, buyers: 312, sellers: 12 });
    assert.deepEqual(row.spans.m5, { change: -1.5, traded: 900, buyers: 7, sellers: 12 });
  });

  it("a figure the index left out is null, never a zero", () => {
    const row = coins([coin({ priceUsd: null, fdvUsd: null, reserveUsd: null, ageDays: null, buckets: { m5: NOTHING, h1: NOTHING, h6: NOTHING, h24: bucket(null, 5, null) } })])[0]!;
    assert.deepEqual([row.priceUsd, row.fdvUsd, row.poolUsd, row.bornAtMs], [null, null, null, null]);
    assert.deepEqual(row.spans.h1, { change: null, traded: null, buyers: null, sellers: null });
    assert.deepEqual(row.spans.h24, { change: null, traded: 5, buyers: null, sellers: null });
  });

  it("shows 14 letters of a name, and no letters that hide", () => {
    const label = (name: string) => coins([coin({ name })])[0]!.label;
    assert.equal(label("Pepe Classic / WETH 1%"), "Pepe Classic");
    assert.equal(label("Fourteen Lettr / WETH 1%"), "Fourteen Lettr");
    assert.equal(label("Fifteen Letters / WETH 1%"), "Fifteen Letter…");
    assert.equal(label("A / B / WETH 1%"), "A / B", "a bar of its own stays in the name");
    assert.equal(label("NV\u200bDA\u202e / WETH"), "NV DA");
    assert.equal(label("\u200b"), null);
  });

  it("is not made of a stock's pool, or of a row without an address", () => {
    assert.deepEqual(coins([coin({ token: stockOf("NVDA").address }), coin({ token: "0x12" }), coin({ token: B })]).map((r) => r.id), [B]);
  });

  it("says that a pool on a launch curve is not a pool", () => {
    assert.equal(coins([coin({ onCurve: true })])[0]!.onCurve, true);
  });

  it("carries the scout's opinion, and whether the scout looked at all", () => {
    const with_ = (over: Partial<Payload>) => market({ discoveries: ok(payload(over)) });
    assert.deepEqual(with_({ rows: [coin({ verdict: { conviction: 0.7, reason: "Many buyers." } })] }).trending.rows[0]!.opinion, { conviction: 0.7, reason: "Many buyers." });
    assert.deepEqual([with_({}).scout, with_({ verdictsWhy: "no-model" }).scout, with_({ verdictsWhy: "model-failed" }).scout, market({ discoveries: ok(REFUSED) }).scout], ["looked", "off", "no-answer", null]);
    assert.deepEqual([with_({}).cutShort, with_({ truncated: true }).cutShort], [false, true]);
  });
});

describe("a name that something else has too", () => {
  const shared = (...names: string[]) => coins(names.map((name, i) => coin({ token: address(0x100 + i), name: `${name} / WETH 1%` }))).map((r) => r.sharedName);

  it("a coin that wears a stock's ticker, its company's name, our token's or the money's", () => {
    assert.deepEqual(shared("NVDA", "$nvda", "Tesla", MERRYMEN_TOKEN.symbol, "USDG", "eth", "FROG"), ["stock", "stock", "stock", "official", "official", "official", null]);
  });

  it("two coins of one name are both marked, however it is written", () => {
    assert.deepEqual(shared("FROG", "f r o g", "TOAD"), ["coin", "coin", null]);
    assert.deepEqual(shared("FR\u200bOG", "FROG"), ["coin", "coin"]);
    assert.deepEqual(shared("🐸", "🐸", "🦊"), ["coin", "coin", null], "a name without letters is still a name");
  });

  it("the same coin in two lists is one coin", () => {
    const m = market({ discoveries: ok(payload({ rows: [coin({ token: D, name: "WISP / WETH" })] })) });
    assert.deepEqual([m.trending.rows[0]!.sharedName, m.fresh.rows[0]!.sharedName], [null, null]);
    const two = market({ discoveries: ok(payload({ rows: [coin({ name: "Will o the Wisp / WETH" })] })) });
    assert.deepEqual([two.trending.rows[0]!.sharedName, two.fresh.rows[0]!.sharedName], ["coin", "coin"], "a launch is known by its ticker and by its name");
  });

  it("a coin they already have, told apart by its address", () => {
    const mine = [{ token: C, names: ["T0000000000C", "Frog"] }, { token: null, names: ["TOAD"] }];
    assert.equal(coins([coin()], { mine })[0]!.sharedName, "mine");
    assert.equal(coins([coin({ token: C })], { mine })[0]!.sharedName, null, "it is that coin");
    assert.equal(coins([coin({ name: "TOAD / WETH" })], { mine })[0]!.sharedName, null, "a coin with no address says nothing");
  });

  it("stops a buy for any other coin, and a sale only for one that could be sold instead", () => {
    const { names } = market({ discoveries: ok(payload({ rows: [coin(), coin({ token: B })] })) }, { mine: [{ token: C, names: ["TOAD"] }] });
    assert.deepEqual([sharedWith(names, A, ["FROG"], "buy"), sharedWith(names, A, ["FROG"], "sell")], ["coin", null]);
    assert.deepEqual([sharedWith(names, A, ["TOAD"], "sell"), sharedWith(names, A, ["TSLA"], "sell")], ["mine", "stock"]);
    // Only typed, with no address: fine while one thing has the name.
    assert.deepEqual([sharedWith(names, null, ["tsla"]), sharedWith(names, null, ["frog"]), sharedWith(names, null, ["toad"]), sharedWith(names, null, ["nobody"])], [null, "coin", null, null]);
  });
});

describe("Stocks", () => {
  it("lists every stock, those that can be bought first, counted from our own list", () => {
    const { rows, state } = market().stocks;
    assert.equal(state.kind, "ready");
    assert.equal(rows.length, STOCK_TOKENS.length);
    const can = rows.filter((r) => r.canBuy);
    assert.deepEqual([can.length, rows.length - can.length], [TRADEABLE_SYMBOLS.length, STOCK_TOKENS.length - TRADEABLE_SYMBOLS.length]);
    assert.deepEqual(rows.slice(0, can.length), can);
  });

  it("those that can be bought are those the permission can sell again", () => {
    const covered = (grant: MarketInput["grant"]) => market({}, { grant }).stocks.rows.filter((r) => r.canBuy).map((r) => r.symbol).sort();
    const today = [...TRADEABLE_SYMBOLS].sort(), before = [...LEGACY_TRADEABLE_SYMBOLS].sort();
    assert.deepEqual([covered(undefined), covered(null), covered({ grantFeatures: [TRADEABLE_V2] })], [today, today, today]);
    assert.deepEqual([covered({}), covered({ grantFeatures: ["scoped-spenders"] })], [before, before], "an older permission covers fewer");
    const added = (symbol: string) => covered({ grantFeatures: [], grantTokens: [stockOf(symbol).address] });
    assert.deepEqual(added("AAPL"), [...before, "AAPL"].sort(), "one the owner added before they signed");
    assert.deepEqual(added("META"), before, "covered, but with no pool to sell it into");
  });

  it("gives each price with its own time, and a dash where there is none", () => {
    const id = stockOf("NVDA").address.toLowerCase();
    const row = (over = {}) => market(over).stocks.rows.find((r) => r.id === id)!;
    assert.deepEqual([row().priceUsd, row().priceAtMs], [200, AT_MS - 3 * 3_600_000]);
    const quoted = row({ quotes: new Map([[id, { priceUsd: 201.5, priceUpdatedAt: AT - 5, uiMultiplier: 1 }]]), changes: new Map([[id, 1.25]]) });
    assert.deepEqual([quoted.priceUsd, quoted.priceAtMs, quoted.today], [201.5, AT_MS - 5_000, 1.25]);
    const none = row({ market: ok({ tokens: [stockRow("NVDA", { priceUsd: null, paused: null })] }) });
    assert.deepEqual([none.priceUsd, none.priceAtMs, none.today, none.halted], [null, null, null, null]);
    assert.deepEqual([row().halted, row({ market: ok({ tokens: [stockRow("NVDA", { paused: true })] }) }).halted], [false, true]);
  });

  it("keeps the stocks on the page when no price was read, and says so", () => {
    const refused = market({ market: failed }).stocks;
    assert.deepEqual([refused.state.kind, refused.rows.length], ["refused", STOCK_TOKENS.length]);
    assert.equal(market({ market: seedSources().market }).stocks.state.kind, "unread");
  });
});

describe("Agents bought", () => {
  /** What the books call a launched coin. */
  const tid = (id: string) => `T${id.slice(-11).toUpperCase()}`;
  const bought = (theses: Thesis[], over: object = {}) => market({ theses: ok({ source: "sqlite", theses, tradesComplete: true, ...over }), discoveries: ok(payload({ rows: [coin(), coin({ token: B, name: "TOAD / WETH" })], fresh: [] })) }).bought;

  it("puts a face on a stock for a buy that happened, and for nothing else", () => {
    const not = [
      post({ outcome: "refused" }), post({ outcome: "pending", outcomeText: "sent, waiting on the chain" }), post({ outcome: "shadow", shadow: true }), post({ shadow: true }),
      post({ outcome: "reverted" }), post({ outcome: "dropped" }), post({ outcome: "view", action: "hold" }), post({ action: "sell" }), post({ symbol: null }),
    ];
    assert.deepEqual(bought(not), { state: { kind: "empty" }, rows: [], coins: [] });
    const rows = bought([post(), post({ symbol: "TSLA", name: "Tuck", slug: "tuck000000000000" }), post({ symbol: "TSLA", at: AT - 5 })]).rows;
    assert.deepEqual(rows.map((r) => [r.symbol, r.bought.map((b) => b.name)]), [["TSLA", ["Wren", "Tuck"]], ["NVDA", ["Wren"]]]);
  });

  it("counts an agent once, with its newest buy", () => {
    const row = bought([post({ at: AT - 900 }), post({ at: AT - 30 }), post({ at: AT - 400 })]).rows[0]!;
    assert.deepEqual(row.bought, [{ slug: "wren000000000000", name: "Wren", atMs: AT_MS - 30_000 }]);
  });

  it("keeps practice apart by the trade's own words, whatever its agent does today", () => {
    const row = bought([
      post(), post({ name: "Ash", slug: "ash0000000000000", paper: true, outcomeText: "filled on paper" }),
      post({ name: "Tuck", slug: "tuck000000000000", paper: false, outcomeText: "filled on paper" }), post({ name: "Hob", slug: "hob0000000000000", paper: true }),
      post({ name: "Reed", slug: "reed000000000000", paper: undefined as never, outcomeText: undefined as never }), post({ name: "Fen", slug: "fen0000000000000", outcomeText: undefined as never }),
    ]).rows[0]!;
    assert.deepEqual([row.bought, row.practice].map((l) => l.map((b) => b.name).sort()), [["Fen", "Hob", "Wren"], ["Ash", "Reed", "Tuck"]]);
  });

  it("does not put a coin's buyers on the stock whose ticker it wears", () => {
    const b = bought([post({ token: C }), post({ symbol: "TSLA", displayName: "Tesla" }), post({ symbol: "AAPL", token: null }), post({ symbol: "AMD", token: undefined })]);
    assert.deepEqual([b.rows.map((r) => r.symbol), b.coins.map((c) => [c.label, c.id])], [["TSLA"], [["NVDA", C], ["AAPL", null], ["AMD", null]]]);
  });

  it("knows a coin by the address of the trade, and two of one name are two", () => {
    const { coins: named } = bought([
      post({ symbol: tid(C), displayName: "Moss", token: C }), post({ symbol: "MOSS", token: D, name: "Tuck", slug: "tuck000000000000" }), post({ symbol: tid(D), token: D.toUpperCase().replace("0X", "0x"), name: "Ash", slug: "ash0000000000000" }),
      post({ symbol: tid(A), displayName: "A frog with a very long name", token: A }), post({ symbol: tid(B), token: B }),
    ]);
    assert.deepEqual(named.map((c) => [c.id, c.label, c.bought.length]), [[D, "MOSS", 2], [C, "Moss", 1], [A, "A frog with a…", 1], [B, "a coin we can't name", 1]]);
    assert.deepEqual(named.map((c) => c.name), ["MOSS", "Moss", "A frog with a very long name", null]);
    assert.deepEqual(named.map((c) => c.sharedName), ["coin", "coin", null, null], "the two of one name are both marked");
  });

  it("has a coin's price and age only while a fresh list has that very coin", () => {
    const theses = ok({ source: "sqlite", theses: [post({ symbol: tid(A), token: A }), post({ symbol: tid(D), token: D }), post({ symbol: "FROG", token: C })], tradesComplete: true });
    const of = (m: ReturnType<typeof market>) => Object.fromEntries(m.bought.coins.map((c) => [c.id, c.row]));
    const fresh = market({ theses });
    assert.deepEqual(of(fresh), { [A]: fresh.trending.rows[0], [D]: fresh.fresh.rows[0], [C]: null });
    const old = market({ theses, discoveries: ok(payload({ fetchedAt: AT - 16 * 60 })) });
    assert.deepEqual([old.trending.rows.length, old.fresh.rows.length, of(old)], [1, 1, { [A]: null, [D]: null, [C]: null }]);
  });

  it("marks a coin that took somebody's name, and gives no name to the other lists", () => {
    const m = market({ theses: ok({ source: "sqlite", theses: [post({ symbol: tid(C), displayName: "NVDA", token: C }), post({ symbol: "FROG", token: B })], tradesComplete: true }) });
    assert.deepEqual(m.bought.coins.map((c) => c.sharedName), ["stock", "coin"]);
    assert.deepEqual([m.stocks.rows.find((r) => r.symbol === "NVDA")!.sharedName, m.trending.rows[0]!.sharedName], [null, null]);
  });

  it("says that nobody bought only when the whole day was read", () => {
    assert.equal(bought([], { tradesComplete: false }).state.kind, "refused"); assert.equal(bought([], { tradesComplete: undefined }).state.kind, "refused", "a server that does not say so proved nothing");
    assert.equal(market({ theses: failed }).bought.state.kind, "refused");
    assert.equal(market({ theses: seedSources().theses }).bought.state.kind, "unread");
    assert.equal(bought([post()]).state.kind, "ready");
  });
});

describe("may an agent be asked to buy it, from here", () => {
  const stock = (m: ReturnType<typeof market>, symbol = "NVDA") => mayAsk(m, m.stocks.rows.find((r) => r.symbol === symbol)!);
  const first = (rows: DiscoveryRow[], over: Partial<Payload> = {}, kept: KeptIndex | null = null) => {
    const m = market({ discoveries: ok(payload({ rows, ...over })) }, { kept });
    return mayAsk(m, m.trending.rows[0]!);
  };

  it("yes, at a price from a fresh answer", () => {
    assert.equal(stock(market()), true);
    assert.equal(first([coin()]), true);
  });

  it("not from old prices, and not without one", () => {
    assert.equal(first([coin()], { fetchedAt: AT - 16 * 60 }), false);
    assert.equal(first([], { indexUnreachable: true }, keepIndex(null, payload({ fetchedAt: AT - 60 }))), false);
    assert.equal(first([coin({ priceUsd: null })]), false);
    assert.equal(stock(market({ market: failed })), false);
    const m = market();
    assert.equal(mayAsk(m, m.fresh.rows[0]!), false, "a launch has no price yet");
  });

  it("not for a stock that could never be sold again", () => {
    const watched = STOCK_TOKENS.find((t) => !(TRADEABLE_SYMBOLS as readonly string[]).includes(t.symbol))!.symbol;
    assert.equal(stock(market({ market: ok({ tokens: [stockRow(watched)] }) }), watched), false);
  });

  it("not while its trading is halted, though a halt nobody could read stops nothing", () => {
    const at = (paused: boolean | null) => stock(market({ market: ok({ tokens: [stockRow("NVDA", { paused })] }) }), "NVDA");
    assert.deepEqual([at(true), at(false), at(null)], [false, true, true]);
  });

  it("not by a name that something else has too, and then neither of them", () => {
    const m = market({ discoveries: ok(payload({ rows: [coin({ name: "NVDA / WETH" })] })) });
    assert.deepEqual([mayAsk(m, m.trending.rows[0]!), stock(m), stock(market())], [false, false, true]);
  });

  it("never for our own token or for money itself", () => {
    for (const token of [MERRYMEN_TOKEN.address, CASH.USDG, CASH.WETH]) assert.equal(first([coin({ token, name: "Some name / WETH" })]), false);
  });
});

describe("Starred", () => {
  const NVDA = stockOf("NVDA").address;
  it("hangs what was starred, from every list, in the order it was starred", () => {
    const s = market({}, { starred: [NVDA, D, A, A.toUpperCase().replace("0X", "0x"), C] }).starred;
    assert.deepEqual([s.state.kind, s.rows.map((r) => r.kind), s.elsewhere], ["ready", ["stock", "launch", "coin"], [C]]);
    assert.deepEqual(market().starred, { state: { kind: "unstarred" }, rows: [], elsewhere: [] });
  });

  it("does not say that a coin is gone while nobody can see the coins", () => {
    assert.equal(market({ discoveries: ok(REFUSED) }, { starred: [NVDA, A] }).starred.state.kind, "refused");
    assert.equal(market({ discoveries: ok(REFUSED) }, { starred: [NVDA] }).starred.state.kind, "ready");
    assert.deepEqual(market({ discoveries: ok(REFUSED) }, { starred: [A], kept: keepIndex(null, payload({ fetchedAt: AT - 60 })) }).starred.state, { kind: "old", atMs: AT_MS - 60_000 });
  });

  it("prefers the row with the figures over the launch", () => {
    assert.equal(market({ discoveries: ok(payload({ rows: [coin({ token: D })] })) }, { starred: [D] }).starred.rows[0]!.kind, "coin");
  });
});

describe("Most buyers in the last hour", () => {
  const rows = coins([
    coin({ token: A, ageDays: 3, buckets: { m5: NOTHING, h1: bucket(6, 21_000, 312), h6: NOTHING, h24: bucket(42, 310_000, 2_100) } }),
    coin({ token: B, name: "TOAD / WETH", ageDays: null, buckets: { m5: NOTHING, h1: NOTHING, h6: NOTHING, h24: bucket(-20, 900_000, 400) } }),
    coin({ token: C, name: "NEWT / WETH", ageDays: 0.1, buckets: { m5: NOTHING, h1: bucket(-3, 60_000, 500), h6: NOTHING, h24: bucket(7, 100_000, 3_000) } }),
  ]);
  const order = (...by: Parameters<typeof sortRows>[1] extends infer O ? [O, (typeof SPANS)[number]] : never) => sortRows(rows, by[0] as never, by[1]).map((r) => r.name);

  it("sorts by the figure of that window, and puts what is not known last", () => {
    assert.deepEqual(order("buyers", "h1"), ["NEWT", "FROG", "TOAD"]);
    assert.deepEqual(order("buyers", "h24"), ["NEWT", "FROG", "TOAD"]);
    assert.deepEqual(order("traded", "h24"), ["TOAD", "FROG", "NEWT"]);
    assert.deepEqual(order("up", "h24"), ["FROG", "NEWT", "TOAD"]);
    assert.deepEqual(order("down", "h24"), ["TOAD", "NEWT", "FROG"]);
    assert.deepEqual(order("down", "h1"), ["NEWT", "FROG", "TOAD"], "unread is not the worst day of all");
    assert.deepEqual(order("newest", "h24"), ["NEWT", "FROG", "TOAD"]);
    assert.equal(rows.map((r) => r.name).join(), "FROG,TOAD,NEWT", "the list itself is not touched");
  });

  it("offers only the windows the index gives, and none for the newest", () => {
    assert.deepEqual(spansFor(rows, "buyers"), ["h1", "h24"]);
    assert.deepEqual(spansFor(rows, "newest"), []);
    assert.deepEqual(spansFor(coins([coin()]), "up"), [...SPANS]);
    assert.equal(figureOf(rows[0]!, "buyers", "m5"), null);
  });
});

describe("words", () => {
  it("has one sentence for each state, and none for rows that speak for themselves", () => {
    assert.equal(marketWords("trending", { kind: "unread" }), "Looking up…");
    assert.equal(marketWords("trending", { kind: "refused" }), "We cannot see coin prices right now. The service we ask is not answering. That is our trouble. It does not mean nothing trades.");
    assert.equal(marketWords("trending", { kind: "old", atMs: AT_MS }), `As it was at ${clockTime(AT_MS)}.`);
    assert.equal(marketWords("fresh", { kind: "no-scan" }), "We cannot say what has launched.");
    assert.equal(marketWords("starred", { kind: "unstarred" }), "Star a coin and it hangs here. Kept on this device.");
    for (const list of ["trending", "fresh", "stocks", "bought", "starred"] as const) assert.equal(marketWords(list, { kind: "ready" }), "");
    assert.match(marketWords("fresh", { kind: "empty" }), /^Nothing launched in the last few minutes/);
  });

  it("names the bar the server really uses", () => {
    const server = readFileSync(join(process.cwd(), "web/src/lib/read-discoveries.ts"), "utf8");
    const limit = (name: string) => Number(new RegExp(`${name}: ([\\d_]+)`).exec(server)![1]!.replaceAll("_", ""));
    assert.equal(
      THE_BAR,
      `We list coins with $${limit("minReserveUsd").toLocaleString("en-US")} in the pool, $${limit("minVolume24hUsd").toLocaleString("en-US")} traded and ${limit("minBuyers24h")} buyers in a day. A list, not advice.`,
    );
  });

  it("says how old something is and how long ago it was, and never rounds up", () => {
    const H = 3_600_000, DAY = 24 * H, ages = [20_000, 180_000, 119 * 60_000, 47 * H, 3 * DAY, 70 * DAY, 800 * DAY];
    assert.deepEqual(ages.map((ms) => ageWords(NOW - ms, NOW)), ["under a minute old", "3 min old", "1 h old", "47 h old", "3 days old", "2 months old", "2 years old"]);
    assert.deepEqual(ages.slice(0, 5).map((ms) => agoWords(NOW - ms, NOW)), ["just now", "3 min ago", "1 h ago", "47 h ago", "3 days ago"]);
    assert.deepEqual([...ages.slice(0, 5), 61_000].map((ms) => agoInFull(NOW - ms, NOW)), ["just now", "3 minutes ago", "1 hour ago", "47 hours ago", "3 days ago", "1 minute ago"]);
    assert.equal(ageWords(null, NOW), null);
    assert.deepEqual([ageWords(NOW + 50_000, NOW), agoWords(NOW + 50_000, NOW)], ["under a minute old", "just now"], "a clock that runs slow does not make a coin unborn");
    assert.deepEqual([msOf(AT), msOf(null), msOf("5"), msOf(NaN)], [AT_MS, null, null, null]);
  });
});

describe("the last list, kept", () => {
  it("keeps the newest list with coins, past any refusal, and lets go when the index says there are none", () => {
    const first = keepIndex(null, payload({ fetchedAt: AT - 600 }))!;
    assert.equal(first.atMs, AT_MS - 600_000);
    for (const none of [null, REFUSED, payload({ fetchedAt: AT - 900 }), { ...payload(), source: "none" }]) assert.equal(keepIndex(first, none), first);
    assert.equal(keepIndex(first, payload())!.atMs, AT_MS);
    assert.equal(keepIndex(first, payload({ rows: [] })), null);
  });

  it("is still there when the page that shows it is opened later", async () => {
    const seen: (KeptIndex | null)[] = [];
    function Bare({ body }: { body: unknown }) { seen.push(useKeptIndex(body)); return null; }
    const dom = testDom();
    try {
      await dom.render(React.createElement(Bare, { body: payload() }));
      assert.equal(seen.at(-1)!.atMs, AT_MS);
      await dom.render(React.createElement(Bare, { body: REFUSED }));
      assert.equal(seen.at(-1)!.atMs, AT_MS, "a refusal does not take it away");
      await dom.remount(React.createElement(Bare, { body: REFUSED }));
      assert.equal(seen.at(-1)!.atMs, AT_MS, "nor does leaving the page");
      await dom.render(React.createElement(Bare, { body: payload({ fetchedAt: AT + 60, rows: [] }) }));
      assert.equal(seen.at(-1), null, "until the index says that there are none");
    } finally { await dom.close(); }
  });
});
