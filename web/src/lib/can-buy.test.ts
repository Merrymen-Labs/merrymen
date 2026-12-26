import assert from "node:assert/strict";
import { test } from "node:test";
import { COIN_CODES, SAID_FIRST, SAID_LAST } from "./can-buy";
import { WHY_CODES, why, type WhyCode } from "./why-quiet";

/**
 * The agent's reasons that refuse no order: its own hunting, its thinking, the
 * age of a price, and what it did today. A new reason fails here until somebody
 * has decided which of the three it is.
 */
const REFUSES_NOTHING: readonly WhyCode[] = [
  "too-little-cash", "stocks-only", "new-coins-off", "nothing-fits", "coins-locked", "own-key-failing",
  "prices-stuck", "coins-unread", "some-coins-unread", "records-late", "thinking-failed",
  "energy-spent", "savings-day", "savings-network", "savings-unread", "savings-coins", "market-shut", "prices-old", "fetching-cash", "no-coin-passed", "looked-and-held", "checks-said-wait", "undecided", "nothing-to-do",
  "turned-back", "no-price", "did-not-land", "waiting-for-chain", "decided-not-sent", "traded", "nothing-recorded",
];

test("every reason to be quiet is placed: said first, said last, or no reason to refuse an order", () => {
  const placed = [...Object.keys(SAID_FIRST), ...Object.keys(SAID_LAST), ...REFUSES_NOTHING];
  assert.deepEqual([...placed].sort(), [...WHY_CODES].sort());
});

test("a button only where the job is the owner's", () => {
  for (const [code, fix] of [...Object.entries(SAID_FIRST), ...Object.entries(SAID_LAST)] as Array<[WhyCode, string | null]>) {
    assert.equal(why(code, false).whose === "owner", fix !== null, code);
  }
});

test("a coin's codes are never an agent's codes, so one word never has two sentences", () => {
  assert.deepEqual(COIN_CODES.filter((code) => (WHY_CODES as readonly string[]).includes(code)), []);
});
