/**
 * THE RANKING AS IT IS DRAWN, in the whole app with the answer of /api/leaderboard put together by hand.
 *
 * With no real return ranked, the list once kept the order of the server: the agents with real money first, all of them
 * waiting for a fee to be written down, and the practice returns further down where nobody saw them. Then a private book
 * was asked for its dollars, a figure that was no figure became 0.0%, and accounts that nobody runs any more left the list
 * without a word. The order is made in terminal/board-order.ts and the words in logic/board-rows.ts; here the page is read.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { json, NOW as MS, open, sec, type Server } from "../../stand-in";

type Page = Awaited<ReturnType<typeof open>>;
type Bag = Record<string, unknown>;
const NOW = sec(MS), slugOf = (name: string) => name.toLowerCase().padEnd(16, "0");
const performance = (over: Bag = {}) => ({ book: "live", equityUsdg: 1125, equityAt: NOW - 60, pnlUsdg: 125, pnlBps: 1250, pnlAt: NOW - 60, publicBook: true, gasComplete: true, held: false, ...over });
const row = (name: string, over: Bag = {}) => ({ slug: slugOf(name), name, handle: null, mode: "live", landed: 3, filledPaper: 0, pnlBps: 0, paperPnlBps: 0, curve: [777], performance: performance(), ...over });
const real = (name: string, bps: number) => row(name, { pnlBps: bps, performance: performance({ pnlBps: bps }) });
/** Real money, trades, and a fee that is not written down yet: it is listed and has no return to show. */
const waiting = (name: string) => row(name, { pnlBps: null, unrankedWhy: "gas-pending", performance: performance({ pnlUsdg: null, pnlBps: null, gasComplete: false, fills: 9, fillsAtMark: 9, valuation: "current" }) });
const practising = (name: string, bps: number, fills = 8) => row(name, { mode: "paper", pnlBps: null, unrankedWhy: "paper", paperPnlBps: bps, landed: 0, filledPaper: 8, paperFills: fills, performance: performance({ book: "paper", publicBook: false, pnlUsdg: null, pnlBps: bps, fills, fillsAtMark: fills, valuation: "current" }) });
const served = (body: Bag): Server => ({ answer: (url) => (url.endsWith("/api/leaderboard") ? json({ source: "sqlite", ...body }) : null) });
const look = async (body: Bag, see: (p: Page) => void | Promise<void>) => { const p = await open("/leaders", served(body)); try { await see(p); } finally { await p.done(); } };
const flat = (e: Element | null | undefined) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
const rows = (p: Page) => [...p.container.querySelectorAll<HTMLElement>(".ag-rank-g .mw-row")];
const rowOf = (p: Page, name: string) => { const e = rows(p).find((r) => r.querySelector("[data-slug]")?.getAttribute("data-slug") === slugOf(name)); assert.ok(e, `${name} is not on the page`); return e; };
const names = (p: Page) => rows(p).map((r) => r.querySelector("[data-slug]")!.getAttribute("data-slug")!.replace(/0+$/, ""));

describe("who stands where", () => {
  it("only a real return has a place; a practice one comes after them, with the word, and before everybody without a figure", () => look({ agents: [waiting("Gas"), practising("Quiet", 0, 0), practising("Paper", 300), real("Low", 500), real("High", 1200)], retired: 0 }, (p) => {
    assert.deepEqual(names(p), ["high", "low", "paper", "gas", "quiet"]); assert.deepEqual(rows(p).map((r) => flat(r.querySelector(".ag-r-place"))), ["1", "2", "", "", ""]);
    assert.match(flat(rowOf(p, "Paper")), /\+3\.0%practice$/); for (const name of ["High", "Low"]) assert.doesNotMatch(flat(rowOf(p, name)), /practice/); assert.doesNotMatch(flat(rowOf(p, "Quiet")), /%/, "it never traded: no flat 0.0% among those who did");
  }));
  it("on a day when no real return is ranked, the practice ones are the first thing on it, the best on top", () => look({ agents: [waiting("Shogun"), waiting("Vector"), practising("Bullet", 0, 0), practising("Wills", 4.6), practising("Reply", 10), practising("Gui", -5)], retired: 0 }, (p) => {
    assert.match(p.hill(), /Nobody has a ranked real return yet\./); assert.deepEqual(names(p).slice(0, 3), ["reply", "wills", "gui"]); assert.ok(rows(p).slice(0, 3).every((r) => /%practice$/.test(flat(r)) && !r.querySelector(".ag-r-place")));
  }));
});

