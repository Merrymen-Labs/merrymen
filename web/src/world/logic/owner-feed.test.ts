/**
 * THE OWNER'S FEED, READ RAW: one test per promise the new screens make with it.
 * The answer below has the shape /api/feed sends (web/src/app/api/feed/route.ts);
 * names, addresses and figures are invented.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CASH, MERRYMEN_TOKEN, STOCK_TOKENS } from "@merrymen/core";
import { ownerRejectRuleLabel } from "@merrymen/thesis";
import { mineOf } from "@/terminal/live";
import { moreOrLess, readOwnerFeed, spentToday, type OwnerFeed } from "./owner-feed";

const NOW = Date.UTC(2026, 11, 25, 1, 0, 0);
const HOUR = 3600;
const ago = (sec: number) => new Date(NOW - sec * 1000).toISOString().slice(0, 19).replace("T", " ");
const PEPE = "0xAbCd000000000000000000000000000000000001";
const USDG = CASH.USDG as string;
const TSLA = STOCK_TOKENS.find((t) => t.symbol === "TSLA")!;

const row = (over: object = {}) => ({
  id: 41, kind: "curve-trade", sell_token: USDG, buy_token: PEPE, amount_usdg: 5, tx_hash: `0x${"ab".repeat(32)}`,
  status: "landed", reject_rule: null, sim_quote_out: null, sim_min_out: null, sim_fee_tier: null, sim_gas: null,
  created_at: ago(HOUR), fill_side: "buy", symbol: "PEPE", display_name: "Pepe Classic", action: "buy",
  reason: "Buyers kept coming.", realized_pnl_usdg: null, fill_cash_usdg: null, realized_vouched: false, ...over,
});
const sale = (over: object = {}) => row({ sell_token: PEPE, buy_token: USDG, fill_side: "sell", action: "sell", ...over });
const body = (over: object = {}) => ({
  source: "sqlite", tenant: "0x9999000000000000000000000000000000000009", events: [], equity: [{ cash_usdg: 90, vault_usdg: 0, equity_usdg: 160, at: ago(60) }],
  positions: [], trades: [row()], financials: { hwm_usdg: 110, accrued_fee_usdg: 0 },
  agent: { name: "Wren", nameSource: "settings", slug: "wrenwrenwren0000", strategy: "trencher" }, netContributionsUsdg: 150,
  measured: { equityUsdg: 103.1, at: ago(900), netContributionsUsdg: 100 }, contributionsWithheld: null, gasUsdg: 0.2, gasUnpricedTrades: 0,
  landed: 3, contributionsKnown: true, ...over,
});
const read = (over: object = {}): OwnerFeed => readOwnerFeed(body(over))!;
const one = (over: object = {}) => read({ trades: [row(over)] }).trades[0]!;

describe("an answer nobody gave is not an empty book", () => {
  it("nothing read, and a server that opened no ledger, are both null", () => {
    for (const none of [null, undefined, "", [], { ...body(), source: "none", landed: 0, trades: [] }]) assert.equal(readOwnerFeed(none), null);
  });

  it("a figure that is missing or unreadable stays null, and is never a zero", () => {
    const bare = readOwnerFeed({ source: "sqlite" })!;
    assert.deepEqual(bare, {
      tenant: null, measured: null, countedMs: null, netContributionsUsdg: null, contributionsKnown: null, contributionsWithheld: null,
      landed: null, trades: [], full: false, warnings: [],
    });
    assert.equal(read({ measured: { equityUsdg: 90, at: ago(5), netContributionsUsdg: null } }).measured!.netContributionsUsdg, null);
    assert.deepEqual([read().countedMs, read().measured!.atMs], [NOW - 60_000, NOW - 900_000], "the worth on the page may be counted later than what a return is measured at");
    const odd = one({ amount_usdg: "", realized_pnl_usdg: "", fill_cash_usdg: null, created_at: "yesterday", tx_hash: null, reason: "  ", symbol: PEPE });
    assert.deepEqual([odd.sizeUsdg, odd.realizedUsdg, odd.cashUsdg, odd.atMs, odd.hash, odd.reason, odd.symbol], [null, null, null, null, null, null, null]);
    assert.equal(one({ amount_usdg: 0 }).sizeUsdg, null, "nobody trades nothing: a 0 is a size nobody wrote down");
    assert.equal(one({ amount_usdg: "5.25" }).sizeUsdg, 5.25, "a driver may hand a figure back as text");
  });

  it("a count of 0 beside an order that landed was never counted", () => {
    assert.equal(read({ landed: 0 }).landed, null);
    assert.equal(read({ landed: 0, trades: [row({ status: "rejected" })] }).landed, 0);
    assert.equal(read({ landed: 0, trades: [row({ status: "paper" })] }).landed, 0, "practice is not in that count");
  });
});

describe("every order keeps the ledger's own word", () => {
  it("tells the six endings apart, and says unknown to a seventh", () => {
    const words = ["landed", "paper", "submitted", "reverted", "dropped", "rejected", "half-settled", "toString"];
    const trades = read({ trades: words.map((status, i) => row({ id: i + 1, status })) }).trades;
    assert.deepEqual(trades.map((t) => t.outcome), ["landed", "paper", "pending", "reverted", "dropped", "refused", "unknown", "unknown"]);
    assert.deepEqual(trades.map((t) => t.status), words);
  });

  it("names the row and how it ended, so what was on its way plays again when it lands, and only once", () => {
    assert.equal(one({ status: "submitted" }).key, "41:pending");
    assert.equal(one().key, "41:landed");
    assert.equal(one({ id: undefined }).key, null);
    assert.equal(one({ id: 0 }).id, null);
  });

  it("keeps the rule as written, and says it only in the owner's words", () => {
    const cap = one({ status: "rejected", reject_rule: "per-trade-cap" });
    assert.deepEqual([cap.rule, cap.label, cap.remedy], ["per-trade-cap", "past the per-trade cap", null]);
    const gas = one({ status: "rejected", reject_rule: "no-gas" });
    assert.match(gas.remedy!, /Send a little ETH/);
    // A rule the public never hears is still said to the owner.
    assert.equal(one({ status: "rejected", reject_rule: "perp-unpriced" }).label, ownerRejectRuleLabel("perp-unpriced"));
    assert.ok(one({ status: "rejected", reject_rule: "perp-unpriced" }).label);
    // And one our list does not have is a reason we do not know, never its own name read aloud.
    const odd = one({ status: "rejected", reject_rule: "something new" });
    assert.deepEqual([odd.rule, odd.label, odd.remedy], ["something new", null, null]);
  });

  it("knows the coin by its address, in small letters, from the end that was traded", () => {
    assert.equal(one().token, PEPE.toLowerCase());
    assert.equal(read({ trades: [sale()] }).trades[0]!.token, PEPE.toLowerCase());
    assert.equal(one({ fill_side: null, action: null }).token, null);
  });

  it("does not take the shorthand of an address for a name: what the books call the coin stands there, or nothing", () => {
    const t = one({ symbol: "T3139F043B88", display_name: "Cash Cat" });
    assert.deepEqual([t.symbol, t.name, t.token], [null, "Cash Cat", PEPE.toLowerCase()]);
    assert.deepEqual([one({ symbol: "T3139F043B88", display_name: null }).symbol, one({ symbol: "TREE" }).symbol], [null, "TREE"]);
  });

  it("takes the side and the ticker exactly as the old reader does", () => {
    const feed = body({
      trades: [
        row(), sale(), row({ fill_side: null }), row({ fill_side: null, action: null }), row({ fill_side: "swap", action: "hold", symbol: "0xabc" }),
        row({ kind: "swap", buy_token: TSLA.address, fill_side: null, action: null, symbol: null }), sale({ kind: "swap", sell_token: TSLA.address.toLowerCase(), symbol: "OTHER" }),
        row({ kind: "transfer", buy_token: null, fill_side: null, action: null, symbol: null }), row({ created_at: "never" }),
        // What was filled wins over what was asked for.
        sale({ action: "buy" }),
      ],
    });
    const old = mineOf(feed as never, [])!.moves;
    const now = readOwnerFeed(feed)!.trades;
    assert.deepEqual(now.map((t) => [t.side, t.symbol, (t.atMs ?? 0) / 1000, t.name, t.hash, t.id, t.kind]), old.map((m) => [m.action, m.symbol, m.at, m.displayName, m.txHash, m.tradeId, m.head]));
  });

  it("does not call a transfer, a vault move or energy a trade", () => {
    const op = (over: object) => one(over).op;
    assert.deepEqual(["swap", "curve-trade", "equity-order"].map((kind) => op({ kind })), ["trade", "trade", "trade"]);
    assert.deepEqual(["transfer", "vault-deposit", "vault-withdraw", "energy-buy", "key-install"].map((kind) => op({ kind })), ["transfer", "vault-in", "vault-out", "energy", "other"]);
    assert.equal(op({ kind: "swap", buy_token: MERRYMEN_TOKEN.address }), "energy", "by its two ends too");
  });

  it("vouches for a sale's result only when the server did", () => {
    assert.equal(read({ trades: [sale({ realized_pnl_usdg: 1.2, realized_vouched: true })] }).trades[0]!.realizedVouched, true);
    for (const v of [undefined, null, 1, "true", false]) assert.equal(read({ trades: [sale({ realized_vouched: v })] }).trades[0]!.realizedVouched, false);
  });
});

describe("the worker's warnings", () => {
  it("keeps every warning with its time, newest first, and leaves the small talk", () => {
    const warnings = read({
      events: [
        { level: "ok", message: "a floor was stamped", created_at: ago(10) }, { level: "warn", message: "A price feed is stale.", created_at: ago(20) },
        { level: "err", message: "The buy failed.", created_at: ago(30) }, { level: "warn", message: "", created_at: ago(40) }, { level: "error", message: "Old word.", created_at: "?" },
      ],
    }).warnings;
    assert.deepEqual(warnings, [
      { level: "warn", text: "A price feed is stale.", atMs: NOW - 20_000 }, { level: "err", text: "The buy failed.", atMs: NOW - 30_000 }, { level: "err", text: "Old word.", atMs: null },
    ]);
  });
});

describe("more, or less, than was put in", () => {
  const real = { simulated: false, moneyCheck: false };

  it("is the measured worth less the measured deposits, and never the live number", () => {
    const m = moreOrLess(read(), real);
    assert.equal(m.usdg!.toFixed(2), "3.10", "103.10 measured over 100 booked by then; the live 160 and the 150 booked since are not in it");
    assert.deepEqual([m.way, m.atMs, m.why], ["more", NOW - 900_000, null]);
    assert.equal(moreOrLess(read({ measured: { equityUsdg: 91.5, at: ago(9), netContributionsUsdg: 100 } }), real).way, "less");
    assert.equal(moreOrLess(read({ measured: { equityUsdg: 100.004, at: ago(9), netContributionsUsdg: 100 } }), real).way, "even");
  });

  it("says why it stays silent", () => {
    const why = (feed: OwnerFeed | null, state = real) => { const m = moreOrLess(feed, state); assert.equal(m.usdg, null); return m.why; };
    assert.equal(why(null), "unread");
    assert.equal(why(read(), { simulated: false, moneyCheck: true }), "money-check");
    assert.equal(why(read(), { simulated: true, moneyCheck: false }), "practice");
    assert.equal(why(read({ contributionsWithheld: "review" })), "deposits-withheld");
    assert.equal(why(read({ contributionsWithheld: "unread" })), "deposits-withheld");
    assert.equal(why(read({ contributionsKnown: false })), "deposits-unknown");
    assert.equal(why(read({ contributionsKnown: null })), "deposits-unknown");
    assert.equal(why(read({ measured: null })), "not-measured");
    assert.equal(why(read({ measured: undefined })), "not-measured", "an older server measures nothing: no figure, not the live one");
    assert.equal(why(read({ measured: { equityUsdg: 90, at: ago(5), netContributionsUsdg: null } })), "not-measured");
  });
});

describe("what went out today", () => {
  const spent = (trades: object[]) => spentToday(read({ trades }), NOW);

  it("adds up real buys that landed, in the last 24 hours", () => {
    assert.deepEqual(spent([row({ id: 1 }), row({ id: 2, amount_usdg: 7.5, created_at: ago(23.9 * HOUR) }), row({ id: 3, amount_usdg: 100, created_at: ago(24.1 * HOUR) })]), { usdg: 12.5, atLeast: false });
    assert.deepEqual(spent([]), { usdg: 0, atLeast: false });
  });

  it("counts no sale, no practice, and nothing that did not happen", () => {
    const nothing = [sale(), sale({ status: "submitted" }), row({ status: "paper" }), row({ status: "rejected" }), row({ status: "reverted" }), row({ status: "dropped" }), row({ status: "half-settled" }), row({ kind: "vault-withdraw", fill_side: null, action: null })];
    assert.deepEqual(spent(nothing.map((r, i) => ({ ...r, id: i + 1 }))), { usdg: 0, atLeast: false });
  });

  it("says at least when the list is full, or a buy has no size or no time", () => {
    const full = Array.from({ length: 30 }, (_, i) => row({ id: i + 1, amount_usdg: 1 }));
    assert.deepEqual(spent(full), { usdg: 30, atLeast: true });
    assert.deepEqual(spent(full.slice(1)), { usdg: 29, atLeast: false });
    assert.deepEqual(spent([row(), row({ id: 2, amount_usdg: null })]), { usdg: 5, atLeast: true });
    assert.deepEqual(spent([row(), row({ id: 2, created_at: "?" })]), { usdg: 5, atLeast: true });
    assert.deepEqual(spent([row({ amount_usdg: null, created_at: ago(30 * HOUR) })]), { usdg: 0, atLeast: false }, "one with no size, but not from today");
  });

  it("says at least when something else went out that the day's limit counts too", () => {
    assert.deepEqual(spent([row(), row({ id: 2, status: "submitted", created_at: ago(40 * HOUR) })]), { usdg: 5, atLeast: true }, "on its way, however long");
    for (const kind of ["transfer", "vault-deposit", "energy-buy"]) assert.deepEqual(spent([row(), row({ id: 2, kind, fill_side: null, action: null })]), { usdg: 5, atLeast: true });
    assert.deepEqual(spent([row(), row({ id: 2, kind: "transfer", fill_side: null, action: null, created_at: ago(30 * HOUR) })]), { usdg: 5, atLeast: false });
  });

  it("is not read, rather than nothing, when the feed is not", () => {
    assert.equal(spentToday(null, NOW), null);
  });
});
