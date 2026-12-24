import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { TradeIntent } from "./policy";
import { refusedBuys } from "./refused-buys";

const buy = (token: string): TradeIntent =>
  ({ kind: "swap", target: "0xrouter", sellToken: "0xusdg", buyToken: token, sellAmountRaw: 1n, notionalUsdg: 1n }) as unknown as TradeIntent;
/** Noon UTC, so an hour either way is the same day. */
const NOON = Date.UTC(2026, 11, 24, 12) / 1000;

describe("the buys today has already refused", () => {
  it("a buy that moved nothing is a refusal, whatever stopped it", () => {
    for (const status of ["rejected", "failed", "reverted", null, undefined]) {
      const r = refusedBuys();
      r.note(buy("0xAAA"), status, NOON);
      assert.deepEqual([...r.today(NOON)], ["0xaaa"], String(status));
    }
  });

  it("A FILL PUTS IT BACK in the ordinary order, on paper too", () => {
    for (const status of ["landed", "submitted", "paper"]) {
      const r = refusedBuys();
      r.note(buy("0xAAA"), "rejected", NOON);
      r.note(buy("0xaaa"), status, NOON + 60);
      assert.equal(r.today(NOON + 60).size, 0, status);
    }
  });

  it("midnight UTC empties it, for a reader and for a writer", () => {
    const r = refusedBuys();
    r.note(buy("0xaaa"), "rejected", NOON);
    assert.equal(r.today(NOON + 12 * 3_600 - 1).size, 1);
    assert.equal(r.today(NOON + 12 * 3_600).size, 0);
    r.note(buy("0xbbb"), "rejected", NOON + 12 * 3_600);
    assert.deepEqual([...r.today(NOON + 12 * 3_600)], ["0xbbb"]);
  });

  it("a snapshot already handed out does not change", () => {
    const r = refusedBuys();
    r.note(buy("0xaaa"), "rejected", NOON);
    const seen = r.today(NOON);
    r.note(buy("0xbbb"), "rejected", NOON);
    assert.equal(seen.size, 1);
  });

  it("parking is not a coin's refusal", () => {
    const r = refusedBuys();
    r.note({ kind: "vault-deposit", target: "0xvault", amountUsdg: 1n } as unknown as TradeIntent, "rejected", NOON);
    assert.equal(r.today(NOON).size, 0);
  });
});
