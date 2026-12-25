import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { describe, it } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { AccountState } from "@/terminal/account-state";
import { knownAccount, whoSigns, type KnownAccount } from "./who-signs";

const MINE = `0x${"aB".repeat(20)}`, OTHER = `0x${"cd".repeat(20)}`, KEYED = `0x${"ef".repeat(20)}`;
const made = (owner: string | undefined, version?: string, smartAccount = `0x${"11".repeat(20)}`): KnownAccount =>
  ({ smartAccount, chainId: 4663, ...(owner ? { owner } : {}), ...(version ? { binding: { version } } : {}) });
const signedIn = (owner: string) => made(owner, "privy-did-owner-v1");
const byKey = made(KEYED, "legacy-wallet-owner-v1");
const older = made(MINE, "privy-did-owner-v1", `0x${"22".repeat(20)}`);

describe("which account the server names", () => {
  const says = (status: object): AccountState => ({ session: { hosted: true, address: MINE }, status: status as AccountState["status"] });

  it("the permission in force; after a stop the account that had the last one", () => {
    const grant = signedIn(MINE);
    assert.equal(knownAccount(says({ exists: true, grant })), grant);
    assert.equal(knownAccount(says({ exists: false, stored: true, last: older })), older);
    // One that is in force is the one to ask, whatever was there before it.
    assert.equal(knownAccount(says({ exists: true, grant, last: byKey })), grant);
  });

  it("nobody could name one: null, also before the account was read", () => {
    for (const account of [null, undefined, says({ exists: false }), says({ exists: false, stored: true })]) assert.equal(knownAccount(account), null);
  });

  it("stopped, in a new browser: the sign-in signs for the account it had, or its recovery key is asked for", () => {
    const hand = (last: KnownAccount, signIn: string | null = MINE) => whoSigns({ server: knownAccount(says({ exists: false, last })), saved: null, signIn, session: true });
    assert.deepEqual(hand(older), { hand: "sign-in", account: older });
    assert.deepEqual(hand(made(KEYED)), { hand: "key", account: made(KEYED) });
    assert.deepEqual(hand(older, null), { hand: "connect", account: older });
  });
});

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

describe("the old page for taking money out", () => {
  it("is handed the account the server names, also the one a stopped agent had", () => {
    const seen: (KnownAccount | null | undefined)[] = [], loader = Module as unknown as { _load: (id: string, ...rest: unknown[]) => unknown }, load = loader._load, all = globalThis as unknown as { React?: typeof React }, was = all.React;
    all.React = React;
    loader._load = function (this: unknown, id: string, ...rest: unknown[]) { return id === "@/components/RecoverPanel" ? { RecoverPanel: ({ server }: { server?: KnownAccount | null }) => { seen.push(server); return null; } } : load.call(this, id, ...rest); };
    try {
      const { FundingPanel } = createRequire(import.meta.url)("../../terminal/HostedControls") as typeof import("../../terminal/HostedControls");
      const grant = { ...signedIn(MINE), caps: { perTradeUsdg: 10, dailyUsdg: 50 } };
      for (const status of [{ exists: false, stored: true, last: older }, { exists: true, grant }, { exists: false }]) renderToStaticMarkup(React.createElement(FundingPanel, { mode: "withdraw", account: { session: { hosted: true, address: MINE }, status: status as AccountState["status"] }, onClose() {} }));
      assert.deepEqual(seen, [older, grant, null]);
    } finally { loader._load = load; all.React = was; }
  });
});
