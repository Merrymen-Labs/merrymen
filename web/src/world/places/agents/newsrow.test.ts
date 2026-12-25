/**
 * AN AGENT'S OWN LINE LEADS ITS ROW; OUR REASON ON RECORD STANDS BEHIND "WHY".
 *
 * The posts had carried the agent's own line about a trade all along, and every row was built from the reason alone: the
 * voice was in the ledger and on no screen. Then the summaries printed `latest.post ?? latest.reason`, so once a line of
 * its own led, the reason was gone; and for a crowd that reason is the very sentence it was put together by, which no
 * other row shows. Here the rows are drawn as the page draws them, from posts in the shape that the server sends. What
 * leads and what stays silent is decided in lib/post-line.ts (terminal/feed-post.test.ts) and logic/news-rows.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement as h } from "react";
import { beatsOf, type FeedRow } from "@/terminal/beat";
import { testDom } from "@/terminal/test-dom";
import { readNews, type NewsRow } from "../../logic/news-rows";
import { repliesIn } from "../../logic/useFeed";
import { keptLook } from "../../look";
import { sayOf } from "../../words";
import { NewsLine } from "./newsrow";
import { AGENTS } from "./words";

const NOW = Date.UTC(2027, 0, 13, 13), say = sayOf(AGENTS), OWN = "CASHCAT's curve is filling faster than anything else today.", REASON = "Buying CASHCAT: curve at 41% with 18 holders and rising volume.";
const post = (over: Partial<FeedRow> = {}): FeedRow => { const at = NOW / 1000 - 240; return { name: "Wren", slug: "wren", handle: null, handleVerified: false, action: "buy", symbol: "CASHCAT", displayName: null, sizeUsdg: 5, reason: REASON, post: OWN, paper: false, head: "buy CASHCAT 5.00 USDG", outcome: "landed", outcomeText: "bought", shadow: false, said: 1, at, firstAt: at, unchangedSince: at, postId: "a".repeat(32), entryPriceUsd: null, realizedPct: null, realizedUsd: null, markUsd: null, mcapUsd: null, trencher: false, moreNames: false, ...over } as FeedRow; };
const hold = (over: Partial<FeedRow>) => post({ action: "hold", outcome: "view", outcomeText: "held — no trade, by choice", sizeUsdg: null, ...over });

/** The first row that these posts make, on a page of its own. `more` presses what opens it. */
async function drawn(posts: FeedRow[], see: (d: { text: () => string; more: () => Promise<string>; way: () => HTMLElement | null }) => Promise<void> | void) {
  const beats = beatsOf(posts, []), row = readNews({ beats, posts, replies: repliesIn(beats), likes: null, tokens: [], read: "ok", tradesComplete: true, show: "everything", order: "newest", nowMs: NOW }).rows[0] as NewsRow, page = testDom();
  const text = () => (page.container.textContent ?? "").replace(/\s+/g, " "), way = () => page.container.querySelector<HTMLElement>("[aria-expanded]");
  try {
    await page.render(h("ol", null, h(NewsLine, { row, faceOf: (slug: string) => keptLook(null, slug), mine: null, onLike: null, likeWords: "" })));
    await see({ text, way, more: async () => { const b = way()!; assert.equal(b.parentElement!.closest("a,button,[role=button]"), null, "a control inside a control is torn out of the page"); await page.click(b.textContent!); assert.equal(way()!.getAttribute("aria-expanded"), "true"); return (page.container.querySelector(`[id="${way()!.getAttribute("aria-controls")}"]`)?.textContent ?? "").replace(/\s+/g, " "); } });
  } finally { await page.close(); }
}

describe("one row", () => {
  it("its own line leads as its own words, and the reason is one touch away", () => drawn([post()], async (d) => {
    assert.ok(d.text().includes(say("quoted", { words: OWN })), d.text()); assert.ok(!d.text().includes(REASON)); assert.equal(d.way()!.textContent, say("why")); assert.ok((await d.more()).includes(REASON));
  }));
  it("without a line of its own the reason is the line, in nobody's quotes, and no why is offered", () => drawn([post({ post: null, sizeUsdg: null, head: "buy CASHCAT" })], (d) => {
    assert.ok(d.text().includes(REASON)); assert.ok(!d.text().includes(say("quoted", { words: REASON }))); assert.equal(d.way(), null, "there is nothing behind it");
  }));
  it("a trade that did not happen never leads with words that sound as if it had", () => drawn([post({ outcome: "refused", outcomeText: "past today's spending cap" })], (d) => {
    assert.ok(!d.text().includes("filling faster"), d.text()); assert.ok(d.text().includes(REASON)); assert.match(d.text(), /tried to buy CASHCAT/); assert.doesNotMatch(d.text(), /bought/);
  }));
});

describe("a row that stands for several keeps the why too", () => {
  it("one agent still waiting on two: the line of the last, and its reason behind it", () => {
    const standing = { said: 3, unchangedSince: NOW / 1000 - 3600 };
    return drawn([hold({ symbol: "AAA", head: "hold AAA", postId: "1".repeat(32), reason: "AAA: range intact.", post: "AAA is coiling; I'd rather wait.", ...standing }), hold({ symbol: "BBB", head: "hold BBB", postId: "2".repeat(32), reason: "BBB: volume thin.", post: null, at: NOW / 1000 - 300, ...standing })], async (d) => {
      assert.match(d.text(), /still waiting on 2/); assert.ok(d.text().includes("AAA is coiling")); assert.ok(!d.text().includes("AAA: range intact.")); assert.ok((await d.more()).includes("AAA: range intact."));
    });
  });
  it("a crowd: whose words they are, and the sentence that all of them said", () => {
    const said = "TSLA +1.1% over 20h, above its mean.", one = (name: string, over: Partial<FeedRow>) => hold({ name, slug: name.toLowerCase(), symbol: "TSLA", head: "hold TSLA", reason: said, ...over });
    return drawn([one("Wren", { postId: "3".repeat(32), post: "TSLA looks heavy up here." }), one("Tuck", { postId: "4".repeat(32), post: null, at: NOW / 1000 - 300 })], async (d) => {
      assert.match(d.text(), /2 agents are waiting on TSLA/); assert.match(d.text(), /Wren[^.]*: .*TSLA looks heavy up here\./); const more = await d.more(); assert.ok(more.includes(said), more); assert.match(more, /Wren and Tuck/);
    });
  });
  it("without a line of its own the reason is said once", () => {
    const standing = { said: 3, unchangedSince: NOW / 1000 - 3600, post: null };
    return drawn([hold({ symbol: "AAA", head: "hold AAA", postId: "1".repeat(32), reason: "AAA: range intact.", ...standing }), hold({ symbol: "BBB", head: "hold BBB", postId: "2".repeat(32), reason: "BBB: volume thin.", at: NOW / 1000 - 300, ...standing })], (d) => { assert.equal(d.text().split("AAA: range intact.").length, 2); assert.equal(d.way(), null); });
  });
});
