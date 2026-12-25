/**
 * THE PERPS HUT IN EVERY STATE: what it says, and above all what it never says. Nobody's trades are called "none" before the
 * worker said so, practice is never real, and nothing is asked for by a page that opens, by a drawing, or by a first press.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act } from "react";
import { DAY, HOUR, HUT, json, ME, NOW, open, type Opening, type Page } from "../stand-in";
import { book, BTC, perps, SOL, type Hut } from "./stand-in";
import { deferred } from "@/terminal/test-dom";
import { key } from "../../../../kit/test-hand";

const hut = async (w: Hut, look: (p: Page) => void | Promise<void>, o: Opening & { at?: string } = {}) => { const p = await open(o.at ?? "/perps", { signedIn: !w.out, ...o, server: perps(w, o.server) }); try { await look(p); } finally { await p.done(); } };
const has = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`); };
const hasNot = (p: Page, ...words: (string | RegExp)[]) => { for (const w of words) assert.ok(typeof w === "string" ? !p.text().includes(w) : !w.test(p.text()), `"${w}" is in: ${p.text()}`); };
/** Anything that looks like a sum of money. */
const SUM = /\$\d/, CLOSE_ALL = "Close all & halt entries";
/** The sum of all of it, as it is read out. */
const sky = (p: Page) => p.container.querySelector(":is(.hut-sky, .hut-here) .mw-sr")?.textContent ?? null, there = (p: Page, words: string) => assert.ok(p.find(words), `nothing to press called "${words}" in: ${p.text()}`);

describe("what is open", () => {
  it("one trade: what is in it, what it is worth, how it ends, and how to stop it", () => hut({}, (p) => {
    assert.equal(sky(p), "$1,005.66 of practice money in Perps."); has(p, "Practice money", "$24.77 of it is on BTC rising.", "More than that it can't lose.", "$24.77 of practice money went in. It is worth $27.21 now, $2.44 more.", "If BTC falls 4.9%, to $92,400, I get out with about $21.08.", "It can jump past that. If it falls 20%, to $77,335, the trade is taken away and nearly all of it is lost.", "It moves 5 times as much as BTC, up and down.");
    there(p, "Close this one"); there(p, CLOSE_ALL); there(p, "Get money out of Perps"); hasNot(p, /real money/i);
  }));
  it("several: the sum of them, and each of them can be looked at", () => hut({ says: book([BTC(), SOL()]) }, async (p) => {
    has(p, "$41.31 of it is on BTC rising and SOL falling.", "More than that they can't lose."); has(p, "It is worth $27.21 now"); await p.tap("Show SOL falling"); has(p, "$16.54 of practice money went in. It is worth $15.86 now, $0.68 less.", "If SOL rises 2.4%, to $206"); assert.equal(p.asks().length, 0);
  }));
  it("a price nobody reported is not guessed, and then there is no sum of the whole", () => hut({ says: book([BTC({ markPrice: null, unrealizedMicro: null }), SOL()]) }, (p) => { assert.equal(sky(p), null); has(p, "$41.31 is on BTC rising and SOL falling."); hasNot(p, "of it is on"); }));
  it("the sum of all of it stands on the page once, whatever the window: over its sentence on a phone, in the sky beside a wall", async () => {
    const sums = (p: Page) => [...p.container.querySelectorAll(".mw-sr")].filter((x) => /of practice money in Perps/.test(x.textContent ?? "")), once = (at: string) => (p: Page) => { assert.equal(sums(p).length, 1); assert.ok(sums(p)[0]!.closest(at), `it does not stand in ${at}`); };
    await hut({}, once(".fhill .hut-here")); await hut({}, once(".hut-sky"), { wide: true });
    for (const wide of [false, true]) await hut({ says: { state: "not-said" } }, (p) => assert.equal(sums(p).length, 0), { wide });
  });
  it("a trade without a stop says so, and one whose stop could not be seen says that", async () => {
    await hut({ says: book([BTC({ stopTrigger: null })], { stopsMissing: 1 }) }, (p) => { has(p, "I see no stop on this one. Nothing gets me out before the end."); hasNot(p, "I get out with"); });
    await hut({ says: book([BTC({ stopTrigger: null, markPrice: null, liqPrice: null, unrealizedMicro: null })], { blocker: "perps-venue-unreachable" }) }, (p) => { has(p, "I couldn't see whether it has a stop.", "Where it would be taken away is not reported."); hasNot(p, "I see no stop"); assert.equal(sky(p), null); });
  });
  it("nothing open is said only when the worker reported it", () => hut({ says: book([]) }, (p) => { has(p, "Nothing is open.", "When my rules find a trade, it stands here."); assert.equal(sky(p), "$1,003.21 of practice money in Perps."); there(p, CLOSE_ALL); }));
  it("a worker that has said nothing yet is not an empty book", () => hut({ says: { state: "not-said" } }, (p) => { has(p, "I haven't heard from the Perps worker yet. That doesn't mean nothing is open.", "I can't tell yet"); hasNot(p, "Nothing is open.", "Practice money", SUM); there(p, CLOSE_ALL); }));
  it("a report nobody can read is not an empty book either", () => hut({ says: { state: "unreadable" } }, (p) => { has(p, "I couldn't read the book. What is open and what it is worth is not known."); hasNot(p, "Nothing is open.", SUM); there(p, CLOSE_ALL); }));
  it("a book of real money is never drawn as practice", () => hut({ says: book([BTC()], { mode: "live" }) }, (p) => { has(p, "I couldn't read your Perps account.", "No empty book is assumed.", "I can't tell yet"); hasNot(p, "Nothing is open.", "Practice money", SUM); there(p, "Get money out of Perps"); there(p, "Stop all of mine"); }));
  it("while it is being read it says so, and shows nothing", () => { const slow = deferred<Response>(); return hut({}, (p) => { has(p, "One moment."); hasNot(p, "Nothing is open.", "Practice money", SUM); }, { server: { "GET /api/perps/account": () => slow.promise } }); });
  it("an account that could not be read says that, and the way out and the stop for everything stay", () => hut({}, (p) => { has(p, "I couldn't read your Perps account."); hasNot(p, "Nothing is open.", "You need an invitation", SUM); there(p, "Get money out of Perps"); there(p, "Stop all of mine"); }, { server: { "GET /api/perps/account": () => json({ error: "The report could not be read." }, 502) } }));
});

