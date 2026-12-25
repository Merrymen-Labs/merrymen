/**
 * THE OWNER'S POSITIONS LIST SHOWS WHAT EACH HOLDING IS WORTH, AND ITS % BESIDE IT.
 *
 * positionsOf began passing through the % that mineOf computed, and both lists of
 * the time printed `p.pnl == null ? p.detail : pctPts(p.pnl)` — so the moment a
 * position had a cost and a fresh mark, its dollar value left the list and a
 * bare "+20.00%" stood where "$12.00" had been. A % with no amount beside it
 * tells an owner how a position is doing and nothing about how much of their
 * money it is.
 *
 * A mapping that keeps the value proves nothing if the page still prints one
 * figure instead of the other: the page itself is read in
 * world/places/home/hills/books.test.ts, and which name a coin wears there and
 * which page it opens in whose-name.test.ts beside it.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { autonomyOf } from "@merrymen/core";
import { positionFigures, positionsOf } from "./account";
import type { LiveMine } from "./live";

const mine = (positions: NonNullable<LiveMine["positions"]>): LiveMine => ({
  name: "Shogun",
  slug: "0123456789abcdef",
  handle: null,
  owner: "you",
  equity: 100,
  chg24: null,
  mode: "trencher",
  thesis: null,
  moves: [],
  glance: { id: "custom", label: "", cashUsd: 83 },
  autonomy: autonomyOf({ mode: null, liveBlocker: null }),
  positions,
});

const position = (over: Partial<NonNullable<LiveMine["positions"]>[number]>) => ({
  symbol: "CASHCAT",
  valueUsd: 12,
  stale: false,
  costUsd: 10,
  pnlPct: 20,
  costFromQuote: false,
  floorBps: null,
  floorWhy: null,
  ...over,
});

describe("a position with a known return", () => {
  it("keeps its value in the mapping, with the % as a separate figure", () => {
    const [p] = positionsOf(mine([position({})]));
    const f = positionFigures(p!);
    assert.equal(f.value, "$12.00", "the money figure survives a known %");
    assert.equal(f.pct, "+20.00%");
    assert.equal(f.tone, "up");
  });

  it("a position with no % still prints its value and says why there is none", () => {
    const [p] = positionsOf(mine([position({ costUsd: null, pnlPct: null })]));
    const f = positionFigures(p!);
    assert.match(f.value, /^\$12\.00 · cost unknown$/);
    assert.equal(f.pct, null);
    assert.equal(f.tone, "");
  });
});
