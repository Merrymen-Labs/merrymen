/**
 * WHAT AN OWNER READS ABOUT AN AGENT THAT IS NOT SIMPLY TRADING: stopped, fallen silent, out of its permission, held for a
 * money check, or practising. The whole app is drawn from what the service answers (stand-in.ts), and the page is read.
 *
 * Every one of these was an ordinary looking desk once. An owner who had stopped an agent for a new signature read "Create
 * your merryman". A worker that had died in the night still wore the word it stopped with. An account with nothing in it
 * showed "Available cash $964": practice money under the words for real money, and its owner waited a day and told everybody
 * that the product was broken. And an owner whose books were being counted read that the agent had never traded.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { REAL_LABEL, SIMULATED_LABEL } from "@merrymen/core";
import { BOX, GRANT, MIN, NOW, PEPE, booked, bought, json, open, sec, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { HILLS } from "./hills/words";
import { HOMETALK } from "./talk/words";
import { HOME } from "./words";

type Page = Awaited<ReturnType<typeof open>>;
const home = sayOf(HOME), talk = sayOf(HOMETALK), hills = sayOf(HILLS), DAY_S = 86_400;
const at = async (where: string, server: Server, look: (p: Page) => void | Promise<void>, how: { wide?: boolean } = {}) => { const p = await open(where, server, how); try { await look(p); } finally { await p.done(); } };
const says = (p: Page, ...parts: (string | RegExp)[]) => { for (const x of parts) assert.ok(typeof x === "string" ? p.text().includes(x) : x.test(p.text()), `${p.at()} says ${x}: ${p.text()}`); };
const never = (p: Page, ...parts: (string | RegExp)[]) => { for (const x of parts) assert.ok(typeof x === "string" ? !p.text().includes(x) : !x.test(p.text()), `${p.at()} does not say ${x}: ${p.text()}`); };
const leads = (p: Page) => [...p.container.querySelectorAll<HTMLAnchorElement>(".fhill a[href]")].map((a) => a.getAttribute("href")!);
/** Whatever asks for a signature, on whichever page it stands. */
const signs = (p: Page) => (["renew", "signChain"] as const).map((k) => p.find(home(k))).find(Boolean) ?? null;
const BOTH = ["/home", "/agent"] as const;
/** The one word beside its name. */
const word = (p: Page) => p.text(".t-head h1");

// ── stopped ───────────────────────────────────────────────────────────────────────────────────────
const counted = (figures: Record<string, unknown> | null) => json({ recentTrades: [], activityRead: true, topTrades: [], topTradesRead: true, figuresRead: figures !== null, figures });
const BOOK = { book: "paper", equityUsdg: 1000, equityAt: Date.UTC(2026, 10, 18, 18, 4) / 1000, held: false, pnlUsdg: 0, pnlAt: null, underReview: false, pnlEstimated: false };
const stopped = (book: () => Response, status: Record<string, unknown> = {}): Server => ({ status: { exists: false, ...status }, feed: { agent: { name: "hako merry", nameSource: "settings", slug: "hako-merry", strategy: null, basket: [] } }, answer: (url) => (/\/own$/.test(url) ? book() : null) });
const NEWCOMER = /They trade\. They talk|Make mine|Make yours|Create your/;

