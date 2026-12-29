import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CASH, MERRYMEN_TOKEN, STOCK_TOKENS } from "@merrymen/core";
import type { LiveToken } from "@/terminal/live";
import type { AnyRow, CoinRow, Market, StockRow } from "../../logic/market-rows";
import { knownAs, TAKEN } from "../../logic/shared-name";
import { askFor, asksIn, coinAt, letsOf, ownCoins, sizesUpTo, tickerOf } from "./coin-read";

const A = `0x${"a".repeat(40)}`, B = `0x${"b".repeat(40)}`, NVDA = STOCK_TOKENS.find((s) => s.symbol === "NVDA")!;
const row = (o: Partial<CoinRow> = {}): CoinRow => ({ id: A, kind: "coin", label: "PEPE", name: "PEPE", priceUsd: 0.01, fdvUsd: 1, poolUsd: 1, onCurve: false, bornAtMs: 0, spans: {} as CoinRow["spans"], sharedName: null, graduated: true, venue: null, opinion: null, ...o });
const market = (rows: AnyRow[], o: Partial<Market> = {}): Market => ({ trending: { state: { kind: "ready" }, rows: rows.filter((r) => r.kind === "coin") }, fresh: { state: { kind: "ready" }, rows: rows.filter((r) => r.kind === "launch") }, stocks: { state: { kind: "ready" }, rows: rows.filter((r) => r.kind === "stock") }, names: [...TAKEN, ...rows.flatMap((r) => knownAs(r.id, "coin", [r.name]))], ...o }) as unknown as Market;
const ask = (r: AnyRow | null, o: { ticker?: string | null; m?: Market; id?: string; names?: string[] } = {}) => askFor({ market: o.m ?? market(r ? [r] : []), row: r, id: o.id ?? r?.id ?? A, ticker: o.ticker === undefined ? "PEPE" : o.ticker, names: o.names ?? [] });

describe("which coin an address means", () => {
  const token = { id: A.toUpperCase().replace("0X", "0x"), symbol: "PEPE" } as LiveToken;
  it("goes by the address, whatever its letters look like", () => { assert.equal(coinAt(A, [token])?.token, token); assert.equal(coinAt(` ${A} `, [token])?.listed, true); });
  it("never opens a coin by a name its maker chose", () => { assert.equal(coinAt("PEPE", [token]), null); assert.equal(coinAt("0x123", [token]), null); });
  it("opens our own stocks by their ticker", () => assert.equal(coinAt("nvda", [])?.id, NVDA.address.toLowerCase()));
  it("opens an address nobody listed, and says so", () => { const c = coinAt(B, [token])!; assert.equal(c.listed, false); assert.equal(c.token.priceUsd, null); assert.equal(c.token.id, B); });
});

describe("the name an order can say", () => {
  it("takes the books first, then the owner's own list", () => { assert.equal(tickerOf({ id: A, row: row({ name: "Pepe" }), held: { symbol: "Taaaaaaaaaaa" }, own: [{ symbol: "PEP", address: A, decimals: 18 }] }), "TAAAAAAAAAAA"); assert.equal(tickerOf({ id: A, row: row(), own: [{ symbol: "PEP", address: A, decimals: 18 }] }), "PEP"); assert.equal(tickerOf({ id: A, row: row(), own: [{ symbol: "PEP", address: B, decimals: 18 }] }), "PEPE", "a coin of the same name at another address says nothing about this one"); });
  it("does not take the first of several words for a ticker", () => { assert.equal(tickerOf({ id: A, row: row({ name: "Pepe Classic" }) }), null); assert.equal(tickerOf({ id: A, row: row({ name: "$CAT" }) }), null); assert.equal(tickerOf({ id: A, row: row({ name: null }) }), null); });
  it("knows a stock by our own list, not by what a row says", () => assert.equal(tickerOf({ id: NVDA.address.toLowerCase(), row: row({ name: "FAKE" }) }), "NVDA"));
  it("reads the owner's list, and knows unread from empty", () => { assert.equal(ownCoins(null), null); assert.deepEqual(ownCoins({ values: {} }), []); assert.equal(ownCoins({ values: { customTokens: [{ symbol: "A", address: A, decimals: 18 }, { symbol: "B", address: "x" }, null] } })?.length, 1); });
});

describe("when it may be asked for", () => {
  it("yes, with a price, a fresh list and a name of its own", () => assert.equal(ask(row()).symbol, "PEPE"));
  it("not by a name that something else has", () => {
    assert.equal(ask(row({ sharedName: "coin" })).why, "shared"); assert.equal(ask(row(), { ticker: "NVDA" }).why, "shared", "the ticker the worker knows is somebody else's");
    assert.equal(ask(row({ name: "Pepe" }), { m: market([row(), row({ id: B, name: "PEPE" })]) }).why, "shared"); assert.equal(ask(row({ name: "x" }), { names: ["NVIDIA"] }).shared, "stock");
  });
  it("not from old prices, from none, or for what is in no list", () => {
    assert.equal(ask(row(), { m: market([row()], { trending: { state: { kind: "old", atMs: 1 }, rows: [row()] } } as Partial<Market>) }).why, "old"); assert.equal(ask(row({ priceUsd: null })).why, "price"); for (const kind of ["refused", "unread"]) assert.equal(ask(row({ priceUsd: null }), { m: market([row({ priceUsd: null })], { trending: { state: { kind }, rows: [row({ priceUsd: null })] } } as unknown as Partial<Market>) }).why, "unread", "a price nobody could read is not a missing price"); assert.equal(ask(null).why, "unlisted"); assert.equal(ask(row(), { m: market([]) }).why, "unlisted", "found by the server alone"); assert.equal(ask(row(), { ticker: null }).why, "ticker");
  });
  it("never our own energy, and never money", () => { assert.equal(ask(row({ id: MERRYMEN_TOKEN.address.toLowerCase() })).why, "energy"); assert.equal(ask(row({ id: CASH.USDG.toLowerCase() })).why, "dollars"); assert.equal(ask(row({ id: CASH.WETH.toLowerCase() })).why, "dollars"); });
});

