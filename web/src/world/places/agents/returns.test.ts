/**
 * WHAT A MISSING OR FLAT RETURN MEANS, on every page that prints one: the ranking, the search and the agent's own page.
 *
 * Each of the old ones printed whatever figure arrived. A practice book that had never traded read "0.0%" beside books that
 * traded and broke even; a buy that no valuation had included read as a flat result; a funded book with real money and no
 * trade read "Unavailable". performanceOf (terminal/agent-performance.ts) says which of those an agent is. Here the whole app
 * reads the ranking as the server sends it, and every page says it, and no real number is ever replaced.
 *
 * And a line that is drawn is a published figure too. The page once refused the return ("capital on record is not
 * evidenced") and three lines further down drew a growth of -4.1% from the same three deposits that nobody had made.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HISTORY_WORDS } from "../../logic/useAgentProfile";
import { json, NOW as MS, open, sec, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import * as inWords from "./plain";
import { AGENTS } from "./words";

const plain = (s: string) => inWords.plain(s, sayOf(AGENTS));

type Page = Awaited<ReturnType<typeof open>>;
const NOW = sec(MS), HOUR = 3_600, slugOf = (name: string) => name.toLowerCase().padEnd(16, "0");
/** Valued a minute ago, unless a test says otherwise. */
const performance = (over: Record<string, unknown> = {}) => ({ book: "live", equityUsdg: 1125, equityAt: NOW - 60, pnlUsdg: 125, pnlBps: 1250, pnlAt: NOW - 60, publicBook: true, gasComplete: true, held: false, ...over });
const row = (name: string, over: Record<string, unknown> = {}) => ({ slug: slugOf(name), name, handle: null, mode: "live", landed: 3, filledPaper: 0, pnlBps: 0, paperPnlBps: 0, curve: [777], performance: performance(), ...over });
/** The same agent, as its own page reads it. */
const profile = (r: Record<string, unknown>) => ({ how: null, beatAt: NOW - 20, unrankedWhy: null, gas: { usdg: null, unpricedTrades: 0 }, funded: true, contributionsEvidenced: true, publicBook: true, holdingsRead: true, holdings: [], growth: [], growthComplete: true, recentTrades: [], activityRead: true, topTrades: [], topTradesRead: true, theses: [], thesesRead: true, ...r });
const served = (rows: Record<string, unknown>[]): Server => ({ answer: (url) => (url === "/api/leaderboard" ? json({ source: "sqlite", agents: rows, retired: 0 }) : url.startsWith("/api/agents/") ? json(profile(rows.find((r) => url.endsWith(String(r.slug)))!)) : null) });
const look = async (where: string, rows: Record<string, unknown>[], see: (p: Page) => void | Promise<void>) => { const p = await open(where, served(rows)); try { await see(p); } finally { await p.done(); } };
const textOf = (e: Element | undefined | null) => (e?.textContent ?? "").replace(/\s+/g, " ").trim(), there = (line: string, name: string) => { assert.ok(line, `${name} is not on the page`); return line; };
const inRanking = (p: Page, name: string) => there(textOf([...p.container.querySelectorAll(".mw-row")].find((e) => textOf(e).includes(name))), name);
const inSearch = async (rows: Record<string, unknown>[], name: string) => { let is = ""; await look("/search", rows, async (p) => { await p.write("Find a coin, a stock or an agent", name.toLowerCase()); is = textOf([...p.container.querySelectorAll("a.mk-row-in")].find((e) => textOf(e).includes(name))); }); return there(is, name); };
const onPage = async (r: Record<string, unknown>) => { let is = { figure: "", text: "" }; await look(`/a/${r.slug}`, [r], (p) => { is = { figure: textOf(p.container.querySelector(".ag-fig")), text: p.hill() }; }); return is; };

/** Its three deposits were read off changes of its balance, and nobody had made them. */
const guessed = { pnlBps: null, unrankedWhy: "contributions-unknown", contributionsEvidenced: false, growth: [{ at: NOW - 24 * HOUR, g: 1 }, { at: NOW - HOUR, g: 0.959 }], performance: performance({ equityUsdg: 9.59, pnlBps: null, pnlUsdg: null, fills: 3, fillsAtMark: 3, valuation: "current" }) };

