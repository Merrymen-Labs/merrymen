/**
 * EVERY CALL, MEASURED FROM WHEN IT WAS MADE — OR NOT AT ALL.
 *
 * The figure under a trade was `<Delta value={tok?.change24hPct}>`: the TOKEN's
 * move over the last day, printed beside the agent's buy, so a reader took the
 * market's 24h for the agent's result. A buy made an hour ago at the day's high
 * showed green; a sell that realized a loss showed whatever the token did next.
 *
 * What replaces it is the call's own number:
 *
 *   a buy   — live price / fill price − 1, "since entry"
 *   a sell  — the return the sell realized, and its dollars ONLY when the
 *             author's book is public (the reader sends null otherwise)
 *   a view  — live price / the mark the author saw − 1, "since posted"
 *
 * and NOTHING when either input was not read. Never 0%: a zero is a claim that
 * something was measured, and an unread fill price is not a measurement.
 *
 * Every case goes through `beatsOf` from a row in the reader's shape, then the
 * function the row is made with. The row itself, as it is drawn, is read in
 * world/places/agents/newsrow.test.ts, and which coin it is about in
 * world/logic/news-rows.test.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { beatsOf, callFigure, callFigureText, tokenFor, type FeedRow, type TradeBeat, type ViewBeat } from "./beat";
import type { LiveAgent, LiveToken } from "./live";

const NOW = 1_790_000_000;

const row = (over: Partial<FeedRow> = {}): FeedRow =>
  ({
    name: "Shogun",
    slug: "shogun",
    handle: null,
    action: "buy",
    symbol: "TSLA",
    sizeUsdg: 5,
    reason: "Adding under its average.",
    paper: false,
    head: "buy TSLA 5.00 USDG",
    outcome: "landed",
    outcomeText: "filled",
    said: 1,
    at: NOW,
    firstAt: NOW,
    unchangedSince: NOW,
    postId: "b".repeat(32),
    ...over,
  }) as FeedRow;

const agents = [
  { slug: "shogun", name: "Shogun", handle: null, owner: null, pnlBps: null, curve: [], landed: 0, last: null, glance: { id: "custom", label: "Strategy" }, thesis: "" },
] as unknown as LiveAgent[];

const token = (over: Partial<LiveToken> = {}): LiveToken =>
  ({
    id: "0xtsla",
    symbol: "TSLA",
    name: "Tesla",
    logo: "",
    priceUsd: 220,
    change24hPct: 9.9,
    fdvUsd: null,
    holders: null,
    agents: null,
    buys: null,
    kind: "stock",
    marks: [],
    cast: [],
    ...over,
  }) as LiveToken;

const one = (r: FeedRow): TradeBeat | ViewBeat => {
  const [b] = beatsOf([r], agents);
  assert.ok(b && (b.kind === "trade" || b.kind === "view"));
  return b;
};

/** The price a call is measured against: of the one coin its row can mean, and none where that is a guess. */
const priceOf = (tokens: LiveToken[], symbol: string | null): number | null => tokenFor(tokens, symbol)?.priceUsd ?? null;

describe("a buy is measured from its fill", () => {
  it("live 220 over a 200 fill is +10% since entry", () => {
    const f = callFigure(one(row({ entryPriceUsd: 200 })), 220);
    assert.ok(f);
    assert.equal(f.basis, "since entry");
    assert.ok(Math.abs(f.pct - 10) < 1e-9);
    assert.equal(f.usd, null, "a buy realized nothing");
  });

  it("NO FILL PRICE READ, NO FIGURE — never 0%", () => {
    assert.equal(callFigure(one(row()), 220), null, "a server from before the field");
    assert.equal(callFigure(one(row({ entryPriceUsd: null })), 220), null);
    assert.equal(callFigure(one(row({ entryPriceUsd: 0 })), 220), null, "a zero price is not a price");
    assert.equal(callFigure(one(row({ entryPriceUsd: Number.NaN })), 220), null);
  });

  it("NO LIVE PRICE READ, NO FIGURE", () => {
    assert.equal(callFigure(one(row({ entryPriceUsd: 200 })), null), null);
    assert.equal(callFigure(one(row({ entryPriceUsd: 200 })), 0), null);
  });

  it("a buy that did not land has no entry to measure from", () => {
    for (const outcome of ["refused", "reverted", "dropped", "pending"] as const) {
      assert.equal(callFigure(one(row({ entryPriceUsd: 200, outcome })), 220), null, outcome);
    }
    assert.equal(callFigure(one(row({ entryPriceUsd: 200, shadow: true, outcome: "shadow" })), 220), null);
  });

  it("a paper fill is still a call, and is measured", () => {
    assert.ok(callFigure(one(row({ entryPriceUsd: 200, paper: true })), 220));
  });
});

