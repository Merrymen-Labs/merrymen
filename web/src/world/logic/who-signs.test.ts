import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { whoSigns, type KnownAccount } from "./who-signs";

const MINE = `0x${"aB".repeat(20)}`, OTHER = `0x${"cd".repeat(20)}`, KEYED = `0x${"ef".repeat(20)}`;
const made = (owner: string | undefined, version?: string, smartAccount = `0x${"11".repeat(20)}`): KnownAccount =>
  ({ smartAccount, chainId: 4663, ...(owner ? { owner } : {}), ...(version ? { binding: { version } } : {}) });
const signedIn = (owner: string) => made(owner, "privy-did-owner-v1");
const byKey = made(KEYED, "legacy-wallet-owner-v1");
const older = made(MINE, "privy-did-owner-v1", `0x${"22".repeat(20)}`);

describe("whose hand signs a withdrawal, row by row", () => {
  it("1: the server's permission, made with this sign-in, whatever else this browser saved", () => {
    const server = signedIn(MINE);
    for (const saved of [null, older, byKey, signedIn(OTHER)]) {
      assert.deepEqual(whoSigns({ server, saved, signIn: MINE.toLowerCase(), session: true }), { hand: "sign-in", account: server });
    }
  });

  it("2: the server's permission, made with a recovery key: that key, signed in with email or not", () => {
    for (const signIn of [null, MINE]) assert.deepEqual(whoSigns({ server: byKey, saved: null, signIn, session: true }), { hand: "key", account: byKey });
    // Older than bindings: a permission that names another owner was made with a key.
    const unbound = made(KEYED);
    assert.deepEqual(whoSigns({ server: unbound, signIn: MINE }), { hand: "key", account: unbound });
  });

  it("3: no server permission, one saved here: whoever made it", () => {
    assert.deepEqual(whoSigns({ saved: older, signIn: MINE, session: true }), { hand: "sign-in", account: older });
    assert.deepEqual(whoSigns({ saved: byKey, signIn: MINE, session: true }), { hand: "key", account: byKey });
    // Saved before the owner was written down: the sign-in, as the old panel did.
    const nameless = made(undefined);
    assert.deepEqual(whoSigns({ saved: nameless, signIn: MINE }), { hand: "sign-in", account: nameless });
    assert.deepEqual(whoSigns({ saved: nameless, signIn: null }), { hand: "key", account: nameless });
  });

  it("4: nothing names the account: the sign-in, and the account has to be worked out", () => {
    assert.deepEqual(whoSigns({ server: null, saved: null, signIn: MINE, session: true }), { hand: "sign-in", account: null });
    // A record without an account names nothing.
    assert.deepEqual(whoSigns({ server: {}, saved: { owner: OTHER }, signIn: MINE }), { hand: "sign-in", account: null });
  });

  it("5: signed in, the wallet of that sign-in not connected: connect once more, never a key box", () => {
    const server = signedIn(MINE);
    assert.deepEqual(whoSigns({ server, signIn: null, session: true }), { hand: "connect", account: server });
    assert.deepEqual(whoSigns({ saved: older, signIn: null, session: true }), { hand: "connect", account: older });
    assert.deepEqual(whoSigns({ signIn: null, session: true }), { hand: "connect", account: null });
  });

  it("6: made with another email or X: both are named, and no key is asked for", () => {
    const server = signedIn(OTHER);
    assert.deepEqual(whoSigns({ server, signIn: MINE, session: true }), { hand: "other-sign-in", account: server });
  });

  it("signed out, with nothing known: only a recovery key can say which account this is", () => {
    assert.deepEqual(whoSigns({ signIn: null }), { hand: "key", account: null });
  });

  it("a key is never asked for a permission made with email or X", () => {
    for (const owner of [MINE, OTHER]) for (const signIn of [null, MINE, OTHER]) for (const session of [true, false]) for (const slot of ["server", "saved"] as const) {
      assert.notEqual(whoSigns({ [slot]: signedIn(owner), signIn, session }).hand, "key");
    }
  });
});
