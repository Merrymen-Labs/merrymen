/**
 * WHAT A STRANGER AND THE OWNER SEE ON AN AGENT'S PAGE, drawn whole. The rules are proven where they are made
 * (terminal/profile-view.test.ts, terminal/agent-performance.test.ts, logic/useAgentProfile.test.ts), and what a missing or
 * a flat return means in returns.test.ts; this proves that the page keeps to them: a private book prints no dollar whatever
 * a server sends, the owner of one sees their own and nobody else does, and nothing that was not read looks like nought.
 */
import { json, MIN, NOW as MS, open, sec } from "../../stand-in";
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { act } from "react";
import { deferred } from "@/terminal/test-dom";
import { tap } from "../../kit/test-hand";

type Page = Awaited<ReturnType<typeof open>>;
const NOW = sec(MS), H = 3_600, SHOGUN = "shogun0000000000";
const performance = (o: Record<string, unknown> = {}) => ({ book: "live", equityUsdg: 1125, equityAt: NOW - 60, pnlUsdg: 125, pnlBps: 1250, pnlAt: NOW - 60, publicBook: true, gasComplete: true, held: false, ...o });
/** As `/api/agents/<slug>` answers. */
const agent = (o: Record<string, unknown> = {}) => ({ slug: SHOGUN, name: "Shogun", handle: null, mode: "live", landed: 4, filledPaper: 0, pnlBps: 1250, paperPnlBps: 0, curve: [777], performance: performance(), how: null, beatAt: NOW - 20, unrankedWhy: null, gas: { usdg: null, unpricedTrades: 0 }, funded: true, contributionsEvidenced: true, publicBook: true, holdingsRead: true, holdings: [], growth: [], growthComplete: true, recentTrades: [], activityRead: true, topTrades: [], topTradesRead: true, theses: [], thesesRead: true, ...o });
/** The reader's own, whose book is closed: the public read carries no money, not even to them. */
const mine = (o: Record<string, unknown> = {}, p: Record<string, unknown> = {}) => agent({ slug: "robin", name: "Robin", publicBook: false, performance: performance({ publicBook: false, equityUsdg: null, pnlUsdg: null, ...p }), ...o });
/** And as `/api/agents/<slug>/own` answers its owner. */
const own = (figures: Record<string, unknown> = {}, o: Record<string, unknown> = {}) => ({ recentTrades: [], activityRead: true, topTrades: [], topTradesRead: true, figuresRead: true, figures: { book: "live", equityUsdg: 1125, equityAt: NOW - 60, pnlUsdg: 125, pnlAt: NOW - 60, underReview: false, pnlEstimated: false, ...figures }, ...o });
const fill = (id: string, action: "buy" | "sell", at: number, bps: number | null, size: number | null, usd: number | null = null, o: Record<string, unknown> = {}) => ({ id, action, symbol: "CASHCAT", displayName: "Cash Cat", at, paper: false, sizeUsdg: size, realizedPnlUsdg: usd, realizedPnlBps: bps, ...o });

let p: Page, served: Record<string, unknown>, theirs: () => Response | Promise<Response>, saves: () => Response;
const answer = (url: string, init?: RequestInit) => (init?.method === "PUT" ? saves() : url === "/api/leaderboard" ? json({ source: "sqlite", agents: [served], retired: 0 }) : url.endsWith("/own") ? theirs() : url.startsWith("/api/agents/") ? json(served) : null);
const look = async (a: Record<string, unknown>, owner: Response | (() => Response | Promise<Response>) = json({ error: "Agent not found" }, 404)) => { await p?.done(); served = a; theirs = typeof owner === "function" ? owner : () => owner.clone(); saves = () => json({ ok: true }); p = await open(`/a/${a.slug}`, { answer }); };
afterEach(async () => { await p?.done(); p = undefined as unknown as Page; });
const plain = (e: Element | null | undefined) => (e?.textContent ?? "").replace(/\s+/g, " ").trim(), part = (name: RegExp) => { const e = [...p.container.querySelectorAll("section[aria-label]")].find((s) => name.test(s.getAttribute("aria-label")!)); if (!e) throw new Error(`no part called ${name} in: ${p.hill()}`); return e; };
const figure = () => plain(p.container.querySelector(".ag-fig")), worth = () => plain(part(/^Its return/).querySelector("dl dd")), rows = (name: RegExp) => [...part(name).querySelectorAll(".mw-row")].map(plain), asked = () => p.sent.filter((s) => s.url.endsWith("/own")).map((s) => s.url), book = () => p.container.querySelector<HTMLElement>(".ag-book [role=switch]");
const reread = async () => { p.later(2 * MIN); await act(async () => { document.dispatchEvent(new Event("visibilitychange")); }); await p.settle(); };