describe("somebody who stopped an agent is told that it is stopped, with one way back", () => {
  // The record goes with an ordinary stop and stays when it waits for a new signature. The owner sees the same either way.
  for (const [what, status] of [["taken away", {}], ["kept for a renewal", { stored: true }]] as const) it(`the record was ${what}`, async () => {
    const server = stopped(() => counted(BOOK), status);
    await at("/home", server, (p) => {
      says(p, home("stopped"), home("stoppedWhy"), "$1,000.00", /18 November 2026/); never(p, NEWCOMER);
      assert.equal(p.text().match(/practice|paper/gi)?.length, 1, `that it was practice is said once: ${p.text()}`);
      assert.deepEqual(leads(p).filter((h) => /#start|\/create/.test(h)), ["/home#start"], "one way to start again"); assert.ok(leads(p).includes("/withdraw"), "and the way to the money"); assert.equal(signs(p), null);
    });
    await at("/agent", server, (p) => { says(p, /I'm stopped/); never(p, NEWCOMER); assert.ok(leads(p).includes("/home#start")); });
    await at("/money", server, (p) => { says(p, "hako merry", /stopped/); never(p, NEWCOMER); });
  });
  it("on the page of a coin the way back is the same one", () => {
    const server = stopped(() => counted(BOOK)), no = { can: "no", say: "Stopped. I buy nothing and sell nothing.", fix: "sign", code: "stopped" };
    return at(`/t/${PEPE}`, { ...server, answer: (url, init) => (url.includes("/api/eligible") ? json({ coins: { [PEPE]: no } }) : server.answer?.(url, init) ?? null) }, (p) => { says(p, no.say); assert.deepEqual(leads(p).filter((h) => /#start|#resign/.test(h)), ["/home#start"]); });
  });
  it("a last count that still waited to be checked says so beside it, and one that was checked does not", async () => {
    for (const where of ["/home", "/money"]) for (const book of ["live", "paper"] as const) {
      await at(where, stopped(() => counted({ ...BOOK, book, held: true })), (p) => says(p, "$1,000.00", /last recorded, 18 November 2026[^a-z]*, waiting to be checked/));
      await at(where, stopped(() => counted({ ...BOOK, book })), (p) => { says(p, /last recorded, 18 November 2026/); never(p, /waiting to be checked/); });
    }
  });
  it("the number is nobody's guess: none while it is unread, a dash for one that was never written down", async () => {
    await at("/home", stopped(() => json({ error: "Agent not found" }, 404), { stored: true }), (p) => { says(p, home("stopped")); never(p, /\$\d/); });
    await at("/home", stopped(() => counted(null)), (p) => { says(p, home("stopped")); never(p, /\$\d/); });
    await at("/home", stopped(() => counted({ ...BOOK, equityUsdg: null, equityAt: null })), (p) => { says(p, home("stopped"), "–", home("neverRecorded")); never(p, /\$\d/); });
  });
});

describe("a newcomer, and somebody nobody has read yet, are not told that they stopped", () => {
  const STOPPED = /\bstopped\b/i, ALL = [...BOTH, "/money"] as const;
  it("a newcomer reads a newcomer's page", async () => { for (const where of ALL) await at(where, { status: { exists: false }, feed: { agent: null } }, (p) => never(p, STOPPED)); });
  it("before the first answer neither is claimed", async () => { for (const where of ALL) await at(where, { status: { exists: false, stored: true }, feed: null }, (p) => never(p, STOPPED, NEWCOMER, /\$0/)); });
  it("an agent whose numbers don't come is not stopped, and its money is not gone", async () => { for (const where of ALL) await at(where, { feed: null }, (p) => never(p, STOPPED, NEWCOMER, /\$0\.00/)); });
});

// ── fallen silent ─────────────────────────────────────────────────────────────────────────────────
const quiet = (more: Record<string, unknown> = {}, feed?: Record<string, unknown>): Server => ({ status: { workerStale: true, workerAliveAt: sec(NOW) - 6 * 3600, ...more }, feed });
const EMPTY = { balances: { ethWei: "0", cashUsdg: "0", vaultUsdg: "0" } };

describe("a worker that stopped reporting is not trading, whatever it said last", () => {
  it("since when, whose it is to mend, and nothing to press: no signature and no deposit starts it", async () => {
    for (const where of BOTH) await at(where, quiet(), (p) => { says(p, /I've been quiet since /, home("silentWhy")); assert.equal(signs(p), null); assert.deepEqual(leads(p).filter((h) => /deposit|grant#|#start/.test(h)), []); });
    // A blip and an outage are not the same news.
    await at("/home", quiet({ workerAliveAt: sec(NOW) - 3 * DAY_S }), (p) => says(p, /I've been quiet since .*10 January/));
  });
  it("the word beside its name, its own line and the first question agree with that", async () => {
    // It used to put "not running" into the pill and "Here's my latest recorded trade." right under it.
    await at("/agent", quiet(), (p) => { assert.match(word(p), new RegExp(`${talk("stAsleep")}$`)); says(p, /I'm not trading right now/, "Why can't you trade?"); });
    await at("/agent", {}, (p) => { assert.match(word(p), new RegExp(`${talk("stTrading")}$`)); never(p, /quiet since|not trading right now/, "Why can't you trade?"); });
    await at("/home", {}, (p) => never(p, /quiet since|gone quiet/));
  });
  it("what the account lacks is still asked for: silence says nothing about ETH", async () => {
    for (const where of BOTH) await at(where, quiet({ mode: "paper", liveBlocker: "no-gas", ...EMPTY }), async (p) => {
      if (!p.find(home("addEther"))) await p.tap(talk("more", { n: 1 }));
      says(p, /quiet since/, home("noFeeBare")); assert.ok(p.text().indexOf(home("silentWhy")) < p.text().indexOf(home("noFeeBare")), "the two are said one after the other"); assert.ok(leads(p).includes("/deposit#ether"));
    });
    // Sent since, or paid by Merrymen: then the old report is only old.
    for (const more of [{ balances: { ...EMPTY.balances, ethWei: "900000000000000" } }, { gasSponsored: true }]) await at("/home", quiet({ mode: "paper", liveBlocker: "no-gas", ...EMPTY, ...more }), (p) => never(p, home("noFeeBare")));
  });
  it("whoever has just signed is not asked to sign again", async () => {
    // Each signature costs a fee, and a worker that is gone picks up none of them.
    for (const liveBlocker of ["wrong-chain", "dead-policy"]) for (const where of BOTH) await at(where, quiet({ mode: "paper", liveBlocker, grant: { ...GRANT, grantedAt: sec(NOW) - 60 } }), (p) => { says(p, /quiet since/); assert.equal(signs(p), null, p.text()); });
  });
  it("but what it reported about the permission in force is still the owner's to mend", async () => {
    for (const where of BOTH) await at(where, quiet({ mode: "paper", liveBlocker: "dead-policy" }), (p) => { says(p, home("old")); assert.ok(signs(p)); });
  });
});

// ── the permission ────────────────────────────────────────────────────────────────────────────────
const until = (days: number, more: Record<string, unknown> = {}) => ({ grant: { ...GRANT, expiresAt: sec(NOW) + days * DAY_S }, ...more });

describe("a permission that has ended, and one that ends soon", () => {
  it("on its last day it ends today, wherever that is said, and the day before it ends tomorrow", async () => {
    const hours = (n: number) => ({ status: { grant: { ...GRANT, expiresAt: sec(NOW) + n * 3600 } } }), midnight = (24 * 60 - new Date(NOW).getHours() * 60 - new Date(NOW).getMinutes()) / 60;
    for (const where of BOTH) { await at(where, hours(midnight / 2), (p) => { says(p, /My permission ends today/); never(p, /ends tomorrow|ends in/); assert.ok(signs(p)); }); await at(where, hours(midnight + 1), (p) => { says(p, /My permission ends tomorrow/); never(p, /ends today|ends in/); }); }
  });
  it("the renewal stands in the place of what the worker reported last, awake or silent", async () => {
    for (const where of BOTH) for (const status of [until(-1, { mode: "paper", liveBlocker: "no-gas", ...EMPTY }), until(-1, { mode: "paper", liveBlocker: "no-gas", ...EMPTY, workerStale: true, workerAliveAt: sec(NOW) - 6 * 3600 })]) await at(where, { status }, (p) => {
      says(p, /My permission ended/); never(p, home("noFeeBare"), /quiet since/); assert.ok(signs(p));
    });
  });
  it("one that ends soon is a note with its days, and the agent is still what it is", async () => {
    await at("/home", { status: until(2) }, (p) => { says(p, "$21.40", /My permission ends in 2 days/); assert.ok(signs(p)); });
    await at("/agent", { status: until(2) }, (p) => { assert.match(word(p), new RegExp(`${talk("stTrading")}$`)); says(p, /My permission ends in 2 days/); assert.ok(signs(p)); });
  });
  it("one that has time is not mentioned", async () => { for (const where of BOTH) await at(where, { status: until(10) }, (p) => { never(p, /My permission ends/); assert.equal(signs(p), null); }); });
});

// ── a money check ─────────────────────────────────────────────────────────────────────────────────
const CHECK = { recovery: { state: "history-only", tradingPaused: true, history: "available", memory: "unknown", checkedAt: sec(NOW) - 60, lastVerifiedHeartbeatAt: null } };
const checked = (more: Record<string, unknown> = {}, feed?: Record<string, unknown>): Server => ({ status: { ...CHECK, ...more }, feed });
const LOST = { equity: [], trades: [], measured: null, netContributionsUsdg: null, contributionsKnown: null, landed: 0 };
const PRACTICE = { mode: "paper", ...EMPTY }, PRACTISED = { equity: [{ equity_usdg: 1964, cash_usdg: 964, vault_usdg: 0, at: booked(NOW - MIN) }] };

describe("while the books are checked", () => {
  it("the check outranks everything else, and there is nothing to sign, to renew or to send", async () => {
    const also: Record<string, unknown>[] = [{}, { liveBlocker: "no-gas", mode: "paper", ...EMPTY }, { liveBlocker: "dead-policy", mode: "idle" }, { workerStale: true, workerAliveAt: sec(NOW) - 6 * 3600 }, until(-1), until(2)];
    for (const where of BOTH) for (const more of also) await at(where, checked(more), (p) => {
      says(p, home("check"), home("checkWhy")); assert.equal(signs(p), null, p.text()); never(p, /My permission e|quiet since|ETH/, home("silentWhy")); assert.deepEqual(leads(p).filter((h) => h.startsWith("/deposit")), []);
    });
  });
  it("its last count is called that: no gain, no day, no figure of today", async () => {
    await at("/home", checked(), (p) => { says(p, "$21.40", /last recorded, /); never(p, /more than you put in|less than you put in/); assert.ok(leads(p).includes("/money"), "where the money is"); });
    await at("/money", checked(), (p) => {
      says(p, "Your money is in your account, and in any vaults it owns.", "Cash on chain: $11.40."); never(p, /today|paper mode/i, /renew|re-sign|lost|restored|resumes/i);
      assert.ok(leads(p).includes("/withdraw")); assert.ok(leads(p).includes(`https://robinhoodchain.blockscout.com/address/${BOX}`), "the account itself, on its own chain");
    });
    // A cash read that failed is said to have failed, and a practice book is not on the chain at all.
    await at("/money", checked({ balances: { ethWei: null, cashUsdg: null, vaultUsdg: null } }), (p) => { says(p, /Cash on chain: couldn't be read/); never(p, /Cash on chain: \$/); });
    await at("/money", checked(PRACTICE, PRACTISED), (p) => says(p, "Cash on chain: $0.00.", /simulated, not real money, and is not held on chain/));
    await at("/home#holdings", checked(), (p) => says(p, hills("lastCash"), /Last recorded: \$/));
  });
  it("practice is called practice in every one of those places, and real money never is", async () => {
    // The word was missing here only: "$1,964.00, last recorded" read like a deposit.
    for (const where of ["/home", "/money", "/home#holdings"]) {
      await at(where, checked(PRACTICE, PRACTISED), (p) => says(p, /practice/i, /last recorded/i));
      await at(where, checked(), (p) => never(p, /practice|paper|simulated/i));
    }
  });
  it("books that were lost are not an agent that never traded, and what is saved may not be all", async () => {
    await at("/home#trades", checked({}, LOST), (p) => { says(p, hills("noneSaved"), hills("noneSavedWhy")); never(p, home("never"), home("noTrades"), hills("weekNone")); });
    await at("/home#trades", checked(), (p) => { says(p, /At least 1 trade/, hills("someSaved")); never(p, home("never")); });
    await at("/home#trades", {}, (p) => never(p, hills("noneSaved"), hills("someSaved"), /At least/));
    await at("/home", checked({}, LOST), (p) => { says(p, home("check"), "–"); never(p, /\$0/, home("never"), home("unread")); });
  });
  it("nor is what could not be read an empty bag", async () => {
    await at("/home#holdings", checked({}, LOST), (p) => { says(p, hills("heldUnread"), hills("notRead")); never(p, hills("wasNone"), hills("holdsNone"), /\$0/); });
  });
  it("in the talk it is paused, and says why it is not trading", () => at("/agent", checked(), (p) => { assert.match(word(p), new RegExp(`${talk("stPaused")}$`)); says(p, /I'm not trading right now/, "Why can't you trade?"); }));
});

// ── how old a number is ───────────────────────────────────────────────────────────────────────────
describe("a number that nobody counts any more stands there with its time", () => {
  const pepe = { token: PEPE, symbol: "PEPE", display_symbol: "PEPE", qty: 1, price_usd: 1, value_usdg: 5.6, cost_usdg: 5, price_stale: 0, cost_from_quote: false, price_source: "pool", stop_floor_bps: null };
  const old = { positions: [pepe], measured: { equityUsdg: 21.4, at: booked(NOW - 30 * 60 * MIN), netContributionsUsdg: 20 } }, WAS = /That was yesterday/, coin = `/t/${PEPE}`, along = () => document.querySelector('[role="slider"]')?.getAttribute("aria-valuetext") ?? "nobody walks";
  it("silent for a day, or out of its permission: on Home, with the money, in what it holds and on the page of a coin", async () => {
    for (const status of [{ workerStale: true, workerAliveAt: sec(NOW) - 30 * 3600 }, until(-1)]) {
      for (const where of ["/home", "/money"]) await at(where, { status, feed: old }, (p) => { says(p, "$21.40", /last recorded, yesterday/); never(p, /more than you put in/); });
      await at("/home#holdings", { status, feed: old }, (p) => { says(p, /Last recorded: /, WAS); never(p, /I hold /, hills("dayNote")); assert.match(along(), /^\$21\.40, yesterday/, "and so does the number at the end of its way"); });
      await at(coin, { status, feed: old }, (p) => says(p, /of it\./, WAS));
    }
  });
  it("while it is counted every few seconds no time is needed", async () => {
    await at("/home", { feed: { positions: [pepe] } }, (p) => { says(p, "$21.40", /more than you put in/); never(p, /last recorded/); });
    await at("/home#holdings", { feed: { positions: [pepe] } }, (p) => { says(p, /I hold /); never(p, /That was /); assert.equal(along(), "$21.40, now"); }); await at(coin, { feed: { positions: [pepe] } }, (p) => { says(p, /of it\./); never(p, /That was /); });
  });
  it("coins that were not read are not \"no coins\", though the dollars beside them were", () => at("/home#holdings", { feed: { positions: null } }, (p) => { says(p, hills("heldUnread"), "$11.40"); never(p, hills("noCoins"), hills("holdsNone")); }));
  it("what is only practised was never there to be taken out", async () => {
    const settings = (url: string) => (/\/api\/settings$/.test(url) ? json({ values: { basketSymbols: ["NVDA"], customTokens: [], officialCoinsEnabled: false }, defaults: {} }) : null), ways = (p: Page) => p.container.querySelectorAll(".hl-coin a[href='/withdraw'], .mk-mine a[href='/withdraw']").length;
    for (const where of ["/home#holdings", coin]) {
      await at(where, { status: PRACTICE, feed: { ...PRACTISED, positions: [pepe] }, answer: settings }, (p) => { says(p, hills("noUnlisted")); assert.equal(ways(p), 0, p.text()); });
      await at(where, { feed: { positions: [pepe] }, answer: settings }, (p) => { says(p, hills("noUnlisted")); assert.equal(ways(p), 1, p.text()); });
    }
  });
});

// ── practice ──────────────────────────────────────────────────────────────────────────────────────
describe("practice money never stands under the words for real money", () => {
  // Whoever has read a large number as a deposit does not go on to the small print under it: the words beside it have to change.
  const practising: Server = { status: PRACTICE, feed: { ...PRACTISED, trades: [bought(7, 5, 4 * MIN, "paper")] } };
  it("on Home the chain's own dollars are the number, and the practice is a line that says what it is", () => at("/home", practising, (p) => {
    says(p, `$0.00${home("realHere")}`, `${SIMULATED_LABEL}: $1,964.00`); never(p, REAL_LABEL, `$1,964.00${home("realHere")}`);
  }));
  it("with real dollars beside it, each keeps its own word", () => at("/home", { ...practising, status: { ...PRACTICE, balances: { ...EMPTY.balances, cashUsdg: "95000000" } } }, (p) => says(p, `$95.00${home("realHere")}`, `${SIMULATED_LABEL}: $1,964.00`)));
  it("in what it holds too", () => at("/home#holdings", practising, (p) => { says(p, SIMULATED_LABEL, hills("realHere"), /In practice I hold \$964/); never(p, REAL_LABEL); }));
  it("and an agent that trades real money is never called practising", async () => { for (const where of ["/home", "/agent", "/home#holdings", "/home#trades"]) await at(where, {}, (p) => never(p, SIMULATED_LABEL, /practi[cs]/i)); });
});
