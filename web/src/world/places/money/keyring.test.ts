/** WHICH KEY IT IS, for every owner there is. Nobody whose sign-in is the key is asked for one, and what nobody read is never "none". */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Grant, SavedWallet } from "@/lib/session";
import { ringOf } from "./keyring";

const ME = "0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE", BOX = "0x7a1F2b9C4d5E6f708192A3b4C5d6E7f8091a2B3c", OTHER = "0x2222222222222222222222222222222222222222", KEY = `0x${"11".repeat(32)}`;
const signed = { smartAccount: BOX, owner: ME, chainId: 4663, binding: { version: "privy-did-owner-v1" } } as unknown as Grant, keyed = { smartAccount: BOX, owner: ME, chainId: 4663, demoOwnerPrivateKey: KEY } as unknown as Grant, bare = { smartAccount: BOX, owner: ME, chainId: 4663 } as unknown as Grant;
const saved = (over: Partial<SavedWallet> = {}): SavedWallet => ({ smartAccount: BOX, owner: ME, chainId: 4663, ownerKey: KEY, current: false, ...over }) as SavedWallet;
const ring = (over: Partial<Parameters<typeof ringOf>[0]>) => ringOf({ who: "own", phase: "ready", grant: null, known: null, saved: [], mine: ME, backedUp: true, desynced: false, ...over });

describe("which key", () => {
  it("the sign-in, where it made the account", () => { assert.deepEqual(ring({ grant: signed }), { kind: "sign-in", account: BOX }); assert.deepEqual(ring({ grant: signed, mine: ME.toLowerCase() }), { kind: "sign-in", account: BOX }); });
  it("another sign-in than the one that is here is named, and none is called wrong while nobody knows it yet", () => { assert.deepEqual(ring({ grant: signed, mine: OTHER }), { kind: "other-sign-in", account: BOX, owner: ME }); assert.equal(ring({ grant: signed, mine: null }).kind, "sign-in"); });
  it("a recovery key that lies here, and one that nobody has written down yet", () => { assert.deepEqual(ring({ grant: keyed }), { kind: "key-here", account: BOX, key: KEY }); assert.deepEqual(ring({ grant: keyed, backedUp: false }), { kind: "write-down", account: BOX }); });
  it("a key of a permission our service doesn't have is shown, and nobody is made to write it down first", () => assert.equal(ring({ grant: keyed, backedUp: false, desynced: true }).kind, "key-here"));
  it("a recovery key that is somewhere else, and one that lies among the saved wallets", () => { assert.deepEqual(ring({ grant: bare }), { kind: "key-elsewhere", account: BOX }); assert.deepEqual(ring({ grant: bare, saved: [saved({ smartAccount: BOX.toLowerCase() as `0x${string}` })] }), { kind: "key-here", account: BOX, key: KEY }); });
  it("a saved wallet of another account, or one without a key, is not the key of this one", () => { assert.equal(ring({ grant: bare, saved: [saved({ smartAccount: OTHER })] }).kind, "key-elsewhere"); assert.equal(ring({ grant: bare, saved: [saved({ ownerKey: undefined })] }).kind, "key-elsewhere"); });
  it("after a stop our service still says what opened it", () => { const known = { smartAccount: BOX, chainId: 4663, owner: ME, binding: { version: "privy-did-owner-v1" } }; assert.equal(ring({ who: "stopped", known }).kind, "sign-in"); assert.equal(ring({ who: "stopped", known: { ...known, binding: undefined } }).kind, "key-elsewhere"); });
  it("a stopped owner whose account nobody could name is not told that there is none", () => assert.equal(ring({ who: "stopped" }).kind, "unread"));
  it("no agent, no key; not read is not none", () => { assert.equal(ring({ who: "none" }).kind, "none"); assert.equal(ring({ who: "perps" }).kind, "none"); assert.equal(ring({ who: "unread" }).kind, "unread"); assert.equal(ring({ phase: "failed", grant: signed }).kind, "unread"); assert.equal(ring({ phase: "checking", grant: signed }).kind, "reading"); });
});
