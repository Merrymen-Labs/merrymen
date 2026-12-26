/**
 * POSTING ON X, PRESSED ON THE PAGE ITSELF, against a server that is played here; and the words of the two warnings,
 * read from the source (iOS says the same ones, XPostingTests).
 *
 * What an owner could not see go wrong:
 *
 *   - turning it on sends NOTHING; only the bow of the warning writes, and it sends the X user id of the account the
 *     warning named;
 *   - the warning names the connected account, and says that posts go out from "whichever X account is connected";
 *   - a switch shows only what the server confirmed;
 *   - an answer that could not be read (a 404, a 500, no network, another shape) never reads as "not connected".
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, afterEach, before, beforeEach, describe, it, mock } from "node:test";
import { act, createElement as h } from "react";
import { X_COPY, type XAccountBody } from "@/lib/x-connect";
import { ACTIVE_CADENCE, ANSWERS_PER_DAY } from "../../../../../worker/src/xpost/planner";
import { ANSWERS_PER_AUTHOR } from "../../../../../worker/src/xpost/store";
import { tap } from "../../kit/test-hand";
import { useXPosting, type XPostingState } from "../../logic/useXPosting";
import { json, openHouse, OWNER_A, OWNER_B, pass, settle, startClock, stopClock, type House, type Standing, type Tentative } from "./stand-in";

let house: House, p: Tentative, x: XAccountBody, read: () => Response | Promise<Response>, write: (method: string, path: string, body: Record<string, unknown>) => Response | Promise<Response>;
before(async () => { house = await openHouse(); });
after(() => house.close());

const HANDLE = "merry_poster", X_ID = "1234567890", TZ = Intl.DateTimeFormat().resolvedOptions().timeZone, POSTING = "Let my Merryman post on X", REPLIES = "Reply to comments", LET_POST = `Let it post as @${HANDLE}`, LET_REPLY = `Let it reply as @${HANDLE}`;
const CONNECTED: XAccountBody = { available: true, connected: true, username: HANDLE, xUserId: X_ID, status: "ok", postingEnabled: false, prefs: { buys: true, casual: true, perDay: null }, perDayMax: 3, replyEnabled: false, repliesAvailable: false, repliesActive: false, upcoming: [], recent: [] };
const NONE = { connected: false, username: null, xUserId: null, status: null } as const;
/** A server that does what it is asked. */
const willing: typeof write = (method, path, b) => {
  if (path === "/api/x/connect") return json({ url: "https://x.com/i/oauth2/authorize?response_type=code&state=w.x" });
  if (method === "DELETE") { x = { ...x, ...NONE, postingEnabled: false, upcoming: [] }; return json({ ok: true }); }
  if (b.action === "enable" || b.action === "disable") { x = { ...x, postingEnabled: b.action === "enable", ...(b.action === "disable" ? { replyEnabled: false, upcoming: [] } : {}) }; return json({ ok: true, postingEnabled: x.postingEnabled }); }
  if (b.action === "enable-replies" || b.action === "disable-replies") { x = { ...x, replyEnabled: b.action === "enable-replies" }; return json({ ok: true, replyEnabled: x.replyEnabled }); }
  if (b.action === "skip") { x = { ...x, upcoming: x.upcoming.filter((q) => q.id !== b.id) }; return json({ ok: true }); }
  const { action: _a, owner: _o, ...change } = b; x = { ...x, prefs: { ...x.prefs, ...change }, upcoming: change.buys === false ? x.upcoming.filter((q) => q.kind !== "buy") : x.upcoming }; return json({ ok: true, prefs: x.prefs });
};
beforeEach(() => { x = CONNECTED; read = () => json(x); write = willing; });
afterEach(async () => { await p.done(); mock.timers.reset(); });

