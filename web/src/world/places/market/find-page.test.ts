/**
 * LOOKING FOR SOMETHING, WITH NOTHING BUT THE KEYBOARD, on the whole app.
 *
 * The old search was a window over the page. This one is a page, so it needs no trap for the keyboard and no backdrop to
 * press; what an owner could rely on is the same. The line can be written on at once, the arrows go through what is really
 * there, what opens is the thing that was meant and never another one of its name, nothing found is no dead end, and lists
 * that change underneath neither take away what was written nor the place where somebody writes. What is found, and in
 * which order, is in seek.test.ts and found.test.ts.
 */
import "../../kit/test-window";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act } from "react";
import { STOCK_TOKENS } from "@merrymen/core";
import { json, MIN, NOW, open, PEPE, sec, type Server } from "../../stand-in";
import { key, nameOf } from "../../kit/test-hand";
import { sayOf } from "../../words";
import { FIND } from "./words-find";

const say = sayOf(FIND), AT = sec(NOW) - 60, OTHER = "0x00000000000000000000000000000000000000c3", STRANGER = `0x${"77".repeat(20)}`;
type Page = Awaited<ReturnType<typeof open>>;
const of = (symbol: string) => STOCK_TOKENS.find((t) => t.symbol === symbol)!, stock = (symbol: string) => ({ symbol, name: of(symbol).name, kind: "stock", address: of(symbol).address, logo: "", priceUsd: 200, priceUpdatedAt: AT, paused: false, uiMultiplier: 1, rialtoLiquid: true, volume24hUsd: null, holders: null });
const span = { changePct: 6, volumeUsd: 21_000, buys: 50, sells: 20, buyers: 312, sellers: 12 };
const coin = (token: string, name: string) => ({ token, name: `${name} / WETH 1%`, venue: "uniswap-v3-robinhood", priceUsd: 0.0000123, reserveUsd: 84_000, fdvUsd: 1_200_000, volume24hUsd: 310_000, change24hPct: 42, buyers24h: 2_100, ageDays: 0.125, graduated: false, onCurve: false, verdict: null, buckets: { m5: span, h1: span, h6: span, h24: span }, poolId: `0x${"9".repeat(64)}`, dex: "uniswap-v3-robinhood" });
/** Two stocks, a coin of its own, and a busy coin that only took a stock's ticker. */
const server = (stocks: unknown[] = [stock("NVDA"), stock("TSLA")], coins: unknown[] = [coin(PEPE, "FROG"), coin(OTHER, "NVDA")], fetchedAt = AT): Server => ({ answer: (url) => (url === "/api/market" ? json({ source: "db", tokens: stocks }) : url === "/api/discoveries" ? json({ fetchedAt, scanned: 212, indexUnreachable: false, rows: coins, graduated: 0, fresh: [], chain: { launchpad: true, meta: true, facts: true, clock: true }, verdictsWhy: null, truncated: false, degraded: false }) : null) });
/** A window with a keyboard; `finger`: a phone, where nothing points finely. Both know what the page asks a window by its bare name. */
const at = async (where: string, look: (p: Page) => Promise<void>, finger = false) => {
  const own = Object.getOwnPropertyDescriptor(globalThis, "matchMedia"), p = await open(where, server(), { wide: !finger, before: (w) => { const was = w.matchMedia.bind(w), asked = (q: string) => (finger && /pointer: ?fine/.test(q) ? { ...was(q), matches: false } : was(q)); w.matchMedia = asked; Object.defineProperty(globalThis, "matchMedia", { configurable: true, value: asked }); (w as unknown as { HTMLElement: typeof HTMLElement }).HTMLElement.prototype.scrollBy = () => {}; } });
  try { await look(p); } finally { await p.done(); if (own) Object.defineProperty(globalThis, "matchMedia", own); else Reflect.deleteProperty(globalThis, "matchMedia"); }
};
const line = (p: Page) => [...p.container.querySelectorAll<HTMLInputElement>("input")].find((i) => i.name === "search")!, rows = (p: Page) => [...p.container.querySelectorAll<HTMLAnchorElement>("a.mk-row-in")], on = () => document.activeElement as HTMLElement, press = async (p: Page, k: string) => { const e = await key(p.dom, on(), "keydown", k); await p.settle(); return e; };

describe("the line", () => {
  it("can be written on as soon as the page is there, and says what it is for", () => at("/search", async (p) => { assert.equal(on(), line(p)); assert.equal(line(p).labels?.[0]?.textContent ?? nameOf(line(p)), say("ask")); }));

  it("the arrows go from it through the results and back, and whoever writes on is on the line again", () => at("/search", async (p) => {
    await p.write(say("ask"), "nvda"); const [first, second] = rows(p); assert.equal(rows(p).length, 2);
    await press(p, "ArrowUp"); assert.equal(on(), line(p), "nothing stands above the line");
    await press(p, "ArrowDown"); assert.equal(on(), first); await press(p, "ArrowDown"); assert.equal(on(), second); await press(p, "ArrowDown"); assert.equal(on(), second, "the last one is the last");
    await press(p, "ArrowUp"); assert.equal(on(), first); await press(p, "ArrowUp"); assert.equal(on(), line(p));
    await press(p, "ArrowDown"); assert.equal((await press(p, "x")).defaultPrevented, false, "the letter itself is the line's"); assert.equal(on(), line(p));
  }));

  it("Escape puts away what is written, and then leads back to the page it was opened from", () => at("/markets#stocks", async (p) => {
    await press(p, "/"); assert.equal(p.at(), "/search"); assert.equal(on(), line(p)); await p.write(say("ask"), "tsla");
    await press(p, "Escape"); assert.equal(p.at(), "/search"); assert.equal(line(p).value, ""); assert.equal(on(), line(p)); await press(p, "Escape"); assert.equal(p.at(), "/markets#stocks");
  }));
});