describe("a sell says what it realized", () => {
  const sell = (over: Partial<FeedRow> = {}) =>
    row({ action: "sell", head: "sell TSLA 5.00 USDG", entryPriceUsd: null, ...over });

  it("the realized percent, with no dollars on a private book", () => {
    const f = callFigure(one(sell({ realizedPct: -3.25, realizedUsd: null })), 220);
    assert.deepEqual(f, { basis: "realized", pct: -3.25, usd: null });
  });

  it("dollars ONLY when the reader sent them — i.e. the book is public", () => {
    const f = callFigure(one(sell({ realizedPct: 12.5, realizedUsd: 0.62 })), null);
    assert.deepEqual(f, { basis: "realized", pct: 12.5, usd: 0.62 }, "and it needs no live price");
  });

  it("dollars without a percent are not shown alone", () => {
    assert.equal(callFigure(one(sell({ realizedPct: null, realizedUsd: 0.62 })), 220), null);
  });

  it("an unread realized return renders nothing, even with a live price", () => {
    assert.equal(callFigure(one(sell()), 220), null);
    assert.equal(callFigure(one(sell({ realizedPct: undefined })), 220), null);
  });

  it("a refused sell realized nothing", () => {
    assert.equal(callFigure(one(sell({ realizedPct: 5, outcome: "refused" })), 220), null);
  });
});

describe("a view is measured from the mark its author saw", () => {
  const view = (over: Partial<FeedRow> = {}) =>
    row({ action: "hold", head: "hold TSLA", outcome: "view", sizeUsdg: null, ...over });

  it("live 190 against a 200 mark is −5% since posted", () => {
    const f = callFigure(one(view({ markUsd: 200 })), 190);
    assert.ok(f);
    assert.equal(f.basis, "since posted");
    assert.ok(Math.abs(f.pct + 5) < 1e-9);
  });

  it("no mark, no figure", () => {
    assert.equal(callFigure(one(view()), 190), null);
    assert.equal(callFigure(one(view({ markUsd: null })), 190), null);
  });

  it("a would-buy is a call too, measured since it was posted", () => {
    const f = callFigure(one(row({ shadow: true, outcome: "shadow", head: "would buy TSLA 5.00 USDG", markUsd: 200 })), 210);
    assert.ok(f);
    assert.equal(f.basis, "since posted", "never 'since entry': nothing was entered");
  });
});

describe("the live price is read only when it is unambiguous", () => {
  it("one token with the symbol: its price", () => {
    assert.equal(priceOf([token()], "TSLA"), 220);
    assert.equal(priceOf([token()], "tsla"), 220);
  });

  it("TWO TOKENS SHARE A TICKER: no price, because one of them is a guess", () => {
    assert.equal(priceOf([token({ id: "0xa" }), token({ id: "0xb", priceUsd: 1 })], "TSLA"), null);
  });
});