describe("its return and what it is worth", () => {
  it("the return is the exact one of the book it names, what it is worth stands beside it, and a value still being checked says so", async () => {
    await look(agent({ pnlBps: 0, performance: performance({ book: "paper", equityUsdg: 999.961086, equityAt: NOW - 60, pnlUsdg: -0.038914, pnlBps: -0.38914, pnlAt: NOW - 160, gasComplete: null, held: true }), growth: [{ at: NOW - 9 * H, g: 1 }, { at: NOW, g: 1.2 }] }));
    assert.equal(figure(), "−0.0039%"); const r = plain(part(/^Its return on practice/)); assert.match(r, /Its return on practice\. That is −\$0\.04\./); assert.match(r, /Changing between practice and real money does not start it again\./); assert.match(r, /Worth now, on practice\$999\.96waiting to be checked/);
    assert.equal(p.container.querySelector(".ag-growth"), null, "a value on practice never borrows the growth of real money"); await p.tap("When this was measured"); assert.match(p.hill(), /Valued .*Return measured .*The newest value is still being checked/);
  });
  it("a figure that is private or could not be read never falls back to an older one, and is not nought", async () => {
    const closed = performance({ equityUsdg: 9876, pnlUsdg: 5432, pnlBps: null, pnlAt: null, publicBook: false, gasComplete: false });
    for (const a of [agent({ pnlBps: 9900, publicBook: false, performance: closed }), mine({ pnlBps: 9900, performance: closed })]) { await look(a); assert.equal(figure(), "Its return could not be read."); assert.equal(worth(), "private"); assert.match(p.hill(), /Some network fees are not on record yet\./); assert.doesNotMatch(p.hill(), /9,?876|5,?432|99\.0|\$/); }
    await look(agent({ performance: { ...closed, publicBook: true, equityUsdg: null, pnlUsdg: null, gasComplete: null } })); assert.equal(worth(), "could not be read"); assert.doesNotMatch(p.hill(), /\$/);
  });
  it("says of its trades what was read, and nothing that was not", async () => {
    await look(agent({ tradeCount: 12, tradeCountFloor: false, avgHoldSec: 3 * H + 20 * 60, joinedAt: null, gasless: true })); assert.match(plain(p.container.querySelector(".ag-facts")), /12 trades, holds for about 3h 20m, somebody else pays its network fees\./); assert.doesNotMatch(p.hill(), /here since/);
    await look(agent()); assert.equal(plain(p.container.querySelector(".ag-facts")), "");
  });
  it("network fees stand by themselves, and in dollars only where the whole book is open", async () => {
    const gas = { usdg: 12.34, unpricedTrades: 1 }; await look(agent({ gas })); assert.match(p.hill(), /Network fees on record: \$12\.34\. 1 trade had fees we could not price, so this is not all of it\./);
    for (const open of [false, true]) { await look(agent({ publicBook: open, performance: performance({ publicBook: false }), gas })); assert.doesNotMatch(p.hill(), /\$|Network fees on record/); }
    await look(agent({ publicBook: false, performance: performance({ publicBook: false }), gasless: true })); assert.match(p.hill(), /Somebody else paid the network fees of all its recorded trades\./); assert.doesNotMatch(p.hill(), /\$/);
  });
  it("its growth opens on all of it, and a time its history does not reach cannot be chosen", async () => {
    await look(agent({ growth: [{ at: NOW - 9 * H, g: 1 }, { at: NOW - 4 * H, g: 1.1 }, { at: NOW, g: 1.215 }] })); const w = [...part(/^Its return/).querySelectorAll<HTMLElement>(".ag-growth button")]; assert.deepEqual(w.map(plain), ["1 day", "7 days", "30 days", "all of it"]);
    const on = (b: Element) => ["aria-checked", "aria-pressed", "aria-current", "aria-selected"].some((a) => (b.getAttribute(a) ?? "false") !== "false"); assert.deepEqual(w.map(on), [false, false, false, true]); await tap(p.dom, w[0]!); assert.deepEqual(w.map(on).at(-1), false); assert.match(plain(part(/^Its return/)), /Its history is shorter than/);
  });
});