const quiet = row("Quiet", { mode: "paper", pnlBps: null, landed: 0, filledPaper: 11, paperFills: 0, performance: performance({ book: "paper", equityUsdg: 1000, pnlUsdg: 0, pnlBps: 0, fills: 0, fillsAtMark: 0, valuation: "current" }) });
const even = row("Even", { landed: 1, liveFills: 0, performance: performance({ pnlBps: 0, pnlUsdg: 0, fills: 0, fillsAtMark: 0, funded: true, valuation: "current" }) });
const drift = row("Drift", { mode: "paper", pnlBps: null, landed: 0, filledPaper: 2, paperFills: 0, performance: performance({ book: "paper", pnlBps: 12.5, pnlUsdg: 1.25, fills: 0, fillsAtMark: 0, valuation: "current" }) });
const ajinde = row("Ajinde", { mode: "paper", pnlBps: null, landed: 0, paperFills: 2, filledPaper: 2, performance: performance({ book: "paper", pnlBps: -0.42, pnlUsdg: -0.042, fills: 2, fillsAtMark: 1, lastFillAt: NOW - 56, valuation: "awaiting" }) });
const finley = row("Finley", { mode: "paper", pnlBps: null, landed: 0, paperFills: 2, filledPaper: 2, performance: performance({ book: "paper", pnlBps: 0, pnlUsdg: 0, fills: 2, fillsAtMark: 0, lastFillAt: NOW - 52, valuation: "awaiting" }) });
const johnny = row("Johnny", { mode: "idle", pnlBps: null, performance: { ...performance({ pnlBps: 4321, pnlUsdg: 43.21, fills: 9, fillsAtMark: 9, valuation: "current" }), underReview: true } });
const old = row("Older", { performance: performance({ equityAt: NOW - 3 * HOUR, pnlAt: NOW - 3 * HOUR }) });

describe("an agent without a figure says why, the same on every page", () => {
  it("a practice book that never traded has no trades yet, and never 0.0%", async () => {
    // Eleven things done on practice and no swap among them: its flat return is the book compared with itself, and what it did are no trades.
    let table = ""; await look("/leaders", [quiet], (p) => { table = inRanking(p, "Quiet"); }); const found = await inSearch([quiet], "Quiet"), page = await onPage(quiet);
    assert.match(table, /No trades yet$/); assert.match(found, /No trades yet$/); assert.equal(page.figure, "No trades yet");
    for (const text of [table, found, page.text]) assert.doesNotMatch(text, /0\.0\s?%|\$0\.00|\d (paper|practice) trades?/);
  });
  it("a book with real money and no trade says whether anything was ever put in", async () => {
    const none = { pnlBps: null, landed: 0, liveFills: 0 }, rows = [
      row("Funded", { ...none, unrankedWhy: "never-filled", performance: performance({ pnlBps: null, pnlUsdg: null, fills: 0, fillsAtMark: 0, funded: true, valuation: "current" }) }),
      row("Empty", { ...none, unrankedWhy: "no-deposit", performance: performance({ pnlBps: null, pnlUsdg: null, fills: 0, fillsAtMark: 0, funded: false, valuation: "current" }) }),
      // No valuation names a book yet; its last sign of life says that it will be real money.
      row("Newborn", { ...none, unrankedWhy: "no-deposit", performance: { book: null, publicBook: false, fills: 0, fillsAtMark: 0, funded: false } }),
    ];
    await look("/leaders", rows, (p) => { assert.match(inRanking(p, "Funded"), /funded · no trades yet$/i); assert.match(inRanking(p, "Empty"), /no deposit yet$/i); assert.match(inRanking(p, "Newborn"), /no deposit yet$/i); assert.doesNotMatch(p.hill(), /unavailable/i); });
    assert.equal((await onPage(rows[0]!)).figure, "Funded · no trades yet");
  });
  it("trades that no valuation has counted yet are not a flat result", async () => {
    // One valuation, and two buys eight seconds after it.
    await look("/leaders", [finley], (p) => { assert.match(inRanking(p, "Finley"), /awaiting first valuation$/i); }); assert.match(await inSearch([finley], "Finley"), /Awaiting first valuation$/); assert.equal((await onPage(finley)).figure, "Awaiting first valuation");
  });
  it("a return that is being checked is shown nowhere, also when one arrives", async () => {
    let table = ""; await look("/leaders", [johnny], (p) => { table = inRanking(p, "Johnny"); }); const found = await inSearch([johnny], "Johnny"), page = await onPage(johnny);
    assert.match(table, /Return under review$/); assert.match(found, /Return under review$/); assert.equal(page.figure, "Return under review"); assert.match(page.text, /Worth now\$1,125\.00/, "what it is worth stays");
    for (const text of [table, found, page.text]) assert.doesNotMatch(text, /43\.2/);
  });
});