describe("a coin is found by its ADDRESS, never by a ticker its deployer chose (FE2)", () => {
  // Trench and class rows carry `T` + the last eleven hex of the contract,
  // because a coin's own symbol() is text anybody can set (class-evidence.ts).
  // A memecoin LiveToken takes its symbol from exactly that text — the pool
  // name or symbol() — so matching a row to a price by ticker let the
  // deployer choose the row's figure.
  const TID = "TE21291018B4";
  const own = token({ id: "0x00000000000000000000000000000e21291018b4", symbol: "CASHCAT", name: "CASHCAT", priceUsd: 0.00012, kind: "memecoin" });
  const spoof = token({ id: "0xdeadbeef00000000000000000000000000000001", symbol: TID, name: TID, priceUsd: 0.5, kind: "memecoin" });

  it("A T-ID ROW FINDS ITS OWN COIN by the address its id was minted from", () => {
    assert.equal(priceOf([own], TID), 0.00012);
    const f = callFigure(one(row({ symbol: TID, displayName: "CASHCAT", entryPriceUsd: 0.0001 })), priceOf([own], TID));
    assert.ok(f && Math.abs(f.pct - 20) < 1e-6, "+20% since entry, against its own price");
  });

  it("A COIN NAMED AFTER THE ID IS NOT THE COIN — the spoof's $0.50 never becomes +499900%", () => {
    assert.equal(priceOf([own, spoof], TID), 0.00012);
    assert.equal(priceOf([spoof], TID), null);
  });

  it("A MEMECOIN CALLED TSLA NEITHER PRICES A TSLA ROW NOR BLANKS IT", () => {
    const meme = token({ id: "0xmeme", symbol: "TSLA", priceUsd: 0.01, kind: "memecoin" });
    assert.equal(priceOf([token(), meme], "TSLA"), 220, "the stock's price, as if the impostor were not there");
    assert.equal(priceOf([meme], "TSLA"), null, "and never the impostor's");
  });

  it("an ETF is a listed instrument like a stock", () => {
    assert.equal(priceOf([token({ symbol: "SPY", kind: "etf", priceUsd: 500 })], "SPY"), 500);
  });

  it("two coins whose addresses end alike are a guess, and a guess is no price", () => {
    const twin = token({ id: "0x11111111111111111111111111111e21291018b4", symbol: "OTHER", priceUsd: 3, kind: "memecoin" });
    assert.equal(priceOf([own, twin], TID), null);
  });

  it("an unpriced or missing token has no price", () => {
    assert.equal(priceOf([token({ priceUsd: null })], "TSLA"), null);
    assert.equal(priceOf([], "TSLA"), null);
    assert.equal(priceOf([token()], null), null);
  });
});

describe("the figure in words", () => {
  it("A SIGNED ZERO IS A CLAIM — under half a cent prints $0.00 with no sign (FE8)", () => {
    assert.deepEqual(callFigureText({ basis: "realized", pct: -0.04, usd: -0.004 }), { pct: "−0.04%", usd: "$0.00", tone: "down" });
    assert.equal(callFigureText({ basis: "realized", pct: 0.03, usd: 0.003 }).usd, "$0.00");
    assert.equal(callFigureText({ basis: "realized", pct: 0.2, usd: 0.005 }).usd, "+$0.01", "half a cent rounds to a cent, and is signed");
    assert.equal(callFigureText({ basis: "realized", pct: -0.2, usd: -0.006 }).usd, "−$0.01");
  });

  it("a loss reads the same in both halves, small returns keep their direction and genuine zero stays flat", () => {
    assert.deepEqual(callFigureText({ basis: "realized", pct: -3.2, usd: -0.16 }), { pct: "−3.2%", usd: "−$0.16", tone: "down" });
    assert.deepEqual(callFigureText({ basis: "realized", pct: 12.5, usd: 0.62 }), { pct: "+12.5%", usd: "+$0.62", tone: "up" });
    assert.deepEqual(callFigureText({ basis: "since entry", pct: 0.01, usd: null }), { pct: "+0.01%", usd: null, tone: "up" });
    assert.deepEqual(callFigureText({ basis: "since entry", pct: 0, usd: null }), { pct: "0.0%", usd: null, tone: "flat" });
  });
});
