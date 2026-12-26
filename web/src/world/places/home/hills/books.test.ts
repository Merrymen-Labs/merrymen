/**
 * WHAT AN OWNER READS OF THEIR AGENT'S BOOKS: what it holds and what it traded, read off the whole app.
 *
 * Three lists went wrong before this one. The value of a holding left its row the moment there was a percentage to print, so
 * "+20.00%" stood where "$12.00" had been: how it is doing, and nothing about how much of their money it is. Thirty refusals
 * of one morning pushed every trade off the screen and were counted as trades. And a move of idle dollars into a vault read as
 * a swap of a coin without a name. The owner is still told every refusal and why; it is folded, never hidden.
 *
 * Which name a coin wears and which page it opens: whose-name.test.ts. Which sale can be made into a picture: sale-picture.test.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CASH } from "@merrymen/core";
import { DESK_TAPE_LIMIT } from "@/lib/desk-trades";
import { MIN, bought, open, type Server } from "../../../stand-in";
import { sayOf } from "../../../words";
import { REFUSED } from "../../../logic/refusals";
import { HOME } from "../words";
import { HILLS } from "./words";

type Page = Awaited<ReturnType<typeof open>>;
const say = sayOf(HILLS), home = sayOf(HOME), COIN = `0x${"c".repeat(40)}`;
const at = async (where: string, feed: Server["feed"], look: (p: Page) => void | Promise<void>) => { const p = await open(where, { feed }); try { await look(p); } finally { await p.done(); } };
const plain = (e: Element | null | undefined) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();

// ── what it holds ─────────────────────────────────────────────────────────────────────────────────
const held = (o: Record<string, unknown> = {}) => ({ symbol: "CASHCAT", token: COIN, display_symbol: "CASHCAT", qty: 1200, price_usd: 0.01, value_usdg: 12, cost_usdg: 10, price_stale: 0, cost_from_quote: false, price_source: "pool", stop_floor_bps: null, ...o });
const bag = (p: Page) => [...p.container.querySelectorAll(".hl-coin")].map(plain);

describe("a holding", () => {
  it("says what it is worth AND how it is doing: the money never leaves the row for the percentage", () => at("/home#holdings", { positions: [held()] }, (p) => {
    const [row, ...more] = bag(p); assert.deepEqual(more, []); assert.match(row!, /CASHCAT/); assert.equal(row!.match(/\$12\.00/g)?.length, 1, `the value stands there once: ${row}`); assert.match(row!, /\+\$2\.00 \(\+20%\)/); assert.match(row!, /cost \$10\.00/);
  }));
  it("without a known cost it still says what it is worth, and why there is no result", () => at("/home#holdings", { positions: [held({ cost_usdg: null })] }, (p) => {
    const [row] = bag(p); assert.match(row!, /\$12\.00/); assert.match(row!, /cost not known/); assert.doesNotMatch(row!, /%|[+−-]\$/);
  }));
});

// ── what it traded ────────────────────────────────────────────────────────────────────────────────
const row = (id: number, o: Record<string, unknown> = {}) => bought(id, 5, id * MIN, "landed", { symbol: "CASHCAT", buy_token: COIN, reason: "momentum", ...o });
const refused = (id: number, o: Record<string, unknown> = {}) => row(id, { status: "rejected", reject_rule: "ops-cap", tx_hash: null, reason: null, ...o });
const sold = (id: number, o: Record<string, unknown> = {}) => row(id, { buy_token: CASH.USDG, sell_token: COIN, fill_side: "sell", amount_usdg: 6.25, fill_cash_usdg: 6.25, reason: "take profit", ...o });
const moved = (id: number, kind: string, o: Record<string, unknown> = {}) => row(id, { kind, buy_token: null, sell_token: null, symbol: null, fill_side: null, reason: null, ...o });
const lines = (p: Page) => [...p.container.querySelectorAll(".hl-t")].map((e) => ({ is: plain(e.querySelector(".hl-t-n")), under: plain(e.querySelector(".hl-t-u")), usd: plain(e.querySelector(".hl-t-in .hl-t-r")), by: plain(e.querySelector(".hl-t-b")) || null }));

describe("the list of trades", () => {
  it("refusals of one reason are one line that says how often and why, and none of them is counted as a trade", () => at("/home#trades", { trades: [row(1), refused(2), refused(3), sold(4, { status: "submitted", tx_hash: null }), refused(5)] }, async (p) => {
    assert.match(p.hill(), /^1 trade this week\. ?3 orders did not go through\. 1 order still on the way\./);
    assert.deepEqual(lines(p).map((l) => l.is), [say("bought", { coin: "CASHCAT" }), `${say("triedBuy", { coin: "CASHCAT" })}, ${say("times", { n: 3 })}`, say("sent", { coin: "CASHCAT" })]);
    assert.ok(lines(p)[1]!.under.endsWith(REFUSED["ops-cap"]), lines(p)[1]!.under); assert.equal(lines(p)[0]!.usd, "$5", "their own sizes"); assert.match(lines(p)[0]!.under, /momentum$/, "and why the agent did it"); assert.ok(lines(p)[2]!.under.endsWith(say("onIts")));
    // Folded is not hidden: each of them is there, with its hour, once the line is opened.
    await p.tap(/Tried to buy CASHCAT, 3 times/); assert.equal(p.container.querySelectorAll(".hl-t-all:not([hidden]) > li").length, 3);
  }));
  it("a list that was cut says the least there was, and never that there was nothing: thirty refusals of this morning say nothing about Monday", async () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => refused(i + 1));
    await at("/home#trades", { trades: many(DESK_TAPE_LIMIT) }, (p) => { assert.ok(!p.hill().includes(say("weekNone")), p.hill()); assert.ok(p.hill().includes(say("lastNone")) && p.hill().includes(say("lastNoneWhy")) && p.hill().includes(say("endFull")), p.hill()); });
    await at("/home#trades", { trades: [...many(DESK_TAPE_LIMIT - 1), row(DESK_TAPE_LIMIT)] }, (p) => assert.match(p.hill(), /^At least 1 trade this week\. ?At least 29 orders did not go through\./));
    // One row short of the limit nothing was cut, and the count is exact. The limit is the read's own, not a copy of it.
    await at("/home#trades", { trades: many(DESK_TAPE_LIMIT - 1) }, (p) => { assert.ok(p.hill().startsWith(say("weekNone")), p.hill()); assert.ok(p.hill().includes("29 orders did not go through.") && !p.hill().includes("At least"), p.hill()); });
  });
  it("money put into a vault, taken back or sent away is no trade and no coin without a name, and its size is still there", () => at("/home#trades", { trades: [row(1), moved(2, "vault-deposit", { amount_usdg: 50 }), moved(3, "transfer", { amount_usdg: 20 }), moved(4, "vault-withdraw", { amount_usdg: 10 }), moved(5, "vault-deposit", { status: "rejected", reject_rule: "deposit-cap", tx_hash: null })] }, (p) => {
    assert.match(p.hill(), /^1 trade this week\./); assert.deepEqual(lines(p).map((l) => l.is), [say("bought", { coin: "CASHCAT" }), say("vaultIn"), say("transfer"), say("vaultOut"), say("vaultIn")]);
    assert.deepEqual(lines(p).slice(1, 4).map((l) => l.usd), ["$50", "$20", "$10"]); assert.ok(lines(p)[4]!.under.endsWith(say("qRefused")), "a refused one is still told"); assert.ok(!p.hill().includes(say("aCoin")), p.hill());
  }));
  it("a sale shows its result only where the cost behind it was checked, a loss like a gain", () => at("/home#trades", { trades: [sold(1, { realized_pnl_usdg: 1.25, realized_vouched: true }), sold(2, { realized_pnl_usdg: -0.5, realized_vouched: true }), sold(3, { realized_pnl_usdg: 9, realized_vouched: false }), sold(4, { realized_pnl_usdg: 4 })] }, (p) => {
    assert.deepEqual(lines(p).map((l) => l.by), ["+$1.25", "−$0.50", null, null]); assert.doesNotMatch(p.hill(), /\$(9|4)\.00/); assert.equal(lines(p).filter((l) => l.under.endsWith(say("noProof"))).length, 2);
  }));
  it("practice is never counted with real money", () => at("/home#trades", { trades: [row(1), row(2, { status: "paper", tx_hash: null }), sold(3, { status: "paper", tx_hash: null, realized_pnl_usdg: 3, realized_vouched: true })] }, (p) => {
    assert.match(p.hill(), /^1 trade this week\. ?And 2 in practice\./); assert.deepEqual(lines(p).map((l) => l.under.includes(say("inPractice"))), [false, true, true]); assert.equal(lines(p)[2]!.by, null, "and practice shows no result as if it were one");
  }));
  it("an empty one says so", async () => {
    await at("/home#trades", { trades: [], landed: 0 }, (p) => assert.ok(p.hill().startsWith(home("never")), p.hill())); await at("/home#trades", { trades: [], landed: 4 }, (p) => assert.ok(p.hill().startsWith(home("noTrades")), p.hill()));
    // Practice is not among what landed: an agent that practises may have done so ten days ago.
    const p = await open("/home#trades", { feed: { trades: [], landed: 0 }, status: { mode: "paper", liveBlocker: "live-not-enabled" } }); try { assert.ok(p.hill().startsWith(home("noTrades")), p.hill()); } finally { await p.done(); }
  });
});

describe("a link to the trades", () => {
  const books = { trades: [sold(1, { realized_pnl_usdg: 1.25, realized_vouched: true }), row(2)] };
  it("opens them from the talk's address too, old links included, keeps what stood behind the question mark, and asks for no picture", async () => {
    for (const where of ["/agent?source=portfolio#trades", "/chat#trades", "/home#trades"]) await at(where, books, (p) => {
      assert.equal(p.container.querySelectorAll(".hl-t").length, 2, `${where}: ${p.hill()}`); assert.equal(new URL(p.at(), "https://x.test").search, new URL(where, "https://x.test").search); assert.ok(!p.sent.some((s) => s.url.includes("/api/pnl")), "looking at the list asks for no picture");
    });
  });
  it("Back closes them and Forward opens them again", () => at("/home", books, async (p) => {
    const trades = () => p.container.querySelectorAll(".hl-t").length; assert.equal(trades(), 0);
    await p.go("/home#trades"); assert.equal(trades(), 2);
    const move = async (way: "back" | "forward") => { const heard = new Promise((r) => p.dom.window.addEventListener("popstate", () => setTimeout(r, 0), { once: true })); p.dom.window.history[way](); await heard; await p.settle(); };
    await move("back"); assert.equal(p.at(), "/home"); assert.equal(trades(), 0); await move("forward"); assert.equal(p.at(), "/home#trades"); assert.equal(trades(), 2);
  }));
});