const open = async (having: Partial<XAccountBody> = {}, standing: Standing = {}, at = "/settings#xposting") => {
  x = { ...x, ...having }; p = await house.open(at, standing, (url, init) => { const path = url.split("?")[0]!, method = init?.method ?? "GET"; return path !== "/api/x/account" && path !== "/api/x/connect" ? null : method === "GET" ? read() : write(method, path, JSON.parse(String(init!.body)) as Record<string, unknown>); }); await settle();
};
const wrote = () => p.sent.filter((s) => s.method !== "GET" && s.url.startsWith("/api/x/")).map((s) => [s.method, s.url, s.body]), reads = () => p.sent.filter((s) => s.method === "GET" && s.url === "/api/x/account").length;
const posts = (body: Record<string, unknown>) => ["POST", "/api/x/account", body];
const on = (label: string) => p.find(label)?.getAttribute("aria-checked") ?? null, warning = () => p.container.querySelector<HTMLDialogElement>("dialog.s-dialog"), said = () => (warning()?.textContent ?? "").replace(/\s+/g, " ");
/** His sentence about X and what stands under it, and nothing else of the page. */
const part = () => p.container.querySelector<HTMLElement>("#s-xposting"), here = () => `${p.container.querySelector("#s-xposting-l")?.textContent ?? ""} ${part()?.textContent ?? ""}`.replace(/\s+/g, " ");
const soon = () => Date.now() + 20 * 60_000, THOUGHT = { id: 7, kind: "casual" as const, body: "a thought", dueAt: 0 };

describe("posting", () => {
  it("TURNING IT ON SENDS NOTHING: the warning names the account, and only its bow writes, for that account and this owner, with the browser's zone", async () => {
    await open(); assert.match(here(), /@merry_poster/); assert.equal(on(POSTING), "false"); await p.press(POSTING); assert.deepEqual(wrote(), [], "the switch itself sent something");
    assert.match(said(), /Post on X as @merry_poster\?/); assert.match(said(), /whichever X account is connected/); assert.match(said(), /right now that's @merry_poster\./); assert.match(said(), /never posts trade alerts, error messages, prices or amounts/); assert.match(said(), /may ask an account to verify itself the first time it posts about crypto/); assert.equal(on(POSTING), "false", "still off while the owner reads");
    await p.press("Not now"); assert.equal(warning(), null); assert.deepEqual(wrote(), [], "saying no sent something");
    await p.press(POSTING); await p.press(LET_POST); assert.deepEqual(wrote(), [posts({ action: "enable", xUserId: X_ID, owner: OWNER_A, tz: TZ })]); assert.equal(on(POSTING), "true"); assert.match(here(), /Posting from @merry_poster — whichever X account is connected\./); assert.equal(warning(), null);
  });
  it("a merryman that merrymen made active is announced as what it is: up to twelve a day, most coins it buys, with figures", async () => {
    await open({ repliesActive: true }); assert.match(here(), /Short lines in its own words, a few times a day\./); assert.doesNotMatch(here(), /most days/); await p.press(POSTING); assert.match(said(), /a few reads on the market a day and a post for most coins it buys, and why/); assert.match(said(), /Posts go out on their own, up to 12 a day and at least an hour apart\./); assert.match(said(), /at least ten minutes first/); assert.doesNotMatch(said(), /a few a day at most|now and then/);
    // Its answers may carry figures Merrymen builds from public data (2026-10-12): never "no prices or amounts".
    assert.match(said(), /It never posts trade alerts or error messages, and its market reads and answers may carry market figures built from public data\./); assert.doesNotMatch(said(), /prices or amounts/); await p.press(LET_POST); assert.deepEqual(wrote(), [posts({ action: "enable", xUserId: X_ID, owner: OWNER_A, tz: TZ })]);
  });
  it("every other one is told of a few a day at most", async () => { await open(); assert.match(here(), /A short line in its own words, most days\./); await p.press(POSTING); assert.match(said(), /Posts go out on their own, a few a day at most\./); assert.doesNotMatch(said(), /up to 12 a day/); });
  it("THE WARNING OPENS ON THE SENTENCE THAT NAMES THE ACCOUNT, NOT ON ITS YES: a second Enter on the switch sends nothing", async () => {
    // jsdom has no showModal. This one does what a browser's does: open, and focus the first thing in the dialog that
    // Tab would reach, which, left alone, is the yes.
    await open(); const proto = p.dom.window.HTMLDialogElement.prototype as unknown as Record<string, unknown>; proto.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); this.querySelector<HTMLElement>("[autofocus],button:not([disabled]),a[href],input,[tabindex]:not([tabindex='-1'])")?.focus(); }; proto.close = function (this: HTMLDialogElement) { this.removeAttribute("open"); };
    p.find(POSTING)!.focus(); await p.press(POSTING); const at = p.dom.window.document.activeElement as HTMLElement; assert.equal(at.tagName, "P", "the focus landed on the consent"); assert.match(at.textContent ?? "", /whichever X account is connected/); assert.equal(warning()!.getAttribute("aria-describedby"), at.id, "and it is announced by that sentence");
    await tap(p.dom, at); await settle(); assert.deepEqual(wrote(), [], "two presses of the switch consented"); assert.equal(on(POSTING), "false");
  });
  it("another account was connected meanwhile: the yes is still for the one that was named, it is refused, and the one connected now is shown", async () => {
    await open(); await p.press(POSTING); x = { ...x, username: "someone_else", xUserId: "999" }; write = () => json({ error: "The connected X account changed — check which account is connected and try again." }, 409); await p.press(LET_POST); assert.deepEqual(wrote(), [posts({ action: "enable", xUserId: X_ID, owner: OWNER_A, tz: TZ })]); assert.match(here(), /The connected X account changed/); assert.match(here(), /@someone_else/); assert.equal(on(POSTING), "false");
  });
  it("only what the server confirmed: an error leaves it off, and an unmarked one is not repeated in its own words", async () => { await open(); write = () => json({ error: "nope" }, 500); await p.press(POSTING); await p.press(LET_POST); assert.equal(on(POSTING), "false"); assert.match(here(), /merrymen answered with an error \(500\)/); assert.doesNotMatch(here(), /nope/); });
  it("turning it off is done at once, without a question", async () => { await open({ postingEnabled: true, upcoming: [{ ...THOUGHT, dueAt: soon() }] }); assert.equal(on(POSTING), "true"); assert.match(here(), /a thought/); await p.press(POSTING); assert.equal(warning(), null); assert.deepEqual(wrote(), [posts({ action: "disable", owner: OWNER_A })]); assert.equal(on(POSTING), "false"); assert.doesNotMatch(here(), /a thought/); });
});