describe("its trades", () => {
  const sales = [fill("1", "sell", NOW - 60, 4_210, null, 3.1), fill("2", "sell", NOW - 90, -500, null, null, { symbol: "CHUMP", displayName: null })];
  it("its best sales by return; dollars only from an open book, also when a closed one is sent with some", async () => {
    await look(agent({ publicBook: false, topTrades: sales })); assert.deepEqual(rows(/^Best sales/), ["1CATCash Cat+42.1%", "2CHUMCHUMP−5.0%"]); assert.doesNotMatch(plain(part(/^Best sales/)), /\$/); await look(agent({ topTrades: sales })); assert.match(rows(/^Best sales/)[0]!, /\+42\.1%\+\$3\.10$/);
  });
  it("no sale yet and a list we could not read are two things, and nothing is promised of the second", async () => {
    await look(agent()); assert.match(plain(part(/^Best sales/)), /No closed trades yet\./); await look(agent({ topTradesRead: false })); assert.match(plain(part(/^Best sales/)), /We could not read its best sales\.$/); assert.doesNotMatch(p.hill(), /No closed trades yet/);
  });
  it("each of its buys and sells: a return on a sale only, the coin by its own name, how long ago and exactly when, and no dollar of a closed book", async () => {
    const recentTrades = [fill("2", "sell", NOW - 60, 1_234, 12, 3.1), fill("1", "buy", NOW - 3 * H, null, 9)]; await look(agent({ publicBook: false, recentTrades })); const list = () => rows(/^Buys and sells/); assert.deepEqual(list(), ["CATSold Cash Cat1 min ago+12.3%", "CATBought Cash Cat3 h ago"]); assert.doesNotMatch(plain(part(/^Buys and sells/)), /\$/); assert.match(plain(part(/^Buys and sells/)), /Its sizes are private\./);
    const t = part(/^Buys and sells/).querySelector("time")!; assert.equal(t.getAttribute("datetime"), new Date((NOW - 60) * 1000).toISOString()); assert.match(t.title, /2027/);
    await look(agent({ recentTrades })); assert.deepEqual(list(), ["CATSold Cash Cat1 min ago, $12.00+12.3%+$3.10", "CATBought Cash Cat3 h ago, $9.00"]); assert.doesNotMatch(plain(part(/^Buys and sells/)), /private/);
  });
  it("in a long list one side alone can be asked for; a short one asks nothing, and what is neither stands only among everything", async () => {
    const recentTrades = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => fill(String(n), n % 4 ? "buy" : "sell", NOW - n * 60, n % 4 ? null : 1_000, 5)).concat(fill("9", "swap" as "buy", NOW - 600, null, 5)); await look(agent({ recentTrades }));
    const list = () => rows(/^Buys and sells/).map((t) => /Bought|Sold|Swapped/.exec(t)?.[0]), says = () => plain(part(/^Buys and sells/).querySelector(".ag-filter"));
    assert.equal(says(), "Show everything."); assert.equal(list().length, 6); await p.tap("everything. Press for what it bought."); assert.equal(says(), "Show what it bought."); assert.deepEqual(list(), Array(6).fill("Bought"));
    await p.tap("what it bought. Press for what it sold."); assert.deepEqual(list(), ["Sold", "Sold"]); await p.tap("what it sold. Press for everything."); await act(async () => { [...part(/^Buys and sells/).querySelectorAll<HTMLElement>("button")].find((b) => plain(b) === "Show more")!.click(); }); assert.deepEqual(list().filter((x) => x === "Swapped"), ["Swapped"]); assert.equal(list().length, 9);
    await look(agent({ recentTrades: recentTrades.slice(0, 5) })); assert.equal(list().length, 5); assert.equal(says(), "");
  });
  it("in what it did lately a decision to wait has no size, whatever number was sent with it, and a real trade keeps its own", async () => {
    const did = (action: string, sizeUsdg: number, ago: number, symbol: string) => { const at = NOW - ago; return { name: "Shogun", slug: SHOGUN, handle: null, handleVerified: false, action, symbol, displayName: null, sizeUsdg, reason: `${symbol}: wait and see.`, post: null, paper: false, head: `${action} ${symbol}`, outcome: action === "hold" ? "view" : "landed", outcomeText: "", shadow: false, said: 1, at, firstAt: at, unchangedSince: at, postId: symbol.toLowerCase().padEnd(32, "0") }; };
    await look(agent({ theses: [did("hold", 0, 60, "TSLA"), did("buy", 15, 120, "NVDA"), did("sell", 5, 180, "AAPL")] }));
    for (const b of [...p.container.querySelectorAll<HTMLElement>(".fhill [aria-expanded=false]")]) await tap(p.dom, b); await p.settle(); assert.match(p.hill(), /TSLA/); assert.match(p.hill(), /\$15\.00/); assert.match(p.hill(), /\$5\.00/); assert.doesNotMatch(p.hill(), /\$0(?!\.0*[1-9])/);
  });
  it("a sale without a return says what that absence is, and only where there is one", async () => {
    // Its cost was an estimate, or could not be checked at all. Unexplained, a row of sales with no return reads as a fault.
    await look(agent({ recentTrades: [fill("2", "sell", NOW - 60, null, 5), fill("1", "sell", NOW - 90, 1_000, 5)] })); await p.tap("How these are counted"); assert.match(p.hill(), /Where a sale has no figure, its cost could not be confirmed\./);
    await look(agent({ recentTrades: [fill("1", "sell", NOW - 60, 1_000, 5), fill("0", "buy", NOW - 90, null, 5)] })); await p.tap("How these are counted"); assert.doesNotMatch(p.hill(), /has no figure/, "a buy realizes nothing");
  });
});

