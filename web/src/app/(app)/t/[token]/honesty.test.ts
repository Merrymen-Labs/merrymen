import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import type { Thesis } from "../../../../terminal/live";
import { pageReadOf, type TokenPageData } from "../../../../terminal/token-page-read";
import { seatsOf } from "../../../../terminal/token-seats";

/**
 * WHAT THE TOKEN PAGE IS ALLOWED TO SAY, and what it is told in order to say it.
 *
 * This page took a product that showed no market figures at all and gave it
 * several, which is exactly the change that invents claims. Each assertion here
 * is a sentence the page would otherwise state without evidence — most of them
 * arrived as one-line conveniences that looked like formatting choices.
 *
 * What stands on the page itself is read off the drawn page now, in
 * world/places/market/coin-page.test.ts: the fully diluted value that is never
 * called a market cap, the reserve of a launch curve, the missing four hours,
 * buyers against sellers, a refusal of ours before an absence of theirs, the
 * halt, practice and estimates beside an entry price. Here is what the page
 * stands on: what the server may put into its answer, and what one answer
 * amounts to before anything is drawn.
 */

const at = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

/**
 * The same source with its comments removed.
 *
 * Every "must not contain" assertion below runs against THIS, because the
 * property is about what the page renders and this codebase explains its
 * refusals at length right where it makes them. Scanning the raw file, a
 * comment saying why a token is never labelled "market cap" fails the test
 * forbidding that label — which teaches the next person to delete the
 * explanation rather than keep the rule.
 */
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");

const PAGE = at("./page.tsx");
const READ_TOKEN = at("../../../../lib/read-token.ts");
const MARKET = at("../../../../lib/market.ts");

describe("a halt is never guessed at", () => {
  it("market.ts does not fall back to a false paused flag", () => {
    assert.ok(
      !/paused:[^,\n]*:\s*false/.test(MARKET),
      "an unread pause state must be null, not 'trading normally'",
    );
    assert.match(MARKET, /paused: boolean \| null;/);
  });

  it("rialtoLiquid does not fall back to false either", () => {
    // fetchRialtoLiquidity returns an EMPTY MAP when Rialto is down, so the
    // fallback stamped "illiquid" on every token during one outage.
    assert.ok(!/rialtoLiquid:[^,\n]*\?\?\s*false/.test(MARKET));
    assert.match(MARKET, /rialtoLiquid: boolean \| null;/);
  });
});

describe("what the page is told about who holds it", () => {
  // RUN, NOT READ: the decision is a function now (terminal/token-page-read.ts).
  const answer = (ledger: Partial<TokenPageData["ledger"]>): TokenPageData =>
    ({ ledger: { symbol: "TSLA", holders: [], privateHolders: 0, fillsRead: true, ...ledger }, market: { symbolClash: false, coin: null }, evidence: null });

  it("fills that were not read are a read that failed, never an empty list", () => {
    // An empty list says that nobody holds it, or that the trade which opened a
    // position is older than what the ledger keeps. Both are claims about the
    // agents, and both were once made whenever the query had thrown.
    assert.equal(pageReadOf({ ok: true, data: answer({ fillsRead: false }) }).holdersRead, "failed");
    assert.equal(pageReadOf({ ok: false }).holdersRead, "failed");
    const empty = pageReadOf({ ok: true, data: answer({}) });
    assert.deepEqual([empty.holdersRead, empty.coverage], ["ok", { published: 0, total: 0 }]);
  });

  it("the clash of two names comes with the read it was found in", () => {
    assert.equal(pageReadOf({ ok: true, data: { ...answer({}), market: { symbolClash: true, coin: null } } }).symbolClash, true);
  });

  it("fillsRead is set only after the query returns", () => {
    // Set before the await, it would be true on the path that throws — which
    // is the only path it exists to detect.
    assert.match(READ_TOKEN, /\.all\(token\.toLowerCase\(\)\)\)[\s\S]{0,220}?fillsRead = true;/);
  });

  it("carries the evidence class beside the fill price", () => {
    // A pretend fill must not look like a real one, and the price alone cannot
    // say which it is.
    assert.match(READ_TOKEN, /SELECT agent_id, created_at, fill_price_usd, basis_source/);
  });
});