describe("what a row never says", () => {
  it("the dollars of a private book, on no page and in no corner of it, also when a server sends them", async () => {
    const agents = [row("Private", { performance: performance({ publicBook: false, equityUsdg: 9876, pnlUsdg: 5432 }) })]; await look({ agents, retired: 0 }, (p) => { assert.match(flat(rowOf(p, "Private")), /\+12\.5%$/, "its return is public"); assert.doesNotMatch(p.container.innerHTML, /9,?876|5,?432/); });
    // Its own page, with nothing but the ranking to go by.
    const p = await open(`/a/${slugOf("Private")}`, { answer: (url) => (url.includes("/api/agents/") ? json({ error: "down" }, 503) : url.endsWith("/api/leaderboard") ? json({ source: "sqlite", agents, retired: 0 }) : null) }); try { assert.match(p.hill(), /\+12\.5%/); assert.doesNotMatch(p.container.innerHTML, /9,?876|5,?432/); } finally { await p.done(); }
  });
  it("a figure that is no figure is not made into one, and an old one does not stand in for it", () => look({ agents: [
    row("Broken", { pnlBps: 9900, performance: { book: "live", publicBook: true, pnlBps: "", equityUsdg: "0", pnlUsdg: null, equityAt: 1e20, pnlAt: -1, gasComplete: null, held: false } }), row("Unread", { pnlBps: 9900, performance: performance({ equityUsdg: null, pnlUsdg: null, pnlBps: null }) }),
  ], retired: 0 }, (p) => { for (const name of ["Broken", "Unread"]) assert.match(flat(rowOf(p, name)), /awaiting valuation$/i); assert.doesNotMatch(p.hill(), /99\.0|0\.0%|\$/); }));
  it("a return that leaves out some fees is marked as rough, and has no place", () => look({ agents: [row("Rough", { pnlBps: null, unrankedWhy: "gas-pending", performance: performance({ pnlUsdg: 12.5, pnlBps: 1250, gasComplete: false, pnlEstimated: true }) })], retired: 0 }, (p) => { assert.match(flat(rowOf(p, "Rough")), /≈ \+12\.5%$/); assert.equal(rowOf(p, "Rough").querySelector(".ag-r-place"), null); }));
  it("that somebody who has been quiet for long has run out: only what they are today is said", () => look({ agents: [
    // A named agent with a good key, quiet for weeks. A flag that an older server still sends is not read.
    row("Still", { mode: "paper", performance: performance({ book: "paper", publicBook: false, equityAt: NOW - 60 * 86_400 }) }), row("Flagged", { mode: "idle", notRunning: true, performance: performance({ equityAt: NOW - 60 * 86_400 }) }),
  ], retired: 0 }, (p) => { assert.match(flat(rowOf(p, "Flagged")), /not running now/); assert.doesNotMatch(flat(rowOf(p, "Still")), /not running/); assert.doesNotMatch(p.hill(), /expire|run out|sign|renew/i); }));
});

describe("accounts that nobody runs any more", () => {
  const gone = [{ slug: slugOf("Ghost"), name: "Ghost", book: "live", pnlBps: 420, pnlUsdg: 4.2, estimated: true, trades: 7, lastValuedAt: NOW - 86_400 }, { slug: null, name: "Robin", book: "paper", pnlBps: -150, pnlUsdg: null, estimated: false, trades: 2, lastValuedAt: null }, { slug: null, name: "Robin", book: null, pnlBps: null, pnlUsdg: null, estimated: false, trades: 0, lastValuedAt: null }];
  it("are counted, with the last return that each of them had, and never among the others", () => look({ agents: [real("Alive", 500)], retired: 3, retiredAgents: gone }, async (p) => {
    assert.deepEqual(names(p), ["alive"]); await p.tap("Retired accounts (3)"); const old = [...p.container.querySelectorAll<HTMLElement>(".ag-rank-foot .mw-row")]; assert.equal(old.length, 3);
    assert.match(flat(old[0]), /Ghost7 trades≈ \+4\.2%≈ \+\$4\.20/); assert.match(flat(old[1]), /Robin2 paper trades−1\.5%practice/); assert.match(flat(old[2]), /No trades$/);
    // Without a name of its own in our books there is no page to open.
    assert.deepEqual(old.map((e) => (e.matches("a") ? e : e.querySelector("a"))?.getAttribute("href") ?? null), [`/a/${slugOf("Ghost")}`, null, null]);
  }));
  it("are said to have run when they are all there is, and a number that nobody could tell is not one", async () => {
    await look({ agents: [], retired: 4 }, (p) => { assert.match(p.hill(), /No agent is running right now\./); assert.match(p.hill(), /Retired accounts \(4\)/); assert.doesNotMatch(p.hill(), /Nobody has traded yet/, "four that ran are not nobody"); });
    for (const retired of [0, null, undefined, "3"]) await look({ agents: [], retired }, (p) => { assert.match(p.hill(), /Nobody has traded yet\./, String(retired)); assert.doesNotMatch(p.hill(), /Retired/, String(retired)); });
  });
});