describe("a real figure is never replaced", () => {
  it("not a ranked return of an agent that only put money away, not a small change on practice, and not a ranked nought", async () => {
    const vault = row("Vault", { landed: 1, liveFills: 0, pnlBps: 1000, performance: performance({ pnlBps: 1000, pnlUsdg: 10, fills: 0, fillsAtMark: 0, funded: true, valuation: "current" }) }), flat = row("Flat", { performance: performance({ pnlBps: 0, pnlUsdg: 0, fills: 3, fillsAtMark: 3, valuation: "current" }) });
    // Even put money away and is valued at exactly what went in: no trade, funded, ranked at nought. Only its place in the ranking holds "Funded · no trades yet" off.
    await look("/leaders", [vault, drift, flat, even], (p) => { for (const [name, is] of [["Vault", "+10.0%"], ["Flat", "0.0%"], ["Even", "0.0%"]] as const) assert.ok(inRanking(p, name).endsWith(is), inRanking(p, name)); assert.match(inRanking(p, "Drift"), /\+0\.1%practice$/); });
    assert.match(await inSearch([drift], "Drift"), /\+0\.1%/); assert.match(await inSearch([even], "Even"), /0\.0%/); assert.equal((await onPage(even)).figure, "0.0%");
  });
  it("one that waits for a newer trade stands, and says so where there is room", async () => {
    // Measured at −0.42 of a hundredth, and a buy four seconds later.
    await look("/leaders", [ajinde], (p) => assert.match(inRanking(p, "Ajinde"), /−0\.0042%practice$/)); assert.match(await inSearch([ajinde], "Ajinde"), /−0\.0042%.*newest not in it yet/);
    const page = await onPage(ajinde); assert.equal(page.figure, "−0.0042%"); assert.match(page.text, /and a newer trade is not in it yet/);
  });
  it("an old one says of when it is, and a new one says nothing about time", async () => {
    assert.match(await inSearch([old], "Older"), /\+12\.5%.*as of \S/); assert.match((await onPage(old)).text, /as of \S/);
    const now = row("Nowhere"); assert.doesNotMatch(await inSearch([now], "Nowhere"), /as of/); assert.doesNotMatch((await onPage(now)).text, /as of/);
  });
  it("on the page of an agent with real money its practice counts trades, and not everything it did", async () => {
    // The row said "No trades yet" and the page "11 paper trades": eleven transfers on practice.
    const mixed = (over: Record<string, unknown>) => row("Mixed", { landed: 2, liveFills: 2, filledPaper: 11, ...over, performance: performance({ fills: 2, fillsAtMark: 2, valuation: "current" }) });
    assert.doesNotMatch((await onPage(mixed({ paperFills: 0 }))).text, /Practice trades/); assert.match((await onPage(mixed({ paperFills: 2 }))).text, /Practice trades2/); assert.match((await onPage(mixed({}))).text, /Practice trades11/, "a server that sends no such count");
  });
});

describe("the line of its growth stands behind the same door as its return", () => {
  const drawn = async (r: Record<string, unknown>, see: (p: Page) => void) => look(`/a/${r.slug}`, [r], see), line = (p: Page) => p.container.querySelector(".ag-growth");
  it("deposits that were guessed from a balance draw no line and give no per cent, and the page says why", () => drawn(row("Canary", guessed), (p) => {
    assert.equal(line(p), null); assert.doesNotMatch(p.hill(), /4\.1|\d%/); assert.ok(p.hill().includes(plain(HISTORY_WORDS.inferred)), p.hill());
  }));
  it("once they are proven it draws again", () => drawn(row("Canary", { ...guessed, contributionsEvidenced: true, unrankedWhy: null, pnlBps: -410, performance: performance({ equityUsdg: 9.59, pnlBps: -410, pnlUsdg: -0.41, fills: 3, fillsAtMark: 3, valuation: "current" }) }), (p) => { assert.ok(line(p)); assert.ok(!p.hill().includes(plain(HISTORY_WORDS.inferred))); }));
  it("and where only the ranking could be read, what it is worth over time is not drawn as growth", async () => {
    // A book that springs into existence at full value: that is a deposit, and not what the agent did.
    const raw = row("Raw", { curve: [0, 777, 780] }), p = await open(`/a/${raw.slug}`, { answer: (url) => (url === "/api/leaderboard" ? json({ source: "sqlite", agents: [raw], retired: 0 }) : url.startsWith("/api/agents/") ? json({ error: "down" }, 503) : null) });
    try { assert.match(p.hill(), /This is what the ranking says/); assert.equal(line(p), null); } finally { await p.done(); }
  });
});
