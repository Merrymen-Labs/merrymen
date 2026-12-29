/** WHICH COINS ARE LIKE THOSE WE COUNTED: a sentence only where all that is asked for is known. */
import assert from "node:assert/strict";
import test from "node:test";
import { CHAINS } from "@merrymen/core";
import { countedAs, mayBeNew } from "./counted";

const NOW = 1_800_000_000, HOUR = 3_600, OWN = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin", PUMP = `${"A".repeat(40)}pump`;
type C = Parameters<typeof mayBeNew>[0];
const coin = (o: Partial<C> = {}): C => ({ chain: CHAINS.solana, class: "meme", address: PUMP, launchpad: "pump.fun", madeAt: NOW - 40 * 60, usd1h: 40_000, buys1h: 200, sells1h: 90, ...o });
const as = (o: Partial<C> = {}, venue: string | null = "pumpswap") => countedAs(coin(o), venue, NOW);

test("a busy coin of its first hour is like the new ones, and one that never came through the launch curve like those by hand", () => {
  assert.equal(as(), "new"); assert.equal(as({ launchpad: null, address: OWN }), "hand"); assert.equal(as({ launchpad: null }), "new", "its address says that it is pump.fun's"); assert.equal(as({ launchpad: null, address: OWN }, "orca"), "new", "by hand was counted on one exchange only");
});
test("whatever does not fit, or is not known, says nothing", () => {
  for (const o of [{ madeAt: null }, { madeAt: NOW - 20 * 60 }, { madeAt: NOW - 61 * 60 }, { usd1h: null }, { usd1h: 9_999 }, { buys1h: null }, { sells1h: null }, { sells1h: 19 }, { buys1h: 20, sells1h: 90 }, { class: "stock" }, { chain: CHAINS.robinhood }] as Partial<C>[]) assert.equal(as(o), null, JSON.stringify(o));
  for (const venue of [null, "raydium", "meteora", "pumpfun"]) assert.equal(as({}, venue), null, String(venue));
});
test("of a coin older than its first hour nothing is said, however steadily it trades", () => { for (const h of [2, 25, 200]) assert.equal(as({ madeAt: NOW - h * HOUR }), null, `${h} hours`); });
