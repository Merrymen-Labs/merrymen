import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { HOW_RETURNS_ARE_MEASURED } from "../../world/logic/board-rows";
import * as profile from "../../world/places/agents/plain";
import { AGENTS } from "../../world/places/agents/words";
import { sayOf } from "../../world/words";

const plain = (s: string) => profile.plain(s, sayOf(AGENTS));
import { AGENTS } from "../../world/places/agents/words";
import { COIN } from "../../world/places/market/words-coin";

/**
 * SENTENCES THAT ARE DOING WORK, PINNED BEFORE ANYONE TIDIES THEM.
 *
 * A cleanliness pass deletes prose. Most of the prose on these pages is
 * decoration and should go; a few paragraphs are the only thing standing
 * between a figure and a misreading of it, and they look exactly like the rest.
 *
 * This file exists so the difference is mechanical rather than remembered. Each
 * assertion names what the sentence prevents. If one fails, the question is not
 * "restore the wording" — it is "does the page still say this, somehow".
 */

const at = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("the leaderboard explains its two refusals", () => {
  // The paragraph lives beside the board's other words; the page of the ranking draws it.
  const BOARD = at("../../world/places/agents/ranking.tsx");
  const WORDS = at("../../world/logic/board-rows.ts");
  const PAGE = HOW_RETURNS_ARE_MEASURED;

  it("is drawn on the page, under its own heading", () => {
    assert.equal(AGENTS.howMeasured, "How returns are measured");
    assert.match(BOARD, /<Fold label=\{say\("howMeasured"\)\}><p[^>]*>\{HOW_RETURNS_ARE_MEASURED\}<\/p><\/Fold>/);
  });

  it("distinguishes no-deposit from never-filled in words", () => {
    // rank-pnl publishes "unranked" for two unrelated reasons and the board
    // sorts both to the bottom together. Without this paragraph an agent that
    // has funded and never traded is indistinguishable from one nobody has put
    // a penny into — and the second is a dormant account while the first is the
    // exact shape that once published +2643%.
    assert.match(PAGE, /no capital to measure a return against/);
    assert.match(PAGE, /no return to measure/);
  });

  it("says why a simulated book cannot be divided by a real deposit", () => {
    // This is the incident, stated in the product rather than only in a commit
    // message. It is the reason the refusal exists at all.
    assert.match(PAGE, /pretend book/);
    assert.match(PAGE, /publishes a number that never happened/);
  });

  it("says that a book with no trades shows that instead of a flat return", () => {
    // Twenty-eight paper books that had never traded measured 0.0% against
    // themselves and were listed beside books that traded and broke even.
    // The row now says "No trades yet"; this is the sentence that tells a
    // reader the two are different, and why one has no percentage.
    assert.match(PAGE, /a book that has not traded shows No trades yet rather than a flat return/);
    assert.match(PAGE, /trades no valuation includes yet show Awaiting first valuation/);
  });

  it("carries no staleness banner, and says how old a return can be and where its age stands", () => {
    // Each row had the time of its valuation in a tooltip, which nobody reads
    // on a phone. The rows are clean now and have none, so this sentence sends
    // whoever wonders to the one page that says it in plain text.
    assert.doesNotMatch(BOARD + WORDS + at("../../world/logic/useBoard.ts"), /No new valuations since/);
    assert.match(PAGE, /A return is as old as the last valuation behind it, and an agent's own page says when that was\./);
  });
});

describe("the token page says how much of the book it is showing", () => {
  it("publishes the count of agents who opted in, against the total", () => {
    // Holdings are opt-in per agent. Without this line a short list reads as
    // the whole one, which understates who is in a token and overstates how
    // much of it we can see. That it stands on the page is read off the page
    // itself in world/places/market/coin-page.test.ts.
    assert.equal(COIN.publish, "{published} of {total} agents publish their positions.");
    assert.match(COIN.publishNone, /\{total\} agents that hold it/);
  });

  it("and the total counts the agents who did not opt in", async () => {
    // Run, not read: the figures come from coverageOf, which the page calls.
    const { coverageOf } = await import("../../terminal/token-holders");
    assert.deepEqual(coverageOf({ holders: [{}, {}], privateHolders: 3 }), { published: 2, total: 5 });
  });
});

describe("a picture of prices says where it has none", () => {
  // The oracle's line and its two sentences are gone: no page draws a feed any
  // more, and what is drawn now are trades. What the second sentence was for
  // holds for every picture of prices: a time in which nobody traded is left
  // out and never drawn across. The land has a hole there
  // (world/places/market/land.test.ts), and whoever cannot see it is told
  // (coin-page.test.ts beside it).
  it("in words, for one hole and for many", () => {
    assert.match(COIN.gap, /nobody traded, and there is a hole/);
    assert.match(COIN.gaps, /^\{n\} times nobody traded, and there are holes/);
  });
});

describe("the agent profile says what its return is net of", () => {
  // The sentences are what the page knows; it draws every one of them, right under the return.
  const PAGE = at("../../world/logic/useAgentProfile.ts");

  it("prints every note, and prints them under the figure", () => {
    const page = at("../../world/places/agents/agent.tsx");
    const figure = page.indexOf("p.returnWords}</p>");
    const said = page.search(/\{notes\.map\(\(words\) => <p key=\{words\}[^>]*>\{plain\(words, say\)\}<\/p>\)\}/);
    assert.ok(figure > 0 && said > figure);
    assert.ok(page.indexOf("<Best ") > said, "before the next section begins");
    // Where there is no figure the first of them stands in its place, and only then is it left out below.
    assert.match(page, /instead = !figure && r\.state === null \? p\.notes\[0\] \?\? null : null, notes = instead \? p\.notes\.slice\(1\) : p\.notes;/);
  });

  it("keeps the unpriced-gas caveat inline with the figure", () => {
    // A fill whose gas could not be priced contributes nothing to the sum and
    // is never counted, so the return silently understates its own cost. This
    // sentence is the only thing distinguishing "net of gas" from "net of some
    // of the gas", and it has to sit with the number it qualifies.
    assert.match(PAGE, /had gas we could not price/);
    assert.match(PAGE, /not the full cost/);
    // And the page's own words for it, which are shorter, still say it.
    assert.match(plain("Recorded gas cost this accounting period: $0.21. 2 trades had gas we could not price; this is not the full cost."), /^Network fees on record: \$0\.21\. 2 trades had fees we could not price, so this is not all of it\.$/);
  });
});
