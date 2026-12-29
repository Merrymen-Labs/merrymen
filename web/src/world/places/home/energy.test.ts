/**
 * HOW MUCH ITS THINKING IS HELD BACK, WHERE THAT IS SAID, AND WHAT IT MAY OFFER.
 *
 * Without 100,000 $MERRYMEN between its owner's wallet and its own account an agent gets about a tenth of a normal day of
 * looks by the AI and of new trades, and when they are used up it waits for 00:00 UTC. The app says so from the worker's own
 * report, and every way in which that could go wrong costs somebody money or trust:
 *
 *   - it could stand beside the lock of a way of trading: one number lifts both, so one of them says it;
 *   - it could show the address shortened, or let the model type it: one wrong character and the tokens are gone;
 *   - "let me get it" could place something, where it may only write the message and leave the amount and the yes to the owner;
 *   - it could talk about the token as anything but capacity;
 *   - a count nobody could read could come out as a number, above all as nought;
 *   - and while the books are checked it could send somebody to buy or to sign, though neither would help.
 *
 * What the page itself says is in places/money/token.test.ts ("the bowl"), the lock in lock.test.ts beside this. Here the
 * whole app is drawn (stand-in.ts) and read in the three places where an owner looks.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ENERGY_NOTICE_PREFIX } from "@merrymen/core";
import { UNREADABLE_TIER } from "@/terminal/tier";
import { BOX, booked, FEED, json, MIN, NOW, open, sec, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { MONEY } from "../money/words";
import { HOMETALK } from "./talk/words";
import { HOME } from "./words";

type Page = Awaited<ReturnType<typeof open>>;
const home = sayOf(HOME), talk = sayOf(HOMETALK), money = sayOf(MONEY), LOG = `${ENERGY_NOTICE_PREFIX}13 Jan (UTC): the reviews of this day are used up.`;
/** What the worker reported a minute ago. */
const report = (o: Record<string, unknown> = {}) => ({ v: 1, gated: true, mode: "enforce", level: "low", spent: false, resetsAt: sec(NOW) + 36_000, needTokens: 100_000, holderTokens: 62_400, agentTokens: 0, holderCounted: true, day: "2027-01-13", reviews: { used: 2, allowed: 3 }, entries: { used: 1, allowed: 2 }, buy: "ready", estimateUsdg: 12.4, at: sec(NOW) - 60, ...o });
const UNREAD = { level: "unread", holderTokens: null, agentTokens: null }, YESTERDAY = { spent: true, resetsAt: sec(NOW) - 60 };
const CHECK = { recovery: { state: "history-only", tradingPaused: true, history: "available", memory: "unknown", checkedAt: sec(NOW) - 60, lastVerifiedHeartbeatAt: null } };
const server = (energy: Record<string, unknown> | null, o: { status?: Record<string, unknown>; log?: string; locked?: boolean } = {}): Server => ({
  status: { energy, ...o.status }, feed: { agent: { ...FEED.agent, ...(o.locked ? { strategy: "even-keel" } : {}) }, events: o.log ? [{ id: 1, level: "warn", message: o.log, created_at: booked(NOW - 2 * MIN) }] : [] },
  answer: (url) => (o.locked && url.startsWith("/api/tier") ? json({ ...UNREADABLE_TIER, why: "ok", holderTokens: 62_400, agentTokens: 0, tokens: 62_400, bonusStrategies: false, agentAccount: BOX }) : null),
});
/** Everything that stands in the way there, with what is folded behind the first line. */
async function at(where: string, s: Server, look: (page: string, p: Page) => void | Promise<void>) {
  const p = await open(where, s);
  try {
    const more = [...p.container.querySelectorAll<HTMLElement>(".home-notes button, .t-notes button")].find((b) => b.getAttribute("aria-expanded") === "false"); if (more) await p.tap(more.getAttribute("aria-label") ?? more.textContent!.trim());
    await look(p.hill(), p);
  } finally { await p.done(); }
}
/** Any word about it. The page of the money offers $MERRYMEN at all times; that alone is none. */
const THINKING = /done my thinking|think less|couldn't read our \$MERRYMEN/, ALL = ["/home", "/agent", "/money"] as const;