describe("answering comments is its own consent", () => {
  const REPLYING = { postingEnabled: true, repliesAvailable: true };
  it("sends nothing until its own warning is agreed to, and says exactly which comments", async () => {
    await open(REPLYING); await p.press(REPLIES); assert.deepEqual(wrote(), []); assert.match(said(), /Reply to comments as @merry_poster/); assert.match(said(), /reply as @merry_poster to selected comments on its coin posts\./); assert.match(said(), /same daily limit/); assert.match(said(), /at least ten minutes/); assert.doesNotMatch(said(), /tag it|right away|60 answers|market figures|CoinGecko/, "an owner merrymen did not make active is told of comment replies only");
    await p.press(LET_REPLY); assert.deepEqual(wrote(), [posts({ action: "enable-replies", owner: OWNER_A, xUserId: X_ID })]); assert.equal(on(REPLIES), "true");
  });
  it("an active one answers tags right away, on top of its posts, and is promised no time to look first", async () => {
    await open({ ...REPLYING, repliesActive: true }); assert.match(here(), /Selected posts that tag your Merryman, reply to it or quote it, answered as @merry_poster right away/); await p.press(REPLIES); assert.deepEqual(wrote(), []); assert.match(said(), /reply as @merry_poster to selected posts that tag it, reply to it or quote it\./); assert.match(said(), /Answers go out right away: they don’t wait under Coming up/); assert.match(said(), /up to 60 answers a day on top of its posts, and at most six to one person a day/); assert.match(said(), /Answers carry no opt-out line, and it never answers someone who asked it to stop\./);
    // Nobody is promised that they can reply stop (the owner's decision, 2026-10-12): replying or quoting is asking.
    assert.doesNotMatch(said(), /Anyone can reply stop|can reply stop to opt out|after 30 days/); assert.match(said(), /Answers may include market figures from public data \(CoinGecko, GeckoTerminal, Fomo and Bitquery\)/); assert.match(said(), /never advice/); assert.doesNotMatch(said(), /at least ten minutes|same daily limit/, "it keeps no ten minutes, so it does not promise them"); await p.press(LET_REPLY); assert.deepEqual(wrote(), [posts({ action: "enable-replies", owner: OWNER_A, xUserId: X_ID })]);
  });
  it("refused, it stays off, and the reason is said", async () => { await open(REPLYING); write = () => json({ error: X_COPY.accountChanged }, 409); await p.press(REPLIES); await p.press(LET_REPLY); assert.equal(on(REPLIES), "false"); assert.match(here(), /connected X account changed/); });
  it("the yes keeps the account and the owner of the words that were read, whatever is read or signed in underneath", async () => {
    mock.timers.enable({ apis: ["setInterval"] }); await open(REPLYING); await p.press(REPLIES); x = { ...x, username: "someone_else", xUserId: "999" }; p.another(OWNER_B); const before = reads(); await act(async () => { mock.timers.tick(45_000); }); await settle(); assert.ok(reads() > before, "it was read again underneath"); write = () => json({ error: "Your account changed." }, 409); await p.press(LET_REPLY); assert.deepEqual(wrote(), [posts({ action: "enable-replies", owner: OWNER_A, xUserId: X_ID })]); assert.equal(on(REPLIES), "false");
  });
  it("not offered here: said, and nothing to turn on", async () => { await open({ postingEnabled: true, replyEnabled: undefined, repliesAvailable: undefined } as unknown as Partial<XAccountBody>); assert.match(here(), /Comment replies aren’t available yet/); assert.equal(on(REPLIES), null); });
  it("no longer offered, but on: it can still be turned off, at once", async () => { await open({ postingEnabled: true, replyEnabled: true }); await p.press(REPLIES); assert.equal(warning(), null); assert.deepEqual(wrote(), [posts({ action: "disable-replies", owner: OWNER_A, xUserId: X_ID })]); });
  it("a comment is linked only by a number that X gave it", async () => {
    await open({ postingEnabled: true, upcoming: [{ id: 1, kind: "reply", body: "A thoughtful answer", dueAt: soon(), replyToTweetId: "123" }, { id: 2, kind: "reply", body: "A second answer", dueAt: soon(), replyToTweetId: "javascript:alert(1)" }], recent: [{ id: 3, kind: "reply", body: "Already answered", sentAt: Date.now(), url: `https://x.com/${HANDLE}/status/456`, replyToTweetId: "789" }] });
    assert.deepEqual(p.every("See the comment").map((a) => a.getAttribute("href")), ["https://x.com/i/status/123", "https://x.com/i/status/789"]); assert.match(here(), /Comment reply/); assert.ok(!p.container.innerHTML.includes('href="javascript:'));
  });
});