describe("whose it is", () => {
  /** The same answers, about another login or another wallet. */
  const other = "0x2222222222222222222222222222222222222222", about = (more: object) => (w: Hut) => { const all = perps(w), swap = (path: string) => async (ask: Parameters<NonNullable<(typeof all)[string]>>[0]) => json({ ...(await (await all[path]!(ask)).json() as object), ...more }); return { swap }; };
  it("a report about another login is not shown, and nothing of it can be closed", () => hut({}, (p) => { has(p, "I couldn't read your Perps account.", "Your account changed during the read."); hasNot(p, "BTC rising", "Practice money is", SUM); assert.equal([...p.container.querySelectorAll("button")].filter((b) => /^close/i.test(b.textContent ?? "")).length, 0, p.text()); }, { server: { "GET /api/perps/account": about({ owner: other })({}).swap("GET /api/perps/account") } }));
  it("prices and a record that name another wallet are called unread, not empty and not ours", async () => {
    for (const more of [{ owner: other }, { account: { smartAccount: other, chainId: 4663 } }]) {
      await hut({}, (p) => { has(p, "I couldn't read these prices, and I don't guess any."); hasNot(p, "Nobody recorded a price"); }, { at: "/perps#market", server: { "GET /api/perps/chart": about(more)({}).swap("GET /api/perps/chart") } });
      await hut({}, (p) => { has(p, "I couldn't read what happened."); hasNot(p, "Nothing was recorded"); }, { at: "/perps#activity", server: { "GET /api/perps/activity": about(more)({}).swap("GET /api/perps/activity") } });
    }
  });
});

