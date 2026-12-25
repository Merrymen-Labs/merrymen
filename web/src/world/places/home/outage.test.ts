/**
 * WHEN SOMETHING COULD NOT BE READ. "Can't reach Merrymen" was once said for every failure, also where the server had
 * answered with an error, and also where only the market was missing while the owner's own money had been read a second
 * ago. Said of money, that is a fright for nothing. So: nobody is said to be out of reach who answered, the half that
 * failed is named, and "Try now" asks for what failed and not for something else.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act } from "react";
import { open, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { HOME } from "./words";

type Page = Awaited<ReturnType<typeof open>>; const say = sayOf(HOME);
const at = async (server: Server, look: (p: Page) => void | Promise<void>, where = "/home") => { const p = await open(where, server); try { await look(p); } finally { await p.done(); } };
const has = (p: Page, words: string) => assert.ok(p.hill().includes(words), `${words} is missing in: ${p.hill()}`), not = (p: Page, words: string) => assert.ok(!p.hill().includes(words), `${words} stands in: ${p.hill()}`);
const lost = async () => { throw new TypeError("fetch failed"); };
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