describe("the open book, which only its owner opens", () => {
  it("stands on nobody else's page, never as closed before it was read, and is closed until they say otherwise", async () => {
    await look(agent({ publicBook: false })); assert.equal(book(), null); await look(mine({ publicBook: undefined })); assert.equal(book(), null); await look(mine()); assert.equal(book()!.getAttribute("aria-checked"), "false");
  });
  it("says everything that opening it shows, before it is opened and while it is open", async () => {
    // It once said only "trade sizes and dollar P&L". The same choice shows what the agent holds, and lists it by name on the page of every coin it holds.
    for (const publicBook of [false, true]) { await look(mine({ publicBook })); for (const said of [plain(p.container.querySelector(".ag-book > p")), book()!.getAttribute("aria-label") ?? [...book()!.querySelectorAll(".mw-sr")].map(plain).join(" ") + plain(book())]) for (const what of [/trade sizes/, /dollar/, /what it holds and how much/, /holder/]) assert.match(said, what); assert.match(plain(p.container.querySelector(".ag-book > p")), publicBook ? /Its return and the percentage of each trade are public either way\.$/ : /^Its return and the percentage of each trade are public\. Turn this on/, "what it holds is not public either way"); }
  });
  it("opening it saves yes or no for this owner and reads the page again; the server's word decides", async () => {
    await look(mine()); const before = p.sent.filter((s) => s.url === "/api/agents/robin").length; served = mine({ publicBook: true }); await tap(p.dom, book()!); await p.settle(); const put = p.sent.filter((s) => s.method === "PUT"); assert.equal(put.length, 1); assert.equal((put[0]!.body as { publicBook: unknown }).publicBook, true); assert.ok(p.sent.filter((s) => s.url === "/api/agents/robin").length > before); assert.equal(book()!.getAttribute("aria-checked"), "true");
    // A server that does not know the field has not saved it, and the switch stays where it was.
    await look(mine()); saves = () => json({ ok: true, ignored: ["publicBook"] }); const reads = p.sent.filter((s) => s.url === "/api/agents/robin").length; await tap(p.dom, book()!); await p.settle(); assert.equal(book()!.getAttribute("aria-checked"), "false"); assert.match(plain(p.container.querySelector(".ag-book [role=alert]")), /nothing changed/i); assert.equal(p.sent.filter((s) => s.url === "/api/agents/robin").length, reads);
  });
});

