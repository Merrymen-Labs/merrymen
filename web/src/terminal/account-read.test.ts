/**
 * WHAT THE SHELL MAY SAY ABOUT AN ACCOUNT IT HAS NOT READ.
 *
 * The old shell turned an unread signature into `String(caps ?? "")`, and every
 * surface then printed `money(Number(perTrade))` — so a key nobody had loaded
 * yet read "$0.00 per trade", which is a limit, not an absence. The values the
 * shell derives are held here; that a page draws an unread one as a dash, and
 * never coerces it back to zero, in world/places/money/{permission,front}.test.ts
 * ("a part nobody read is a dash", "what could not be read is a dash and never
 * a nought").
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { capsOf, profileShown, settledRead, usdgOrNull } from "./account-read";
import type { AccountState } from "./HostedControls";

const account = (caps?: { perTradeUsdg: number; dailyUsdg: number }): AccountState => ({
  session: { hosted: true, address: "0x" + "a".repeat(40) },
  status: caps
    ? { exists: true, grant: { smartAccount: "0x" + "b".repeat(40), chainId: 4663, caps } }
    : { exists: true },
});
describe("trading limits nobody has read", () => {
  it("are null, not an empty string that Number() turns into zero", () => {
    assert.deepEqual(capsOf(null), { perTrade: null, perDay: null });
    assert.deepEqual(capsOf(account()), { perTrade: null, perDay: null });
  });

  it("pass a signed cap through as the number it is", () => {
    assert.deepEqual(capsOf(account({ perTradeUsdg: 10, dailyUsdg: 50 })), { perTrade: 10, perDay: 50 });
  });
});

describe("the chain's cash figure", () => {
  it("stays unknown when the route could not read it", () => {
    assert.equal(usdgOrNull(null), null);
    assert.equal(usdgOrNull(undefined), null);
    assert.equal(usdgOrNull("not a number"), null);
  });

  it("converts a read balance from 6dp, zero included", () => {
    assert.equal(usdgOrNull("0"), 0);
    assert.equal(usdgOrNull("12500000"), 12.5);
  });
});

describe("a read nobody is waiting on any more", () => {
  it("is in flight until the market load has finished", () => {
    assert.equal(settledRead("unread", false), "unread");
  });

  it("is a failure once the load finished without ever reading it", () => {
    // loadLive threw, so `reads` is still the seed's "unread" — but nobody is
    // still asking. Drawing a skeleton here would say "loading" for ever.
    assert.equal(settledRead("unread", true), "unreadable");
  });

  it("is whatever the read said once it said something", () => {
    assert.equal(settledRead("ok", true), "ok");
    assert.equal(settledRead("unreadable", true), "unreadable");
  });
});

describe("the profile screen while its read is in flight", () => {
  const listed = { slug: "a", curveKind: "equity" };
  const full = { slug: "a", curveKind: "growth" };

  it("shows nothing from the leaderboard row until the profile has answered", () => {
    // The board row carries a raw-equity curve, so rendering it as the profile
    // printed "Performance history isn't available yet" for the whole of the
    // fetch — a verdict about a request that had not come back.
    assert.equal(profileShown(null, "", listed), undefined);
  });

  it("falls back to the leaderboard row only once the profile read has failed", () => {
    assert.equal(profileShown(null, "Couldn't load this agent.", listed), listed);
  });

  it("prefers the profile whenever it has one, even after a later refresh failed", () => {
    assert.equal(profileShown(full, "", listed), full);
    assert.equal(profileShown(full, "Couldn't load this agent.", listed), full);
  });
});

describe("the token page's verdict on a token it cannot find", () => {
  it("a finished load that never read the market is our outage, not an unlisted token", async () => {
    const { tokenPageUnreadable } = await import("./account-read");
    // loadLive threw: the reads are still the seed's, and the loop has not
    // reported yet because the account half is still out.
    assert.equal(tokenPageUnreadable({ failing: false, market: "unread", discoveries: "unread", liveLoaded: true }), true);
    // Each arm on its own: a market nobody read is enough, whatever the index said.
    assert.equal(tokenPageUnreadable({ failing: false, market: "unread", discoveries: "ok", liveLoaded: true }), true);
    assert.equal(tokenPageUnreadable({ failing: false, market: "unread", discoveries: "unread", liveLoaded: false }), false, "still loading is not a verdict");
    assert.equal(tokenPageUnreadable({ failing: false, market: "ok", discoveries: "ok", liveLoaded: true }), false, "read, and not there");
    assert.equal(tokenPageUnreadable({ failing: false, market: "ok", discoveries: "unreadable", liveLoaded: true }), true);
    assert.equal(tokenPageUnreadable({ failing: true, market: "ok", discoveries: "ok", liveLoaded: true }), true);
  });
});

describe("the real cash the verdict is decided from", () => {
  it("is the chain read, null when there was none — never the zero Number(null) makes", async () => {
    const { realCashOf } = await import("./account-read");
    const with_ = (cashUsdg: string | null) =>
      ({ session: { hosted: true }, status: { exists: true, balances: { ethWei: "1", cashUsdg, vaultUsdg: null } } }) as never;
    assert.equal(realCashOf(with_(null)), null);
    assert.equal(realCashOf(with_("0")), 0);
    assert.equal(realCashOf(with_("12500000")), 12.5);
    assert.equal(realCashOf({ session: { hosted: true }, status: { exists: true } } as never), null, "a status with no balances");
    assert.equal(realCashOf(null), null);
  });
});
