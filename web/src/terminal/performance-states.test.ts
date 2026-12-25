/**
 * WHAT A MISSING OR FLAT RETURN MEANS, BEFORE ANY PAGE PRINTS IT.
 *
 * The board, the sidebar, search and the profile each printed `pctBps` of whatever arrived, so a paper book that had never
 * traded read "0.0%" beside books that traded and broke even. performanceOf now says which of those a row is. That every
 * page says it, through the real wire, and that no real number is ever replaced, is proven on the whole app in
 * world/places/agents/returns.test.ts, and what is called a trade in world/logic/board-rows.test.ts. Here: what is believed of
 * the wire, and when a valuation is old.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { STALE_VALUATION_SEC, performanceFromWire, staleSince } from "./agent-performance";
import type { LiveAgent } from "./live";

const NOW = 1_800_000_000;

test("the age of a board is that of its NEWEST valuation, and it turns old on its own clock", () => {
  const valued = (ago: number) => ({ performance: performanceFromWire({ book: "live", equityUsdg: 1125, equityAt: NOW - ago, pnlBps: 1250, pnlAt: NOW - ago, publicBook: true, gasComplete: true, held: false }) }) as LiveAgent, stale = 3 * 3_600;
  assert.equal(staleSince([valued(stale), valued(stale + 3_600)], NOW), NOW - stale, "not the oldest");
  assert.equal(staleSince([valued(60)], NOW), null);
  assert.equal(staleSince([valued(60)], NOW + STALE_VALUATION_SEC + 120), NOW - 60);
});

test("a return under review is withheld where the wire is read, so no page can print it by mistake", () => {
  const p = performanceFromWire({ book: "live", equityUsdg: 1125, equityAt: NOW, pnlBps: 4321, pnlUsdg: 43.21, publicBook: true, fills: 9, fillsAtMark: 9, valuation: "current", underReview: true });
  assert.deepEqual([p.underReview, p.pnlBps], [true, null]);
});

test("an older server's performance reads as unread, and contradictory counts are not believed", () => {
  const legacy = performanceFromWire({ book: "paper", publicBook: true, pnlBps: 0, equityAt: 1 });
  assert.deepEqual([legacy.fills, legacy.fillsAtMark, legacy.funded, legacy.valuation, legacy.underReview], [null, null, null, null, false]);
  const broken = performanceFromWire({ book: "paper", fills: 1, fillsAtMark: 2, valuation: "soon", funded: "yes", gasOps: { sponsored: -1 } });
  assert.deepEqual([broken.fills, broken.fillsAtMark, broken.valuation, broken.funded, broken.gasOps], [null, null, null, null, null]);
});
