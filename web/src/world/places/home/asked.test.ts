/**
 * "WILL IT NOW START TRADING?", asked in the group chat by an owner with $318 in the account, who was looking at a total, a
 * split and "building today". All of it was true and none of it was an answer. And, a few weeks later: "It says it can't
 * trade." "Because no ETH." "But there is 15 bucks in it." This is what Home answers now, read off the whole app
 * (stand-in.ts). That every rule which stops an agent has its sentence and its remedy is in blockers.test.ts, and which of
 * the worker's warnings is the one that counts in logic/note.test.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clock } from "../../logic/at";
import { booked, GRANT, HOUR, MIN, NOW, open, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { HOMETALK } from "./talk/words";
import { HOME } from "./words";

type Page = Awaited<ReturnType<typeof open>>;
const say = sayOf(HOME), at = async (where: string, server: Server, look: (p: Page) => void | Promise<void>) => { const p = await open(where, server); try { await look(p); } finally { await p.done(); } };
const has = (p: Page, words: string | RegExp) => assert.ok(typeof words === "string" ? p.text().includes(words) : words.test(p.text()), `${words} is missing in: ${p.text()}`), not = (p: Page, words: string | RegExp) => assert.ok(typeof words === "string" ? !p.text().includes(words) : !words.test(p.text()), `${words} stands in: ${p.text()}`);
const nothingYet = { trades: [], landed: 0 }, dry = { ethWei: "0", cashUsdg: "15000000", vaultUsdg: "0" };

describe("what an owner asks first", () => {
  it("money is in and nothing was bought yet: that this is so, that it is looking, and that it may take a while", () => at("/home", { feed: nothingYet }, (p) => {
    has(p, say("never")); has(p, say("neverWhy")); not(p, /can't|stopped|paused|wrong/i);
  }));
  it("money is in and no ETH: the money stands there with the sentence, so nobody reads that it is gone", () => at("/home", { status: { mode: "idle", liveBlocker: "no-gas", balances: dry }, feed: nothingYet }, (p) => {
    // Two things, and only one of them is missing. Named alone, the missing one reads as a denial of the other.
    has(p, "$21.40"); has(p, /I have dollars, but no ETH/); has(p, say("noFeeWhy"));
  }));
  it("nothing in the account at all: nobody is told that there are dollars", () => at("/home", { status: { mode: "idle", liveBlocker: "no-gas", balances: { ...dry, cashUsdg: "0" } }, feed: nothingYet }, (p) => { has(p, /no ETH for the network fee/); not(p, /I have dollars/); }));
  it("whoever sends ETH reads on which network, and what happens on another one", () => at("/deposit#ether", { status: { balances: { ...dry, cashUsdg: "0" } }, feed: nothingYet }, async (p) => {
    await p.tap("Robinhood Chain"); has(p, "ETH only, on Robinhood Chain."); has(p, /On any other network it is not my address/);
  }));
  it("on the practice network nobody is asked to send anything to Robinhood Chain", async () => {
    // One address on two networks. Named wrongly, real dollars go where only a test coin works.
    for (const where of ["/deposit#usdg", "/deposit#ether"]) await at(where, { status: { grant: { ...GRANT, chainId: 46630 }, balances: { ...dry, cashUsdg: "0" } }, feed: nothingYet }, (p) => { assert.match(p.hill(), /only, on chain 46630/); assert.doesNotMatch(p.hill(), /Robinhood Chain/); });
  });
  it("where Merrymen pays for the trades, it is also said what it does not pay for", async () => {
    // Told that they need no ETH at all, an owner would trade happily and then find that their money cannot be taken out.
    for (const where of ["/deposit#usdg", "/deposit#ether"]) await at(where, { status: { gasSponsored: true, balances: { ...dry, cashUsdg: "0" } }, feed: nothingYet }, (p) => has(p, /taking money out still need a little ETH/));
  });
});

describe("what the worker wrote is read by its owner", () => {
  // For months it wrote "this agent CANNOT trade live" the moment that became true, and no page showed one of them. 1,311 tries without a trade looked like a broken road when there had never been a road.
  const NO = "no ETH in the account — every operation fails before it reaches the chain. Send ETH to 0xabc on chain 4663; USDG alone cannot pay gas.", event = (level: string, message: string, ago: number) => ({ level, message, created_at: booked(NOW - ago) });
  it("a warning stands on Home with its time, and the small talk does not", () => at("/home", { feed: { events: [event("ok", "armed", MIN), event("warn", "A price feed is stale.", 2 * HOUR)] } }, (p) => { has(p, `A price feed is stale. ${clock(NOW - 2 * HOUR)}`); not(p, "armed"); }));
  it("so does a failure", () => at("/home", { feed: { events: [event("err", "The buy could not be sent.", 2 * HOUR)] } }, (p) => has(p, "The buy could not be sent.")));
  it("once it is put away, the next thing that is wrong comes up, and not an older copy of the same", () => at("/home", { feed: { events: [event("warn", "No key.", MIN), event("warn", "No key.", HOUR), event("warn", "The account is not there yet.", 2 * HOUR)] } }, async (p) => {
    has(p, "No key."); not(p, "The account is not there yet."); await p.tap(say("nAway")); not(p, "No key."); has(p, "The account is not there yet.");
  }));
  it("that there is no ETH is said while it is so, and no longer when the fee is paid or some has come", async () => {
    const wrote = { events: [event("err", NO, 3 * HOUR)] };
    await at("/home", { status: { mode: "idle", liveBlocker: "no-gas", balances: dry }, feed: { ...nothingYet, ...wrote } }, (p) => has(p, /every operation fails/));
    for (const status of [{ gasSponsored: true, balances: dry }, {}]) await at("/home", { status, feed: wrote }, (p) => { has(p, "Bought $5 of PEPE"); not(p, /every operation fails|Send ETH/); });
  });
});

describe("in plain words, whatever is said", () => {
  const ALL = Object.entries({ ...HOME, ...Object.fromEntries(Object.entries(HOMETALK).map(([k, v]) => [`talk.${k}`, v])) }) as [string, string][];
  it("none of the words of the old screen, which nobody understood", () => { for (const [key, words] of ALL) assert.doesNotMatch(words, /\bequity\b|\bsession key\b|steady-basket|weekend-gap|\bbps\b|\bwall\b|\bgrant\b|\bpositions\b/i, key); });
  // USDG is what somebody has to send, and "money" could be ETH. Behind a number it makes a balance look like a machine's.
  it("USDG is a thing to send and never the unit of a number", () => { for (const [key, words] of ALL) assert.doesNotMatch(words, /[\d.,}]\s*USDG/, key); });
  // This page has no calendar of the exchange, so that it is shut would be made up.
  it("that the market is closed is claimed by nobody", () => { for (const [key, words] of ALL) assert.doesNotMatch(words, /market is (closed|shut)|opens at|market hours/i, key); });
});