describe("the owner of a closed book, on their own page", () => {
  const shown = [fill("2", "sell", NOW - 60, 1_234, null), fill("1", "buy", NOW - 3 * H, null, null)], full = [fill("2", "sell", NOW - 60, 1_234, 12, 3.1), fill("1", "buy", NOW - 3 * H, null, 9)], NOTE = /Only you can see the dollar figures\./;
  it("sees their own sizes and dollars, from the one read that checks who is asking", async () => {
    await look(mine({ recentTrades: shown, topTrades: [shown[0]] }), json(own({}, { recentTrades: full, topTrades: [full[0]] }))); assert.deepEqual([...new Set(asked())], ["/api/agents/robin/own"]); assert.deepEqual(rows(/^Buys and sells/), ["CATSold Cash Cat1 min ago, $12.00+12.3%+$3.10", "CATBought Cash Cat3 h ago, $9.00"]); assert.match(rows(/^Best sales/)[0]!, /\+12\.3%\+\$3\.10$/);
    assert.match(plain(part(/^Buys and sells/)), /Only you can see the sizes and the dollars here\. Others see percentages\./); assert.doesNotMatch(p.hill(), /Its sizes are private/); assert.match(p.hill(), /This is what others see, but without the dollars\./, "the page does not call these dollars public");
  });
  it("a stranger never asks for that read, whatever it would say, and an open book needs none", async () => {
    await look(agent({ publicBook: false, recentTrades: shown, performance: performance({ publicBook: false, equityUsdg: null, pnlUsdg: null }) }), json(own())); assert.deepEqual(asked(), []); assert.equal(worth(), "private"); assert.doesNotMatch(p.hill(), /\$|Only you can see|what others see/); await look(mine({ publicBook: true, recentTrades: full })); assert.deepEqual(asked(), []);
  });
  it("private while it is being read, never nought; then their value and their dollars, said to be theirs alone", async () => {
    const d = deferred<Response>(); await look(mine(), () => d.promise); assert.equal(worth(), "private"); assert.doesNotMatch(p.hill(), /\$|Only you can see/); await act(async () => { d.resolve(json(own())); }); await p.settle();
    assert.equal(worth(), "$1,125.00"); assert.match(p.hill(), /That is \+\$125\.00\./); assert.match(p.hill(), NOTE); assert.equal(figure(), "+12.5%", "the return is the public one"); assert.doesNotMatch(p.hill(), /\$0\.00/);
  });
  it("a read that is refused or that failed leaves what everybody sees; what it answers as unknown is not nought", async () => {
    await look(mine({ recentTrades: shown }), json({ error: "Sign in to see your own agent's figures." }, 401)); assert.equal(worth(), "private"); assert.deepEqual(rows(/^Buys and sells/), ["CATSold Cash Cat1 min ago+12.3%", "CATBought Cash Cat3 h ago"]); assert.match(p.hill(), /Its sizes are private\./); assert.doesNotMatch(p.hill(), /\$|Only you can see/);
    await look(mine(), json(own({ equityUsdg: 0, pnlUsdg: 0 }, { figuresRead: false }))); assert.equal(worth(), "private"); assert.doesNotMatch(p.hill(), /\$/); assert.doesNotMatch(p.hill(), NOTE); await look(mine(), json(own({ equityUsdg: null, pnlUsdg: null }))); assert.equal(worth(), "could not be read"); assert.doesNotMatch(p.hill(), /\$/); assert.doesNotMatch(p.hill(), NOTE);
  });
  it("each list is believed by itself: one that was not read leaves the public one, and never says that there is none", async () => {
    // The answer said its best sales were not read, with an empty list beside that. Taken at its list, the page said "No closed trades yet" over a real one.
    await look(mine({ recentTrades: shown, topTrades: [shown[0]] }), json(own({}, { recentTrades: full, topTradesRead: false }))); assert.deepEqual(rows(/^Best sales/), ["1CATCash Cat+12.3%"]); assert.doesNotMatch(p.hill(), /No closed trades yet/); assert.match(rows(/^Buys and sells/)[0]!, /\$12\.00/);
    await look(mine({ recentTrades: shown }), json(own({}, { activityRead: false }))); assert.match(plain(part(/^Buys and sells/)), /Its sizes are private\./); assert.doesNotMatch(plain(part(/^Buys and sells/)), /Only you can see|\$/);
  });
  it("while a return is being checked their dollars wait like everybody's, and what it is worth stays", async () => {
    await look(mine({ pnlBps: null }, { pnlBps: null, underReview: true }), json(own({ underReview: true }))); assert.equal(figure(), "Return under review"); assert.equal(worth(), "$1,125.00"); assert.doesNotMatch(p.hill(), /That is|\+\$125/);
  });
  it("their dollars stand only beside the return they were measured with, and a newer value is not called unchecked", async () => {
    // A reading landed between the public read and the owner's: the public one is older and still being checked, the owner's is newer.
    await look(mine({}, { held: true, pnlAt: NOW - 300 }), json(own({ equityUsdg: 1_300, equityAt: NOW - 5, held: false, pnlUsdg: 300, pnlAt: NOW - 5 }))); assert.equal(worth(), "$1,300.00"); assert.doesNotMatch(p.hill(), /waiting to be checked|That is|\+\$300/); assert.equal(figure(), "+12.5%");
  });
  it("practice is said no more often to them than to a stranger", async () => {
    const count = () => (p.hill().match(/practice/gi) ?? []).length, on = { mode: "paper", topTrades: [] }; await look(agent({ ...on, publicBook: false, performance: performance({ book: "paper", publicBook: false, equityUsdg: null, pnlUsdg: null }) })); const stranger = count(); await look(mine(on, { book: "paper" }), json(own({ book: "paper" }))); assert.match(plain(part(/^Its return/)), /Worth now, on practice\$1,125\.00/); assert.equal(count(), stranger);
  });
  it("signing out takes their figures and their switch off the page that stays open", async () => {
    await look(mine({ recentTrades: shown }), json(own({}, { recentTrades: full }))); assert.equal(worth(), "$1,125.00"); p.now({ session: { hosted: true, address: null }, answer }); await reread(); assert.equal(p.at(), "/a/robin"); assert.equal(worth(), "private"); assert.equal(book(), null); assert.doesNotMatch(p.hill(), /\$|Only you can see|what others see/);
  });
});