describe("what it posts", () => {
  const BUYS = "Coins it buys, and why", CASUAL = "The odd passing thought", pegs = () => { const line = [...p.container.querySelectorAll<HTMLElement>("[role=radiogroup]")].find((g) => p.dom.window.document.getElementById(g.getAttribute("aria-labelledby") ?? "")?.textContent === "Posts a day, at most"); return [...(line?.querySelectorAll<HTMLElement>("[role=radio]") ?? [])]; }, days = () => pegs().map((e) => [e.textContent?.trim(), e.getAttribute("aria-checked")]);
  it("the hello, the two kinds and how many a day, the usual number when none was chosen; coins only when it really bought them", async () => {
    await open(); assert.match(here(), /What it posts/); assert.match(here(), /A hello first, so people know an AI agent posts here\. You can skip it under Coming up\./); assert.equal(on(BUYS), "true"); assert.equal(on(CASUAL), "true"); assert.deepEqual(days(), [["Usual", "true"], ["1", "false"], ["2", "false"], ["3", "false"]]); assert.match(here(), /Only coins it actually bought, never ones it's just watching\. To have it hunt memecoins, turn on Trencher mode\./); assert.equal(p.find("Trencher mode")!.getAttribute("href"), "/settings#hunt");
  });
  it("a switch writes that one choice, and moves only when the server confirmed it", async () => { await open(); await p.press(BUYS); assert.deepEqual(wrote(), [posts({ action: "prefs", owner: OWNER_A, buys: false })]); assert.equal(on(BUYS), "false"); write = () => json({ error: "Connect an X account first." }, 409); await p.press(CASUAL); assert.equal(on(CASUAL), "true"); assert.match(here(), /Connect an X account first\./); });
  it("a number a day is written, the usual one as none, and the one already chosen not at all", async () => {
    await open(); const day = async (t: string) => { await tap(p.dom, pegs().find((b) => b.textContent?.trim() === t)!); await settle(); };
    await day("Usual"); assert.deepEqual(wrote(), []); await day("3"); assert.deepEqual(wrote(), [posts({ action: "prefs", owner: OWNER_A, perDay: 3 })]); assert.deepEqual(days()[3], ["3", "true"]); await day("Usual"); assert.deepEqual(wrote().at(-1), posts({ action: "prefs", owner: OWNER_A, perDay: null })); assert.deepEqual(days()[0], ["Usual", "true"]);
  });
  it("a kind that is turned off takes its drafts out of what is coming up", async () => { await open({ postingEnabled: true, upcoming: [{ id: 9, kind: "buy", body: "grabbed some frog on paper", dueAt: soon() }] }); assert.match(here(), /grabbed some frog on paper/); await p.press(BUYS); assert.doesNotMatch(here(), /grabbed some frog on paper/); });
  it("an older server that sends no choices is shown none", async () => { const { prefs: _p, perDayMax: _m, ...old } = CONNECTED; read = () => json(old); await open(); assert.doesNotMatch(here(), /What it posts/); assert.equal(on(BUYS), null); assert.equal(on(POSTING), "false"); });
});

describe("not read is not 'not connected'", () => {
  for (const [what, answer] of [
    ["an answer that is not there (404)", () => json({ error: "not here" }, 404)], ["a 500", () => json({ error: "boom" }, 500)], ["no network", () => { throw new TypeError("Failed to fetch"); }],
    ["a 200 of another shape", () => json({ connected: false })], ["a 200 that is not JSON", () => new Response("<html>", { status: 200, headers: { "content-type": "text/html" } })],
  ] as const) it(`${what}: it says that it couldn't look, offers to look again, and never offers to connect`, async () => {
    read = answer; await open(); assert.match(here(), /Couldn't check your X connection/); assert.equal(p.find("Connect X account"), null); assert.equal(on(POSTING), null); assert.deepEqual(wrote(), []); read = () => json(x); await tap(p.dom, [...part()!.querySelectorAll("button")].find((b) => /again/i.test(b.textContent ?? ""))!); await settle(); assert.equal(on(POSTING), "false"); assert.match(here(), /@merry_poster/);
  });
  it("while the first answer is on its way it says so, and offers nothing", async () => { let go!: () => void; read = () => new Promise<Response>((ok) => { go = () => ok(json(x)); }); await open(); assert.equal(p.find("Connect X account"), null); assert.equal(on(POSTING), null); assert.ok(part()!.querySelector("[role=status]")); go(); await settle(); assert.equal(on(POSTING), "false"); });
});

describe("connecting", () => {
  it("says which account it will be, and asks for the way to X for this owner", async () => { await open(NONE); assert.match(here(), /a hello when it starts, the odd casual thought/); assert.match(here(), /whichever X account you approve there/); await p.press("Connect X account"); assert.deepEqual(wrote(), [["POST", "/api/x/connect", { action: "start", client: "web", owner: OWNER_A }]]); });
  it("it goes to X's own page for that, and nowhere else", async () => {
    await open(NONE); const went: string[] = []; let now!: XPostingState; const Probe = () => { now = useXPosting({ owner: OWNER_A, hosted: true, navigate: (url) => went.push(url) }); return now.phase === "off" ? null : h("p", null, now.note?.text); };
    await p.render(h(Probe)); await settle(); const connect = async () => { await act(async () => { await (now as { connect(): Promise<void> }).connect(); }); await settle(); };
    write = () => json({ url: "https://evil.example/i/oauth2/authorize?" }); await connect(); assert.deepEqual(went, []); assert.match(p.text(), /didn't send a way to X/); write = willing; await connect(); assert.deepEqual(went, ["https://x.com/i/oauth2/authorize?response_type=code&state=w.x"]);
  });
  it("an account it can't name is still connected: no switch, no way to connect another, a way to take it out", async () => { await open({ username: null }); assert.match(here(), /An X account is connected, but I can't show you which one\./); assert.equal(on(POSTING), null, "the warning has to name the account, so there is nothing to turn on"); assert.equal(p.find("Connect X account"), null); assert.ok(p.find("Disconnect X")); });
  it("X no longer takes it: it asks to be connected again, and offers no switch", async () => { await open({ status: "revoked" }); assert.match(here(), /X stopped accepting this connection\. Reconnect to keep posting\./); assert.equal(on(POSTING), null); assert.ok(p.find("Reconnect X account")); });
  it("not available here and nothing connected: one line, and nothing to press", async () => { await open({ available: false, ...NONE }); assert.match(here(), /Posting on X isn't available right now\./); assert.doesNotMatch(here(), /yet/, "it may have worked before"); assert.equal(p.find("Connect X account"), null); assert.equal(on(POSTING), null); });
  it("NOT AVAILABLE HERE, BUT CONNECTED AND POSTING: it can still be turned off, and what is coming up can still be taken back", async () => {
    // The web lost its X app (an address, a secret); the service that posts did not, and is posting.
    await open({ available: false, postingEnabled: true, upcoming: [{ ...THOUGHT, dueAt: soon() }] }); assert.match(here(), /Posting from @merry_poster — whichever X account is connected\./); assert.equal(on(POSTING), "true"); assert.match(here(), /Coming up/); assert.ok(p.find("Disconnect X")); assert.equal(p.find("Reconnect X account") ?? p.find("Connect X account"), null, "nothing that needs the X app");
    await p.press("Skip"); assert.deepEqual(wrote(), [posts({ action: "skip", id: 7, owner: OWNER_A })]); assert.doesNotMatch(here(), /a thought/); await p.press(POSTING); assert.equal(warning(), null); assert.deepEqual(wrote()[1], posts({ action: "disable", owner: OWNER_A })); assert.equal(on(POSTING), "false");
    // On again is what needs the X app: refused here, in one line, with nothing sent and no warning for a consent that can't be taken.
    await p.press(POSTING); assert.equal(warning(), null); assert.equal(wrote().length, 2); assert.match(here(), /Turning posting on isn't available right now\./); assert.equal(on(POSTING), "false");
  });
  it("not available here, and X no longer takes it: no way to connect again, which would fail at the first press", async () => { await open({ available: false, status: "revoked" }); assert.match(here(), /X stopped accepting this connection/); assert.equal(p.find("Reconnect X account"), null); assert.match(here(), /Posting on X isn't available right now\./); assert.ok(p.find("Disconnect X")); });
});

describe("what is coming up, and what was posted", () => {
  it("one post is taken back by its number, for this owner; what was posted is linked only to a post on X", async () => {
    await open({ postingEnabled: true, upcoming: [{ id: 7, kind: "buy", body: "picked up some paper TSLA, earnings chatter looked good", dueAt: soon() }, { id: 8, kind: "casual", body: "quiet market today", dueAt: soon() }], recent: [{ id: 3, kind: "intro", body: "hello, I'm an AI trading agent", sentAt: Date.now() - 60_000, url: `https://x.com/${HANDLE}/status/1111` }, { id: 4, kind: "casual", body: "sneaky link", sentAt: Date.now() - 60_000, url: "javascript:alert(1)" }] });
    assert.equal(p.every("Skip").length, 2); await p.press("Skip"); assert.deepEqual(wrote(), [posts({ action: "skip", id: 7, owner: OWNER_A })]); assert.doesNotMatch(here(), /picked up some paper TSLA/); assert.match(here(), /quiet market today/); assert.deepEqual(p.every("View on X").map((a) => a.getAttribute("href")), [`https://x.com/${HANDLE}/status/1111`]); assert.match(here(), /sneaky link/);
  });
  it("each Skip is told apart by the post it takes back, also by somebody who only hears it", async () => {
    await open({ postingEnabled: true, upcoming: [{ id: 7, kind: "buy", body: "picked up some paper TSLA,\n earnings chatter looked good", dueAt: soon() }, { id: 8, kind: "casual", body: "the quiet hour before the open is when the curves look most honest to me, and I like reading them then", dueAt: soon() }] });
    assert.deepEqual(p.every("Skip").map((b) => b.getAttribute("aria-label")), ["Skip buy post: picked up some paper TSLA, earnings chatter looked good", "Skip casual post: the quiet hour before the open is when the curves look most…"]);
  });
  it("too late for that is said", async () => { await open({ postingEnabled: true, upcoming: [{ ...THOUGHT, dueAt: Date.now() }] }); write = () => json({ error: "That post is already on its way." }, 409); await p.press("Skip"); assert.match(here(), /That post is already on its way\./); });
  it("nothing waiting is said", async () => { await open({ postingEnabled: true }); assert.match(here(), /Nothing waiting to go out\./); });
});

describe("every post waits ten minutes, so what is coming up has to be true by itself", () => {
  const later = async (ms = 45_000) => { await act(async () => { mock.timers.tick(ms); }); await settle(); };
  beforeEach(() => mock.timers.enable({ apis: ["setInterval"] }));
  it("a new draft appears and one that went out goes, without a press; while posting is off, or the owner has gone elsewhere, nothing is asked", async () => {
    await open({ postingEnabled: true }); assert.match(here(), /Nothing waiting to go out\./); x = { ...x, upcoming: [{ ...THOUGHT, dueAt: soon() }] }; await later(); assert.match(here(), /a thought/); assert.equal(p.every("Skip").length, 1); x = { ...x, upcoming: [] }; await later(); assert.equal(p.every("Skip").length, 0); assert.deepEqual(wrote(), [], "looking is only looking");
    await p.goto("/settings#much"); const gone = reads(); await later(200_000); assert.equal(reads(), gone, "it went on asking"); x = { ...x, postingEnabled: false }; await p.goto("/settings#xposting"); await settle(); const off = reads(); await later(200_000); assert.equal(reads(), off, "nothing can be drafted, so there is nothing to look for");
  });
  it("one that fails says so quietly and keeps the list; the next that works takes that back", async () => { await open({ postingEnabled: true, upcoming: [{ ...THOUGHT, dueAt: soon() }] }); read = () => json({ error: "boom" }, 500); await later(); assert.match(here(), /Couldn't refresh this just now\./); assert.match(here(), /a thought/); read = () => json(x); await later(); assert.doesNotMatch(here(), /Couldn't refresh this just now\./); });
});
describe("after it was turned on", () => {
  after(startClock);
  it("it looks once more by itself, when the hello has been written", async () => {
    stopClock(); await open(); await p.press(POSTING); await p.press(LET_POST); await pass(1500); assert.equal(on(POSTING), "true"); assert.match(here(), /Nothing waiting to go out\./, "the first look is before the hello is written"); x = { ...x, upcoming: [{ id: 1, kind: "intro", body: "hi, I'm an AI trading agent", dueAt: Date.now() + 10 * 60_000 }] }; await pass(70_000); assert.match(here(), /hi, I'm an AI trading agent/); startClock();
  });
});

describe("taking the account out", () => {
  it("asks first and names it; no leaves everything, yes takes it out for this owner", async () => {
    await open(); await p.press("Disconnect X"); assert.deepEqual(wrote(), [], "asking is not doing"); assert.match(here(), /Disconnect @merry_poster\? Your Merryman stops posting and anything waiting to go out is cancelled\./); await p.press("Keep it"); assert.deepEqual(wrote(), []); await p.press("Disconnect X"); await p.press("Disconnect it"); assert.deepEqual(wrote(), [["DELETE", "/api/x/account", { owner: OWNER_A }]]); assert.ok(p.find("Connect X account"));
  });
});

describe("where it stands", () => {
  it("on a machine of one's own there is nothing of it, and nothing is asked", async () => { await open({}, { hosted: false }); assert.equal(p.find(POSTING) ?? p.find("Connect X account"), null); assert.equal(reads(), 0); });
  it("nobody signed in: nothing to press, and nothing is written", async () => { read = () => json({ error: "Sign in to change this." }, 401); await open({}, { owner: null, none: true }); assert.equal(p.find(POSTING) ?? p.find("Connect X account"), null); assert.deepEqual(wrote(), []); });
  it("coming back from X leads here", async () => { await open({}, {}, "/settings#x-posting"); assert.equal(on(POSTING), "false"); assert.match(here(), /@merry_poster/); });
});

// ── the words ───────────────────────────────────────────────────────────────

const SRC = readFileSync(new URL("../../logic/useXPosting.ts", import.meta.url), "utf8");
describe("the warnings keep their words", () => {
  it("every sentence of the first, verbatim", () => {
    for (const said of [
      "Post on X as ${handle}?",
      "Your Merryman will post from whichever X account is connected — right now that's ${handle}.",
      "It writes its own posts: a hello first, then the odd casual thought and now and then a coin it bought and why. It never posts trade alerts, error messages, prices or amounts. Your saved options can add public wallet or token addresses and completed sale results.",
      "Posts go out on their own, a few a day at most. Each one waits under Coming up for at least ten minutes first, and you can skip it there. Turn this off or disconnect X at any time.",
      "X may label accounts that post automatically, and may ask an account to verify itself the first time it posts about crypto.",
      "Let it post as ${handle}",
      "Not now",
      "It writes its own posts: a hello first, then a few reads on the market a day and a post for most coins it buys, and why. It never posts trade alerts or error messages, and its market reads and answers may carry market figures built from public data. Your saved options can add public wallet or token addresses and completed sale results.",
      "Posts go out on their own, up to 12 a day and at least an hour apart. Each one waits under Coming up for at least ten minutes first, and you can skip it there. Turn this off or disconnect X at any time.",
      "Short lines in its own words, a few times a day.",
    ]) assert.ok(SRC.includes(said), `the warning lost: "${said}"`);
    // The numbers an active agent's warning promises are the active cadence's own.
    assert.equal(ACTIVE_CADENCE.perDay, 12, "the warning says up to 12 a day"); assert.ok(ACTIVE_CADENCE.gapMs >= 60 * 60_000, "the warning says at least an hour apart");
  });
  it("every sentence of both about answering, verbatim, as iOS says them", () => {
    for (const said of [
      "Reply to comments as ${handle}?",
      "Your Merryman will reply as ${handle} to selected comments on its coin posts.",
      "It chooses which comments to answer; it won’t reply to every comment. Replies share the same daily limit as posts.",
      "Each reply waits under Coming up for at least ten minutes first, with a link to the comment, and you can skip it there. Turn replies off at any time to cancel waiting replies.",
      "Your Merryman will reply as ${handle} to selected posts that tag it, reply to it or quote it.",
      "It chooses which posts to answer; it won’t answer every one. Answers go out right away: they don’t wait under Coming up, so you can’t skip one first.",
      "It answers questions about the market, coins, how it trades and what it can do, and a hello, a thanks or a bit of chat in a short line of its own, from people who tag it, reply to it or quote it, a few times a day each: up to 60 answers a day on top of its posts, and at most six to one person a day. Answers carry no opt-out line, and it never answers someone who asked it to stop. Turn replies off at any time to stop answering.",
      "Answers may include market figures from public data (CoinGecko, GeckoTerminal, Fomo and Bitquery), such as a coin’s price, market cap, volume or recent change. Merrymen adds them as the data showed them; they are never advice.",
      "Let it reply as ${handle}",
    ]) assert.ok(SRC.includes(said), `the reply warning lost: "${said}"`);
    assert.doesNotMatch(SRC, /if merrymen has made it an active poster/, "the warning says which it is, never 'if'");
    // The numbers it promises are the lane limits of the service that answers.
    assert.equal(ANSWERS_PER_DAY, 60, "the warning says up to 60 answers a day"); assert.equal(ANSWERS_PER_AUTHOR, 6, "the warning says at most six to one person a day");
  });
  it("the warning's yes is the only place that turns posting on", () => {
    assert.equal(SRC.split('action: "enable"').length - 1, 1, "one write turns posting on"); const at = SRC.indexOf('action: "enable"');
    // Bounded by the next declaration at the hook's own indentation, so the write must sit inside confirmWarning.
    const inside = SRC.lastIndexOf("\n  const confirmWarning", at), next = SRC.indexOf("\n  const ", inside + 1); assert.ok(inside > 0 && at < next);
  });
  it("'not available' in the routes' own words, as iOS says it", () => assert.ok(SRC.includes(`unavailable: "${X_COPY.unavailable}"`)));
  it("it looks well inside the ten minutes every post waits, and once more past the first plan after it was turned on", () => { assert.match(SRC, /const POLL_MS = 45_000;/); assert.match(SRC, /const AFTER_ENABLE_MS = 70_000;/); });
  it("before connecting and once it posts, it is said that it is whichever account is connected", () => {
    assert.ok(SRC.includes("Your Merryman will post from whichever X account you approve there, so check which account you're signed into on X first.")); assert.ok(SRC.includes("Posting from ${handle} — whichever X account is connected.")); assert.ok(SRC.includes("No trade alerts, error messages or return promises."));
  });
});