describe("what is not as it should be", () => {
  it("a silent worker: when it was last heard, and that nobody watches the stops", async () => {
    await hut({ status: { workerStale: true, workerAliveAt: Math.floor((NOW - 3 * HOUR) / 1000) } }, (p) => { has(p, "I last heard from the Perps worker at", "This may be old, and nobody watches the stops while it is silent."); });
    await hut({ status: { workerStale: true, workerAliveAt: null } }, (p) => has(p, "I haven't heard from the Perps worker for a while."));
    await hut({ status: { heartbeatUnread: true } }, (p) => has(p, "I couldn't read when the Perps worker was last heard."));
  });
  it("an incident is an alarm", () => hut({ says: book([BTC()], { incident: true }) }, (p) => { has(p, "The worker reports that something is wrong."); assert.ok(p.container.querySelector("[role=alert]")); }));
  it("a permission that ended: nobody trades, nobody watches, and where to sign again", () => hut({ grant: { expiresAt: Math.floor((NOW - 2 * DAY) / 1000) } }, (p) => { has(p, "Its permission ended on", "Nobody trades here and nobody watches the stops until you sign again."); assert.equal(p.find("Sign again")?.getAttribute("href"), "/grant?wallet=perps"); }));
  it("the barrier is down only when the worker says that nothing new comes in", async () => {
    await hut({ says: book([BTC()]) }, (p) => { hasNot(p, "The barrier is down."); there(p, "Open new trades"); assert.equal(p.container.querySelector(".hut-bar-in")!.hasAttribute("data-down"), false); });
    await hut({ says: book([], { entriesHalted: true, blocker: "perps-entries-halted" }) }, (p) => { has(p, "The barrier is down. I open nothing new until you reset the practice book."); there(p, "Reset the practice book"); assert.equal(p.find("Open new trades"), null); assert.equal(p.container.querySelector(".hut-bar-in")!.hasAttribute("data-down"), true); });
  });
});

describe("the way in", () => {
  it("signed out: what it is, how to sign in, and the way out for money", () => hut({ out: true }, (p) => { has(p, "Perps is a hut of its own.", "It is all practice money."); there(p, "Continue with email"); there(p, "Get money out of Perps"); assert.equal(p.asks().length, 0); }));
  it("signed in without an invitation, waiting, taken back, approved: each has its own sentence and one thing to do", async () => {
    const at = (pilot: string, paper: boolean, words: string[], not: string[]) => hut({ none: true, pilot, paper }, (p) => { has(p, ...words); hasNot(p, ...not, SUM); there(p, "Get money out of Perps"); });
    await at("not-admitted", true, ["You need an invitation for this hut."], ["Set up wallet"]); await at("pending", true, ["You asked. Somebody at Merrymen has to say yes."], ["Set up wallet"]);
    await at("revoked", true, ["Your access to Perps was not approved, or it was taken back.", "Getting money out still works."], ["Set up wallet"]); await at("allowed", false, ["You're approved. Launch is next."], ["Set up wallet"]); await at("allowed", true, ["You're approved.", "Set up wallet"], ["Launch is next"]);
  });
  it("whether they are invited could not be read: that is said, and neither way is taken from them", () => hut({ none: true }, (p) => { has(p, "I couldn't read whether you are invited."); hasNot(p, "You need an invitation"); there(p, "I have an access code"); there(p, "Set up wallet"); }, { server: { "GET /api/perps/pilot": () => json({ error: "No." }, 503) } }));
  it("not offered here: no account is even asked for, and the way out stands there", () => hut({}, (p) => { has(p, "Perps is not available here."); assert.equal(p.find("Get money out of Perps")?.getAttribute("href"), "/withdraw?wallet=perps"); assert.deepEqual(p.sent.filter((s) => /perps/.test(s.url)), []); }, { perps: false, at: "/portfolio?wallet=perps" }));
  it("switched off for somebody who has a wallet: what it may do is still read, nothing new is made, and the way out stands there", () => hut({}, (p) => { has(p, "Making and renewing a practice wallet is switched off on this server. Getting money out still works.", "Its permission lasts until 3 February."); assert.equal(p.find("Get money out of Perps")?.getAttribute("href"), "/withdraw?wallet=perps"); assert.equal(p.asks().length, 0); }, { perps: false, at: "/grant?wallet=perps" }));
});