describe("where it is said", () => {
  it("used up: at Home, in the talk and beside the money, with what still runs, when it goes on, and what helps", async () => {
    for (const where of ALL) await at(where, server(report({ spent: true })), (page, p) => {
      assert.match(page, /I've done my thinking for today\. I go on from (tomorrow, )?\d\d:\d\d\. My sell rules and your orders still run\./, where);
      assert.ok([...p.container.querySelectorAll(".fhill a[href='/money#energy']")].some((a) => a.textContent!.includes(home("nEnergyMore"))), `${where}: what helps`);
    });
  });
  it("only low: one quiet line in the talk. Most agents are, all the time, and Home is for what is new", async () => {
    await at("/agent", server(report()), (page) => assert.ok(page.includes(talk("energyLow")), page));
    for (const where of ["/home", "/money"]) await at(where, server(report()), (page) => assert.doesNotMatch(page, THINKING, where));
  });
  it("not read: that is our reading and not their wallet, and never a number", () => at("/agent", server(report(UNREAD)), (page) => { assert.ok(page.includes(talk("energyUnread")), page); assert.match(talk("energyUnread"), /our reading, not your wallet/); assert.doesNotMatch(page, /\b0 \$MERRYMEN|hold 0|[Mm]issing/); }));
  it("nowhere, where nothing is limited, nobody has said a thing, or what was said was about yesterday", async () => {
    for (const e of [null, report({ level: "full" }), report({ gated: false, mode: "observe", spent: true }), report(YESTERDAY)]) for (const where of ALL) await at(where, server(e), (page) => assert.doesNotMatch(page, THINKING, `${where} ${JSON.stringify(e)}`));
  });
});

describe("one number, one line", () => {
  it("the lock of its way of trading stands instead of it in the talk, and no line of a log beside that", () => at("/agent", server(report({ spent: true }), { locked: true, log: "An ordinary warning" }), (page) => {
    assert.ok(page.includes(home("nLock", { need: "100,000", have: "62,400" })), page); assert.doesNotMatch(page, THINKING); assert.doesNotMatch(page, /An ordinary warning/);
  }));
  it("the worker writes the same thing into its log once a day: that line steps aside only while the note says it", async () => {
    await at("/agent", server(report({ spent: true }), { log: LOG }), (page) => { assert.match(page, /done my thinking/); assert.ok(!page.includes(LOG)); });
    // The next day the note is gone, and what is written down stays true.
    await at("/agent", server(report(YESTERDAY), { log: LOG }), (page) => { assert.doesNotMatch(page, THINKING); assert.ok(page.includes(LOG), page); });
    // Any other warning has nothing to do with it.
    await at("/agent", server(report({ spent: true }), { log: "An ordinary warning" }), (page) => { assert.match(page, /done my thinking/); assert.match(page, /An ordinary warning/); });
  });
});

describe("while the books are checked", () => {
  for (const buy of ["ready", "paper", "resign"]) it(`nobody is sent to buy it, to turn something on or to sign (${buy})`, async () => {
    for (const where of [...ALL, "/money#energy"]) await at(where, server(report({ spent: true, buy }), { status: CHECK, locked: true, log: LOG }), (page, p) => {
      assert.doesNotMatch(page, THINKING, where); assert.doesNotMatch(page, /[Mm]issing|dollars on it|The key I trade with/, where); assert.ok(!page.includes(LOG), where);
      for (const door of [money("egAsk"), money("egReal"), money("pmRenew"), home("renew"), home("turnOn")]) assert.equal(p.find(door), null, `${where}: ${door}`);
      if (where !== "/money#energy") assert.ok(page.includes(home("check")), page);
    });
  });
});

describe("what the page may do", () => {
  it("'let me get it' writes the message and nothing else: no order, no send, no yes", () => at("/money#energy", server(report()), async (_, p) => {
    const before = p.asked().length; await p.tap(money("egAsk")); assert.equal(p.at(), "/agent");
    assert.deepEqual([...p.container.querySelectorAll<HTMLTextAreaElement>("textarea")].map((t) => t.value), [money("egAskText")]); assert.equal(p.asked().length, before, "nothing was asked of the server");
  }));
  it("the address stands there whole, beside the way to copy it", () => at("/money#energy", server(report({ spent: true })), (page, p) => { assert.ok(page.replace(/\s/g, "").includes(BOX), page); assert.ok(p.find(/copy/i)); }));
  it("none used is none used, and what nobody could read has no line", async () => {
    await at("/money#energy", server(report({ holderTokens: 0, reviews: { used: 0, allowed: 3 }, entries: { used: 0, allowed: 2 } })), (page) => { assert.match(page, /0 of 3 reviews by the AI/); assert.match(page, /0 of 2 new trades/); assert.match(page, /There are 0\. Still missing: 100,000\./); });
    await at("/money#energy", server(report({ reviews: null, entries: { used: 1, allowed: null } })), (page) => assert.doesNotMatch(page, /reviews by the AI|\d of (\d|null|–|—)/));
  });
  it("what it would take in dollars is said only when the worker said it", () => at("/money#energy", server(report({ estimateUsdg: null })), (page, p) => { assert.ok(p.find(money("egAsk"))); assert.doesNotMatch(page, /\$\d/); }));
  it("on practice, while Merrymen holds real trading back, it does not send anybody to turn it on: that would open nothing", async () => {
    for (const liveBlocker of ["real-trading-not-open", "rollout-hold"]) await at("/money#energy", server(report({ buy: "paper" }), { status: { liveBlocker } }), (page, p) => { assert.match(page, /I'm on practice money, so I don't spend real dollars on it\./); assert.equal(p.find(money("egReal")), null, liveBlocker); assert.equal(p.find(money("egAsk")), null); });
    await at("/money#energy", server(report({ buy: "paper" })), (_, p) => assert.ok(p.find(money("egReal"))));
  });
  it("$MERRYMEN is capacity and nothing more: no price, no returns, no percentage that its owner could change", async () => {
    // "sell rules" are not a word about returns.
    const variants = [{}, UNREAD, { spent: true }, { spent: true, ...UNREAD }, { buy: "paper" }, { buy: "resign" }, { buy: "not-mainnet" }]; let read = 0;
    for (const o of variants) await at("/money#energy", server(report(o)), (page) => { read += page.length; assert.doesNotMatch(page, /price|returns?\b|profit|moon|pump|buyback|burn|invest|\d+(\.\d+)?\s*%/i, JSON.stringify(o)); });
    for (const o of variants.slice(0, 3)) await at("/agent", server(report(o)), (page) => { const line = page.slice(Math.max(0, page.search(THINKING) - 5)).slice(0, 220); assert.ok(line); assert.doesNotMatch(line, /price|returns?\b|profit|moon|pump|buyback|burn|invest|\d+(\.\d+)?\s*%/i); });
    assert.ok(read > 1500, "the words were there to be read");
  });
});