describe("what opens", () => {
  it("Enter opens the one that is marked and named beside the line, by its address and not by its ticker", () => at("/search", async (p) => {
    await p.write(say("ask"), "nvda"); const marked = p.container.querySelectorAll(".mk-row[data-current]"); assert.equal(marked.length, 1); assert.equal(marked[0], rows(p)[0]!.closest(".mk-row")); assert.ok(p.text().includes(say("enter", { name: of("NVDA").name })) || p.text().includes(say("enter", { name: "NVDA" })), p.text());
    await press(p, "Enter"); assert.equal(p.at().toLowerCase(), `/t/${of("NVDA").address.toLowerCase()}`, "a busier coin only took its ticker");
  }));
  it("a row opens what stands on it: the coin of that name is another thing than the stock", () => at("/search", async (p) => { await p.write(say("ask"), "nvda"); assert.deepEqual(rows(p).map((a) => a.getAttribute("href")!.toLowerCase()), [`/t/${of("NVDA").address.toLowerCase()}`, `/t/${OTHER}`]); }));
  it("coming back from there brings back what was written; whoever opens the search anew begins with an empty line", () => at("/markets", async (p) => {
    await press(p, "/"); await p.write(say("ask"), "frog"); await press(p, "Enter"); assert.equal(p.at(), `/t/${PEPE}`);
    await key(p.dom, document.body, "keydown", "Escape"); await p.settle(); assert.equal(p.at(), "/search"); assert.equal(line(p).value, "frog"); assert.equal(rows(p).length, 1);
    await p.go("/markets"); await key(p.dom, document.body, "keydown", "/"); await p.settle(); assert.equal(line(p).value, "");
  }));
  it("on a phone Enter only puts the keyboard away, so that what was found can be seen; a whole address opens", () => at("/search", async (p) => {
    line(p).focus(); await p.write(say("ask"), "nvda"); await press(p, "Enter"); assert.equal(p.at(), "/search"); assert.notEqual(on(), line(p)); assert.equal(rows(p).length, 2);
    // Letter by letter, as a hand writes it: a pasted one opens by itself.
    line(p).focus(); await p.write(say("ask"), ""); for (const n of [20, 40, 42]) await p.write(say("ask"), STRANGER.slice(0, n)); assert.equal(p.at(), "/search"); line(p).focus(); await press(p, "Enter"); assert.equal(p.at(), `/t/${STRANGER}`);
  }, true));
});

describe("nothing found, and lists that change", () => {
  it("says that none of our lists has it, never that it does not exist, and the line goes on working", () => at("/search", async (p) => {
    await p.write(say("ask"), "qqqqqqq"); assert.ok(p.hill().includes(say("none"))); assert.ok(p.hill().includes(say("noneWhy"))); assert.doesNotMatch(p.hill(), /does not exist|no such/i); assert.equal(rows(p).length, 0);
    for (const k of ["ArrowDown", "ArrowUp", "Enter"]) await press(p, k); assert.equal(p.at(), "/search");
    line(p).focus(); await p.tap(say("clear")); assert.equal(line(p).value, ""); assert.equal(on(), line(p)); await p.write(say("ask"), "frog"); assert.equal(rows(p).length, 1);
  }));
  it("a new reading under somebody's hands: what was written stays, and so does the line, also when all that was found is gone", () => at("/search", async (p) => {
    await p.write(say("ask"), "frog"); assert.equal(rows(p).length, 1);
    const again = async (coins: unknown[], minutes: number) => { p.now(server(undefined, coins, AT + minutes * 60)); p.later(10 * MIN); await act(async () => { document.dispatchEvent(new p.dom.window.Event("visibilitychange")); }); await p.settle(); };
    const asked = () => p.sent.filter((s) => s.url === "/api/discoveries").length, before = asked();
    await again([coin(PEPE, "FROG"), coin(OTHER, "FROG")], 10); assert.ok(asked() > before, "the lists were read again"); assert.equal(rows(p).length, 2); assert.equal(line(p).value, "frog"); assert.equal(on(), line(p));
    await again([coin(OTHER, "WISP")], 20); assert.equal(line(p).value, "frog"); assert.equal(on(), line(p)); assert.equal(rows(p).length, 0, p.hill()); assert.ok(p.hill().includes(say("none"))); assert.equal(p.at(), "/search");
    await press(p, "ArrowDown"); assert.equal(on(), line(p)); await press(p, "Escape"); assert.ok(rows(p).length > 0);
  }));
});