describe("what can be asked for right from its line", () => {
  const stock = (o: Partial<StockRow> = {}): StockRow => ({ id: NVDA.address.toLowerCase(), kind: "stock", label: "NVDA", name: "NVIDIA", symbol: "NVDA", fund: false, priceUsd: 100, priceAtMs: 1, today: 1, halted: false, canBuy: true, bought: [], practice: [], sharedName: null, spans: {} as StockRow["spans"], ...o }) as StockRow;
  const all = (m: Market, o: Partial<Parameters<typeof asksIn>[0]> = {}) => [...asksIn({ market: m, held: null, own: null, lets: () => "unread", ...o }).entries()];
  it("a stock its agent may buy, by our own ticker", () => { assert.deepEqual(all(market([stock()])), [[NVDA.address.toLowerCase(), { symbol: "NVDA", name: "NVDA" }]]); for (const no of [{ canBuy: false }, { halted: true }, { priceUsd: null }] as Partial<StockRow>[]) assert.deepEqual(all(market([stock(no)])), []); });
  it("a coin only if the books or the owner's own list know it, and then by their name and not by its maker's", () => {
    assert.deepEqual(all(market([row()])), [], "the index alone is not enough"); assert.deepEqual(all(market([row()]), { own: [{ symbol: "PEPE", address: B, decimals: 18 }] }), [], "nor is a name on the list that belongs to another address");
    assert.deepEqual(all(market([row({ label: "Pepe Classic", name: "Pepe Classic" })]), { held: [{ token: A, symbol: "PEPC", name: null }] }), [[A, { symbol: "PEPC", name: "Pepe Classic" }]]); assert.deepEqual(all(market([row({ label: null, name: null })]), { own: [{ symbol: "pep", address: A.toUpperCase().replace("0X", "0x"), decimals: 18 }] }), [[A, { symbol: "PEP", name: "PEP" }]]);
  });
  it("nothing that its owner has not put on a list, or told it to leave alone; and what was not read is not said to be missing", () => {
    const id = NVDA.address.toLowerCase(), says = (values: object | null, at = id) => letsOf(values && { values })(at), basket = { basketSymbols: ["NVDA"], customTokens: [{ symbol: "PEPE", address: A, decimals: 18 }] };
    assert.equal(says(null), "unread"); assert.equal(says(basket), "yes"); assert.equal(says({ basketSymbols: ["TSLA"] }), "unlisted"); assert.equal(says(basket, A), "yes"); assert.equal(says(basket, B), "unlisted"); assert.equal(says({ ...basket, assetMode: "crypto" }), "told"); assert.equal(says({ ...basket, assetMode: "crypto" }, A), "yes"); assert.equal(says({ ...basket, assetMode: "stocks" }, A), "told"); assert.equal(says({ ...basket, assetMode: "all" }), "yes");
    assert.equal(all(market([stock()]), { lets: letsOf({ values: basket }) }).length, 1); for (const no of [{ basketSymbols: ["TSLA"] }, { ...basket, assetMode: "crypto" }]) assert.deepEqual(all(market([stock()]), { lets: letsOf({ values: no }) }), []);
  });
  it("nothing by a shared name, and nothing from an old list", () => {
    const held = [{ token: A, symbol: "PEPE", name: null }]; assert.equal(all(market([row()]), { held }).length, 1); assert.deepEqual(all(market([row(), row({ id: B })]), { held }), []); assert.deepEqual(all(market([row()]), { held: [{ token: A, symbol: "NVDA", name: null }] }), []);
    assert.deepEqual(all(market([row()], { trending: { state: { kind: "old", atMs: 1 }, rows: [row()] } } as Partial<Market>), { held }), []);
  });
});

describe("how much", () => {
  it("offers nothing over the most one order may be", () => { for (const most of [0.4, 3, 5, 12.5, 25, 80, 1000]) for (const usual of [null, 1, 5, 7, 400]) { const { sizes, start } = sizesUpTo(most, usual); assert.ok(sizes.every((s) => s <= most), `${sizes} up to ${most}`); assert.ok(start !== null && sizes.includes(start) && start <= most); assert.ok(sizes.length <= 4 && new Set(sizes).size === sizes.length); } });
  it("starts at the usual size", () => { assert.deepEqual(sizesUpTo(50, 5), { sizes: [2, 5, 10, 25], start: 5 }); assert.deepEqual(sizesUpTo(5, 20), { sizes: [1, 2, 5], start: 5 }); assert.equal(sizesUpTo(0, null).start, 5, "0 is no limit"); });
  it("offers nothing when the most was not read", () => assert.deepEqual(sizesUpTo(null, 5), { sizes: [], start: null }));
});