describe("stopping", () => {
  it("the first press asks, with the whole account in the question, and sends nothing", () => hut({}, async (p) => {
    await p.tap(CLOSE_ALL); has(p, "Close every practice trade and halt entries?", "I try to get out of all of them at the prices I find then.", "This is a request. I can't promise the price, or that it goes through.", "After that I open nothing new until you reset the practice book.", "0x5B2e9C7d1F3a4E60718293aBcD4e5F6071829304"); hasNot(p, "I can't read the book right now.");
    assert.equal(p.asks().length, 0); await p.tap("Not now"); assert.equal(p.asks().length, 0); there(p, CLOSE_ALL);
  }));
  it("yes sends it once, and asked for is never said as done", () => hut({}, async (p) => {
    await p.tap(CLOSE_ALL); await p.tap("Close all"); const asks = p.asks(); assert.equal(asks.length, 1); assert.equal(asks[0]!.url, "/api/orders?wallet=perps"); const b = asks[0]!.body as Record<string, unknown>; assert.deepEqual([b.purpose, b.symbol, b.side, b.expectedAccount], ["flatten-perps", "ALL-PERPS", "sell", "0x5B2e9C7d1F3a4E60718293aBcD4e5F6071829304"]);
    assert.ok(p.container.querySelector('.mw-receipt[data-state="waiting"]'), "the slip waits"); hasNot(p, /\bdone\b/i, /closed everything/i); hasNot(p, "The barrier is down."); assert.equal(p.container.querySelector(".hut-bar-in")!.hasAttribute("data-down"), false, "it does not fall because somebody pressed");
    await p.later(5_000); await p.later(5_000); assert.equal(p.asks().length, 1, "asking what became of it sends nothing");
    await p.tap(CLOSE_ALL); assert.equal(p.asks().length, 1); has(p, "One order at a time. This one is still on its way."); hasNot(p, "Close every practice trade");
  }));
  it("done is the worker's word, in the worker's words", () => hut({}, async (p) => { await p.tap(CLOSE_ALL); await p.tap("Close all"); await p.later(5_000); has(p, "Every practice perpetual position was closed."); assert.ok(p.container.querySelector('.mw-receipt[data-state="done"]')); }, { server: { "GET /api/orders": () => json({ id: "order-1", state: "done", result: "Every practice perpetual position was closed. New practice positions are paused until you reset the practice book." }) } }));
  it("an order that ended with nothing closed gets no tick", () => hut({}, async (p) => { await p.tap("Close this one"); await p.tap("Close it"); await p.later(5_000); has(p, "so nothing was sent. Its stop stays in place."); assert.ok(p.container.querySelector('.mw-receipt[data-state="back"]')); assert.equal(p.container.querySelector('.mw-receipt[data-state="done"]'), null); }, { server: { "GET /api/orders": () => json({ id: "order-1", state: "done", result: "BTC-PERP: the exit price could not be read, so nothing was sent. Its stop stays in place." }) } }));
  it("a lost answer is not a no, is said to be unknown, and is never sent again, by itself or by a second touch", () => hut({}, async (p) => { await p.tap("Close this one"); has(p, "Close BTC?"); assert.equal(p.dom.window.document.activeElement?.getAttribute("aria-label"), "Close BTC?", "whoever comes with a keyboard is led to the question"); const yes = p.find("Close it")!; await act(async () => { yes.click(); yes.click(); }); await p.settle(); assert.equal(p.asks().length, 1); has(p, "It may still run. It was not sent again"); assert.ok(p.container.querySelector('.mw-receipt[data-state="unknown"]')); for (let i = 0; i < 4; i++) await p.later(30_000); assert.equal(p.asks().length, 1); }, { server: { "POST /api/orders": () => { throw new TypeError("Failed to fetch"); } } }));
  it("a refusal is the server's sentence, and nothing waits", () => hut({}, async (p) => { await p.tap("Close this one"); await p.tap("Close it"); has(p, "Another command for this wallet is still waiting. Nothing was sent."); assert.ok(p.container.querySelector('.mw-receipt[data-state="back"]')); hasNot(p, "One order at a time."); }, { server: { "POST /api/orders": () => json({ error: "Another command for this wallet is still waiting. Nothing was sent." }, 409) } }));
  it("with an unread book it can still be asked for, and the question says what is not known", () => hut({ says: { state: "unreadable" } }, async (p) => { await p.tap(CLOSE_ALL); has(p, "I can't read the book right now. This asks to close every trade the worker holds. In this version all of them are practice."); await p.tap("Close all"); assert.equal(p.asks().length, 1); const b = p.asks()[0]!.body as Record<string, unknown>; assert.equal("book" in b, false, "it does not claim to have read one"); assert.deepEqual([b.symbol, b.expectedAccount], ["ALL-PERPS", HUT]); }));
  it("another account in the meantime: nothing is sent", () => { let who = ME; return hut({}, async (p) => { await p.tap(CLOSE_ALL); who = "0x2222222222222222222222222222222222222222"; await p.tap("Close all"); assert.equal(p.asks().length, 0); assert.ok(p.container.querySelector('.mw-receipt[data-state="back"]')); }, { server: { "GET /api/auth/session": () => json({ hosted: true, address: who }) } }); });
  it("resetting asks first, says what it lifts and what stays, and goes once", () => hut({ says: book([], { entriesHalted: true, blocker: "perps-entries-halted" }) }, async (p) => { await p.tap("Reset the practice book"); has(p, "The simulated account starts anew, and the open practice trades are cleared.", "It lifts the halt that Close all put on new trades.", "Your other money is not touched, and real trading is not switched on."); assert.equal(p.asks().length, 0); await p.tap("Reset it"); assert.deepEqual(p.asks().map((a) => a.url), ["/api/paper-reset?wallet=perps"]);
    const b = p.asks()[0]!.body as Record<string, unknown>; assert.deepEqual([b.expectedAccount, b.expectedTenant], [HUT, ME], "for this wallet of this login and no other"); await p.later(5_000);
    const looks = p.sent.filter((s) => s.method === "GET" && s.url.startsWith("/api/paper-reset")).map((s) => new URL(s.url, "https://a.test").searchParams); assert.ok(looks.length); for (const q of looks) assert.deepEqual([q.get("id"), q.get("wallet"), q.get("expectedAccount"), q.get("owner")], ["reset-1", "perps", HUT, ME]); assert.equal(p.asks().length, 1); }));
  it("stopping all of mine is two presses, says who, and is there where Perps is switched off and the account can't be read", async () => {
    const two = async (p: Page) => { assert.equal(p.asks().length, 0); await p.tap("Stop all of mine"); assert.equal(p.asks().length, 0); has(p, "Signed in as", "3f5C"); await p.tap("Stop all now"); const a = p.asks(); assert.equal(a.length, 1); assert.deepEqual([a[0]!.method, a[0]!.url.split("?")[0], (a[0]!.body as { purpose?: string }).purpose], ["DELETE", "/api/grants", "delete-agent"]); };
    await hut({}, two, { at: "/perps#stop-all" }); await hut({}, two, { at: "/perps#stop-all", server: { "GET /api/perps/account": () => json({ error: "No." }, 502) } });
  });
});