describe("the page does not attribute words to the wrong token", () => {
  // EXECUTED NOW, NOT SCANNED. The join of holders to theses moved out of
  // Token.tsx's read effect into terminal/token-seats.ts, so that a feed read
  // every ten seconds lays a thesis over the holders instead of re-reading
  // them, and a function can be called where a source line had to be matched.
  const holder = (slug: string | null) => ({
    slug,
    name: slug ?? "Private",
    handle: null,
    paper: false,
    valueUsdg: 10,
    costUsdg: 9,
    pnlBps: 1100,
    enteredAt: 1_700_000_000,
    entryPriceUsd: 3.1,
    basisSource: "receipt" as const,
  });
  const said = {
    name: "shogun",
    slug: "shogun",
    handle: null,
    action: "buy",
    symbol: "TSLA",
    sizeUsdg: 5,
    reason: "cheap into earnings",
    paper: false,
    head: "",
  } as Thesis;

  it("symbolClash gates the thesis read entirely", () => {
    // Both tickers are attacker-chosen: the index's label is a string the pool
    // carries, the ledger's comes from the contract's own symbol(). Matching
    // theses by symbol without this gate prints an agent's real reasoning about
    // the listed token on an impostor's page, attributed to a holder of the
    // impostor.
    assert.equal(seatsOf([holder("shogun")], [said], "TSLA", true)[0]!.thesis, "");
    assert.equal(seatsOf([holder("shogun")], [said], "TSLA", false)[0]!.thesis, "cheap into earnings", "and only the clash");
  });

  it("distinguishes 'said nothing' from 'cannot be matched'", () => {
    // An agent with no slug cannot be looked up at all. Printing "nothing said"
    // for it puts words in its mouth on the strength of a failed join.
    assert.deepEqual(seatsOf([holder(null), holder("robin")], [said], "TSLA", false).map((s) => s.slug), ["robin"]);
  });
});

describe("the page is dynamic, because its data can be degraded", () => {
  it("no ISR on a page carrying the discoveries read", () => {
    // One degraded render was served as a cache HIT for six consecutive polls
    // in production. The memo underneath decides what is worth keeping; a fixed
    // revalidate cannot.
    assert.ok(!/^export const revalidate/m.test(PAGE));
    assert.match(PAGE, /^export const dynamic = "force-dynamic";/m);
  });
});

describe("a token page does not wait for the discovery panel", () => {
  const MARKET = at("../../../../lib/read-token-market.ts");
  const DISC = at("../../../../lib/read-discoveries.ts");

  it("reads the pools, not the built payload", () => {
    // Building the panel sweeps the launchpad over chain logs, makes three
    // enrichment reads and runs the scout's MODEL. A cold memo therefore made a
    // token page view block on an LLM call to show four figures about one
    // token, none of which that work says anything about.
    assert.match(MARKET, /readPoolFor/);
    assert.ok(
      !/sharedRead\(\)/.test(code(MARKET)),
      "a token page must not await the panel build",
    );
  });

  it("the light read has no model in it", () => {
    // Pinned on the function rather than the comment: the scout must stay on
    // the far side of the split, where only the panel waits for it.
    const light = DISC.slice(
      DISC.indexOf("async function readPools()"),
      DISC.indexOf("async function build()"),
    );
    assert.ok(light.length > 0, "readPools must exist and precede build");
    assert.ok(!/rankForDisplay/.test(light), "no verdict pass inside the pool read");
    assert.ok(!/readFresh/.test(light), "no launchpad sweep inside the pool read");
  });

  it("still shares one fetch between the two paths", () => {
    // The split must not double the index requests it was made to protect.
    assert.match(DISC, /await sharedPools\(\)/);
  });
});
