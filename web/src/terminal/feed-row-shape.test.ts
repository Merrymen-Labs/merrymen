/**
 * WHAT A FILTER KEEPS: "Trades" shows trades, and not refusals; "only real
 * money" shows nothing of a paper book, and counts nobody of one.
 *
 * The Trades filter kept every refusal, so a stuck strategy filled it with
 * "tried to buy" rows, and paper and real money sat in one list with no way to
 * see only the money. Built through `beatsOf` and `pillBeats`, as the page is.
 * How a row looks whose trade did not happen, and that the coin's size at that
 * time stands in it, is read in world/places/agents/newsrow.test.ts; what an
 * empty filter says, in world/logic/news-rows.test.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { IN_FLIGHT_TEXT } from "@merrymen/thesis";
import { beatsOf, pillBeats, type Beat, type FeedRow, type TradeBeat } from "./beat";
import type { LiveAgent } from "./live";

const NOW = 1_790_000_000;
const none = new Map<string, unknown>();
/** The publisher's two "pending" sentences (thesis-policy.ts outcomeOf). */
const SENT = IN_FLIGHT_TEXT;
const NOTHING = "no trade came of it";

let seq = 0;
const row = (over: Partial<FeedRow> = {}): FeedRow =>
  ({
    name: "Shogun",
    slug: "shogun",
    handle: null,
    action: "buy",
    symbol: "CASHCAT",
    sizeUsdg: 5,
    reason: "Curve filling.",
    paper: false,
    head: "buy CASHCAT 5.00 USDG",
    outcome: "landed",
    outcomeText: "filled",
    said: 1,
    at: NOW - seq++,
    firstAt: NOW,
    unchangedSince: NOW,
    postId: null,
    ...over,
  }) as FeedRow;

const agents = [
  { slug: "shogun", name: "Shogun", handle: null, owner: null, pnlBps: null, curve: [], landed: 0, last: null, glance: { id: "custom", label: "Strategy" }, thesis: "" },
  { slug: "sirsendit", name: "SirSendIt", handle: null, owner: null, pnlBps: null, curve: [], landed: 0, last: null, glance: { id: "custom", label: "Strategy" }, thesis: "" },
] as unknown as LiveAgent[];

describe("the Trades pill shows trades", () => {
  const read = [
    row({ outcome: "landed", symbol: "A", head: "buy A 5.00 USDG" }),
    row({ outcome: "pending", outcomeText: SENT, symbol: "B", head: "buy B 5.00 USDG" }),
    row({ outcome: "pending", outcomeText: NOTHING, symbol: "H", head: "buy H 5.00 USDG" }),
    row({ outcome: "refused", symbol: "C", head: "buy C 5.00 USDG", outcomeText: "past today's spending cap" }),
    row({ outcome: "reverted", symbol: "D", head: "buy D 5.00 USDG" }),
    row({ outcome: "dropped", symbol: "E", head: "buy E 5.00 USDG" }),
    row({ outcome: "shadow", shadow: true, symbol: "F", head: "would buy F 5.00 USDG" }),
    row({ outcome: undefined, symbol: "G", head: "buy G 5.00 USDG" }),
  ];

  it("LANDED AND IN FLIGHT ONLY — a refusal is not a trade, and neither is a decision nothing was sent for", () => {
    const shown = pillBeats(beatsOf(read, agents), "trades", none, {});
    assert.deepEqual(shown.map((b) => (b as TradeBeat).symbol).sort(), ["A", "B"]);
  });

  it("and All still says what the wall turned back", () => {
    const all = pillBeats(beatsOf(read, agents), "all", none, {});
    assert.ok(all.some((b) => b.kind === "trade" && b.outcome === "refused"), "refusals are demoted from Trades, not hidden");
  });
});

describe("Real money hides paper", () => {
  const read = [
    row({ symbol: "REAL", head: "buy REAL 5.00 USDG" }),
    row({ symbol: "PRETEND", head: "buy PRETEND 5.00 USDG", paper: true }),
    row({ action: "hold", outcome: "view", symbol: "HOLD", head: "hold HOLD", paper: true, sizeUsdg: null }),
  ];
  const symbols = (bs: Beat[]) => bs.map((b) => (b.kind === "trade" || b.kind === "view" ? b.symbol : b.kind)).sort();

  it("off by default: everything read is shown, paper labelled", () => {
    assert.deepEqual(symbols(pillBeats(beatsOf(read, agents), "all", none, {})), ["HOLD", "PRETEND", "REAL"]);
  });

  it("on: nothing on a paper book, in any pill", () => {
    const beats = beatsOf(read, agents);
    assert.deepEqual(symbols(pillBeats(beats, "all", none, {}, { realOnly: true })), ["REAL"]);
    assert.deepEqual(symbols(pillBeats(beats, "trades", none, {}, { realOnly: true })), ["REAL"]);
    assert.deepEqual(symbols(pillBeats(beats, "holds", none, {}, { realOnly: true })), []);
  });

  it("A CROWD IS COUNTED FROM REAL ROWS ONLY — a paper member does not make a chorus", () => {
    const hold = (slug: string, paper: boolean) =>
      row({ slug, name: slug, action: "hold", outcome: "view", symbol: "TSLA", head: "hold TSLA", sizeUsdg: null, reason: "Range-bound.", paper });
    const beats = beatsOf([hold("shogun", false), hold("sirsendit", true)], agents);
    assert.equal(pillBeats(beats, "holds", none, {})[0]!.kind, "chorus", "two agents, one hold");
    const real = pillBeats(beats, "holds", none, {}, { realOnly: true });
    assert.deepEqual(real.map((b) => b.kind), ["view"], "one real agent is a post, not a crowd");
  });
});
