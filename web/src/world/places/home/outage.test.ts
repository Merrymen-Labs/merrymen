/**
 * WHEN SOMETHING COULD NOT BE READ. "Can't reach Merrymen" was once said for every failure, also where the server had
 * answered with an error, and also where only the market was missing while the owner's own money had been read a second
 * ago. Said of money, that is a fright for nothing. So: nobody is said to be out of reach who answered, the half that
 * failed is named, and "Try now" asks for what failed and not for something else.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act } from "react";
import { tap, wait } from "../../kit/test-hand";
import { open, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { FIRST } from "../first/words";
import { HOME } from "./words";

type Page = Awaited<ReturnType<typeof open>>; const say = sayOf(HOME);
const at = async (server: Server, look: (p: Page) => void | Promise<void>, where = "/home") => { const p = await open(where, server); try { await look(p); } finally { await p.done(); } };
const has = (p: Page, words: string) => assert.ok(p.hill().includes(words), `${words} is missing in: ${p.hill()}`), not = (p: Page, words: string) => assert.ok(!p.hill().includes(words), `${words} stands in: ${p.hill()}`);
const lost = async () => { throw new TypeError("fetch failed"); };
/** An answer that has begun and does not end: the page waits for it, and the test does not. */
const waits = (url: string): Server["answer"] => (u) => (u === url ? new Response(new ReadableStream(), { headers: { "content-type": "application/json" } }) : null);
const asked = (p: Page, from: number) => [...new Set(p.sent.slice(from).map((x) => x.url.split("?")[0]))].sort();

describe("what could not be read", () => {
  it("nothing answers: that is out of reach, and no word about a loss", () => at({ answer: lost }, (p) => { has(p, say("unreached")); has(p, say("unreachedWhy")); }));
  it("the server answers, and only the account does not: it is the account that is named", () => at({ status: null }, (p) => { has(p, say("unreadMine")); not(p, say("unreached")); has(p, say("unreachedWhy")); }));
  it("only the market fails: the owner's money stands as it was read, and the market is named under it", () => at({ shop: false }, async (p) => {
    not(p, say("nUnreached")); has(p, say("nUnreadMarket")); assert.ok(p.text().includes("$21.40"), p.text());
    // What is asked for again is what failed, not the account that was read a second ago.
    const from = p.sent.length; await p.tap(say("retry")); await p.settle(); const again = asked(p, from); assert.ok(again.some((u) => /market|leaderboard|theses|discover/.test(u)), again.join(" ")); assert.ok(!again.includes("/api/grants"), again.join(" "));
  }));
  it("and it goes behind what concerns the money", () => { const soon = Math.floor(Date.UTC(2027, 0, 14, 13, 0) / 1000); return at({ shop: false, status: { grant: { smartAccount: "0x7a1F2b9C4d5E6f708192A3b4C5d6E7f8091a2B3c", chainId: 4663, grantedAt: soon - 20 * 86_400, expiresAt: soon, caps: { perTradeUsdg: 10, dailyUsdg: 50, expiryDays: 30 } } } }, (p) => { has(p, say("nEnding1", { renew: say("renew") })); not(p, say("nUnreadMarket")); }); });
  it("the account fails later on: what stands there keeps standing, and it says when it was read", () => at({}, async (p) => {
    assert.ok(p.text().includes("$21.40")); p.now({ status: null }); p.later(5 * 60_000);
    await act(async () => { p.dom.window.document.dispatchEvent(new p.dom.window.Event("visibilitychange")); }); await p.settle();
    assert.ok(p.text().includes("$21.40"), "nothing is taken away because a read failed"); has(p, say("nUnreadMine")); not(p, say("nUnreached")); assert.match(p.hill(), /What you see was read at \d/);
  }));
});

/**
 * LOADING, FAILED AND READ ARE THREE ANSWERS. An account that has not answered yet and one that failed both read as
 * "nothing there", so a failed read once said "Loading" for ever, with nothing to press; and an owner whose book was still
 * on its way was told that there was none, a verdict about a request nobody had answered.
 */
describe("still on its way, failed, and read", () => {
  const nothingSaid = (p: Page) => { has(p, say("reading")); for (const w of [say("unreadMine"), say("unread"), say("unreached"), say("never"), "Get yours", "$0"]) assert.ok(!p.text().includes(w), `${w} is said before anybody answered: ${p.text()}`); assert.equal(p.container.querySelector('a[href^="/create"]'), null); assert.equal(p.find(say("retry")), null); };
  it("an account that has not answered yet: nothing is claimed, and nobody is asked to make one", () => at({ answer: waits("/api/grants") }, nothingSaid));
  it("books that have not answered yet are not missing", () => at({ answer: waits("/api/feed") }, nothingSaid));
  it("books that could not be read are called that, and trying again asks for them: once, however often it is pressed", () => at({ feed: null }, async (p) => {
    has(p, say("unread")); has(p, say("unreadWhy")); not(p, say("reading")); not(p, say("never"));
    const from = p.sent.length; p.now({ answer: waits("/api/feed") }); await tap(p.dom, p.find(say("retry"))!); await wait(30); assert.deepEqual(asked(p, from).filter((u) => u === "/api/feed"), ["/api/feed"], "the board did nothing");
    const board = p.find(say("retry"))!; assert.equal(board.getAttribute("aria-busy"), "true"); assert.equal(board.getAttribute("aria-disabled"), "true"); await tap(p.dom, board); await wait(30); assert.equal(p.sent.slice(from).filter((x) => x.url === "/api/feed").length, 1);
  }));
  it("an account that could not be read, the same", () => at({ status: null }, async (p) => {
    const from = p.sent.length; p.now({ answer: waits("/api/grants") }); await tap(p.dom, p.find(say("retry"))!); await wait(30); assert.equal(p.find(say("retry"))!.getAttribute("aria-busy"), "true"); await tap(p.dom, p.find(say("retry"))!); await wait(30); assert.equal(p.sent.slice(from).filter((x) => x.url === "/api/grants").length, 1);
  }));
  it("once it answers, what stands there is what was read", () => at({ feed: null }, async (p) => { p.now({}); await p.tap(say("retry")); await p.settle(); not(p, say("unread")); assert.ok(p.text().includes("$21.40"), p.text()); }));
  it("books that were read and are empty are not a failure: it has not traded yet", () => at({ feed: { equity: [], trades: [], measured: null, netContributionsUsdg: null, landed: 0, contributionsKnown: null } }, (p) => { has(p, say("never")); not(p, say("unread")); assert.equal(p.find(say("retry")), null); }));
  it("nobody makes a second one from an answer that is no longer sure: none was found, and the next read failed", async () => {
    const first = sayOf(FIRST); await at({ status: { exists: false } }, async (p) => {
      p.now({ status: null }); p.later(5 * 60_000); await act(async () => { p.dom.window.document.dispatchEvent(new p.dom.window.Event("visibilitychange")); }); await p.settle();
      has(p, first("dFailed")); has(p, first("dFailedWhy")); assert.ok(p.find(first("dTry"))); assert.equal(p.container.querySelector(".mw-bow"), null); not(p, first("dReading")); not(p, first("nHead")); assert.deepEqual(p.asked(), []);
      const from = p.sent.length; p.now({ answer: waits("/api/grants") }); await tap(p.dom, p.find(first("dTry"))!); await wait(30); assert.equal(p.find(first("dTry"))!.getAttribute("aria-busy"), "true"); await tap(p.dom, p.find(first("dTry"))!); await wait(30); assert.equal(p.sent.slice(from).filter((x) => x.url === "/api/grants").length, 1);
    }, "/create");
  });
});