describe("new trades, on or off", () => {
  it("off is sent without a condition, on only against what was read", () => hut({}, async (p) => {
    await p.tap("Open new trades"); let b = p.asks()[0]!.body as Record<string, unknown>; assert.equal(p.asks()[0]!.url, "/api/settings?wallet=perps"); assert.deepEqual([b.perpsEnabled, "expectedVersion" in b, b.owner], [false, false, ME]); has(p, "New Perps entries switched off. Held positions keep their protective rules.");
    await p.tap("Open new trades"); b = p.asks()[1]!.body as Record<string, unknown>; assert.deepEqual([b.perpsEnabled, b.expectedVersion], [true, "v8"]);
  }));
  it("where the settings can't be read, off is still there, and on is not", () => hut({}, async (p) => { has(p, "I couldn't read whether new trades are on. You can switch them off all the same."); assert.equal(p.find("Open new trades"), null); await p.tap("Switch new trades off"); assert.equal((p.asks()[0]!.body as Record<string, unknown>).perpsEnabled, false); }, { server: { "GET /api/settings": () => json({ error: "No." }, 502) } }));
});

describe("what never happens by itself", () => {
  const PAGES = ["/perps", "/perps#market", "/perps#activity", "/perps#numbers", "/perps#more", "/perps#stop-all", "/perps#nothing-like-that", "/grant?wallet=perps", "/create?for=perps", "/deposit?wallet=perps"];
  it("no address sends anything, signed in or out, with a wallet or without one", async () => { for (const w of [{}, { out: true }, { none: true }] as Hut[]) for (const at of PAGES) await hut(w, async (p) => { await p.later(60_000); assert.deepEqual(p.asks(), [], at); }, { at }); });
  it("the land is a picture: keys and time change what it shows, and nothing else", () => hut({}, async (p) => {
    const pup = p.container.querySelector(".hut-pup")!; assert.match(pup.getAttribute("aria-valuetext")!, /^BTC now: \$97,119\. \$27\.21$/); assert.match(pup.getAttribute("aria-label")!, /What if BTC moves/);
    for (const k of ["ArrowLeft", "Home", "End", "Enter", " "]) await key(p.dom, pup, "keydown", k); await p.later(6_000); assert.equal(p.asks().length, 0); assert.match(p.container.querySelector(".hut-pup")!.getAttribute("aria-valuetext")!, /^BTC now/);
  }));
  it("adding money here is not possible, and no address is shown for it", () => hut({}, (p) => { has(p, "No deposit needed.", "Everything in this hut is practice money."); hasNot(p, /0x[0-9a-f]/i, "5B2e"); }, { at: "/deposit?wallet=perps" }));
});

