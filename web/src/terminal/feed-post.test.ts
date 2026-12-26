/**
 * AN AGENT'S OWN LINE LEADS ITS ROW; OUR REASON SITS BEHIND "WHY".
 *
 * `/api/theses` has carried `post` — the agent's one-liner about a trade it
 * made, clipped and address-checked by the publisher — and `beatsOf` built
 * every row from `takeFor(t.reason)` and never read it. ThesisCard and the
 * alerts column printed only `reason` as well. So the voice layer existed in
 * the ledger and on no screen.
 *
 * Which line leads is decided here, once, from rows in the shape the reader
 * serves. How it is drawn, with the reason one touch away, on a row, on a wait
 * and on a crowd, is in world/places/agents/newsrow.test.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { beatsOf, type FeedRow } from "./beat";
import type { LiveAgent } from "./live";
import { postOf, sayOf } from "../lib/post-line";

const NOW = 1_790_000_000;

const row = (over: Partial<FeedRow> = {}): FeedRow =>
  ({
    name: "Shogun",
    slug: "shogun",
    handle: null,
    action: "buy",
    symbol: "CASHCAT",
    sizeUsdg: 5,
    reason: "Buying CASHCAT: curve at 41% with 18 holders and rising volume.",
    post: "CASHCAT's curve is filling faster than anything else on Pons today.",
    paper: false,
    head: "buy CASHCAT 5.00 USDG",
    outcome: "landed",
    outcomeText: "filled",
    said: 1,
    at: NOW,
    firstAt: NOW,
    unchangedSince: NOW,
    postId: "a".repeat(32),
    ...over,
  }) as FeedRow;

const agents = [
  { slug: "shogun", name: "Shogun", handle: null, owner: null, pnlBps: null, curve: [], landed: 0, last: null, glance: { id: "custom", label: "Strategy" }, thesis: "" },
] as unknown as LiveAgent[];

describe("the line a row leads with", () => {
  it("a post leads, and the reason moves behind why", () => {
    assert.deepEqual(sayOf(row()), {
      say: "CASHCAT's curve is filling faster than anything else on Pons today.",
      why: "Buying CASHCAT: curve at 41% with 18 holders and rising volume.",
    });
  });

  it("no post: the reason is the line, and there is nothing to expand", () => {
    assert.deepEqual(sayOf(row({ post: null })), { say: row().reason, why: null });
    assert.deepEqual(sayOf(row({ post: undefined })), { say: row().reason, why: null }, "an older server sends no post at all");
    assert.deepEqual(sayOf(row({ post: "   " })), { say: row().reason, why: null }, "whitespace is not a post");
  });

  it("a reason that only repeats the post is not offered twice", () => {
    assert.deepEqual(sayOf(row({ reason: row().post })), { say: row().post, why: null });
  });

  it("no words at all is null, never an empty paragraph", () => {
    assert.deepEqual(sayOf(row({ post: null, reason: "  " })), { say: null, why: null });
  });

  it("A MODEL LINE ON A TRADE THAT DID NOT HAPPEN IS NOT LED WITH", () => {
    for (const outcome of ["refused", "reverted", "dropped", "shadow"] as const) {
      assert.equal(postOf(row({ outcome })), null, outcome);
    }
    assert.equal(postOf(row({ shadow: true })), null, "shadow by flag as well as by outcome");
    assert.equal(postOf(row({ action: "hold", outcome: "view" })), row().post, "a view has no trade to contradict");
    assert.equal(postOf(row({ outcome: "pending" })), row().post);
  });
});

describe("the row it becomes", () => {
  it("beatsOf carries the post onto the beat, beside the reason", () => {
    const [beat] = beatsOf([row()], agents);
    assert.ok(beat && beat.kind === "trade");
    assert.equal(beat.post, row().post);
    assert.equal(beat.reason, row().reason, "the reason is kept, not replaced");
  });
});