describe("its other pages", () => {
  it("nothing recorded is said only when the record was read", async () => {
    await hut({}, (p) => has(p, "Nothing was recorded in the last 30 days."), { at: "/perps#activity" });
    await hut({ actsMore: { state: "unreadable" } }, (p) => { has(p, "I couldn't read what happened. That doesn't mean there was nothing."); hasNot(p, "Nothing was recorded"); }, { at: "/perps#activity" });
    await hut({}, (p) => { has(p, "I couldn't read what happened."); hasNot(p, "Nothing was recorded"); }, { at: "/perps#activity", server: { "GET /api/perps/activity": () => json({ error: "No." }, 500) } });
  });
  it("a chart that has nothing and one that can't be read are two different things", async () => {
    await hut({}, (p) => { has(p, "Nobody recorded a price for BTC"); hasNot(p, "I couldn't read these prices"); }, { at: "/perps#market" });
    await hut({ candles: { state: "unreadable", bars: [], gaps: [], stale: false, asOfMs: null } }, (p) => { has(p, "I couldn't read these prices, and I don't guess any."); hasNot(p, "Nobody recorded"); }, { at: "/perps#market" });
  });
  it("a number the worker did not report is said to be not reported, never a nought", () => hut({ says: book([BTC()], { minLiqDistanceBps: null, venueReadAt: null, protectAt: null, collateralMicro: null, openNotionalMicro: null }) }, (p) => { assert.equal(p.text().split("Not reported").length - 1, 5, p.text()); hasNot(p, "0% away", "$0"); }, { at: "/perps#numbers" }));
});
