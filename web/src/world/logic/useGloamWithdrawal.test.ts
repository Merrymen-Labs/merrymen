/**
 * What a new drawing of the private withdrawal leans on: one word for what is
 * on the table, and which press is dead when. The money itself, that a lost
 * answer never makes a second payment, is held through the old drawing in
 * terminal/gloam-withdrawal.test.ts and in lib/gloam-withdrawal.test.ts.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act, createElement } from "react";
import type { Address, Hex, LocalAccount } from "viem";
import type { GloamWithdrawalRecord } from "@/lib/gloam-withdrawal";
import type * as WithdrawalClient from "@/lib/gloam-withdrawal-client";
import type { PrivyOwner } from "@/terminal/usePrivyOwner";
import { testDom } from "@/terminal/test-dom";
import { gloamWallet, useGloamWithdrawal } from "./useGloamWithdrawal";

const ACCOUNT = "0x1111111111111111111111111111111111111111" as Address;
const HASH = `0x${"ab".repeat(32)}` as Hex;
const OWNER: PrivyOwner = { account: { address: "0x2222222222222222222222222222222222222222", type: "local" } as unknown as LocalAccount, did: "did:privy:test" };

const record = (state: GloamWithdrawalRecord["state"], amount = "17250000"): GloamWithdrawalRecord => ({
  version: 1, account: ACCOUNT, chainId: 4663, amount, receiveTag: "gloamr1.test", commitment: `0x${"cd".repeat(32)}`, memo: "0x00",
  hash: HASH, state, createdAt: "2026-12-25T00:00:00.000Z", ...(state === "confirmed" ? { transactionHash: `0x${"ef".repeat(32)}` as Hex } : {}),
  operation: { sender: ACCOUNT, nonce: "0x0", callData: "0x", signature: "0x01", callGasLimit: "0x186a0", verificationGasLimit: "0x186a0",
    preVerificationGas: "0x186a0", maxFeePerGas: "0x3b9aca00", maxPriorityFeePerGas: "0x3b9aca00" },
});

let ui: ReturnType<typeof testDom>;
let calls: string[];
let saved: GloamWithdrawalRecord | null;
let unreadable: boolean;
let lose: boolean;
const api = {
  loadGloamWithdrawal: () => { if (unreadable) throw new Error("The saved withdrawal could not be read."); return saved; },
  prepareGloamWithdrawal: async (_w: unknown, tag: string, amount: string) => { calls.push(`prepare ${amount} to ${tag}`); return (saved = record("prepared")); },
  approveGloamWithdrawal: async (_w: unknown, hash: Hex) => {
    calls.push(`approve ${hash.slice(0, 6)} while ${saved!.state}`);
    if (lose) { lose = false; saved = record("signed"); throw new Error("The connection was lost."); }
    return (saved = record("confirmed"));
  },
  clearGloamWithdrawal: async () => { calls.push("clear"); saved = null; },
} as unknown as typeof WithdrawalClient;
const client = async () => api;

beforeEach(() => { ui = testDom(); calls = []; saved = null; unreadable = false; lose = false; });
afterEach(async () => { await ui.close(); });

async function open(signedIn = true) {
  const seen: { api: ReturnType<typeof useGloamWithdrawal> | null } = { api: null };
  const wallet = gloamWallet({ account: ACCOUNT, chainId: 4663, privyOwner: signedIn ? OWNER : null });
  function Probe() { seen.api = useGloamWithdrawal({ wallet, client }); return null; }
  await ui.render(createElement(Probe));
  await act(async () => {});
  return () => seen.api!;
}
const press = (what: () => void) => act(async () => { what(); });

describe("a private withdrawal, one word at a time", () => {
  it("closed, the form, the review, a lost answer, the same payment checked, and only then a new one", async () => {
    const now = await open();
    assert.equal(now().phase, "closed");
    await press(() => now().setOpen(true));
    assert.equal(now().phase, "form");
    await press(() => { now().setAmount("17.25"); now().setReceiveTag("gloamr1.test"); });
    await press(() => now().review());
    assert.equal(now().phase, "prepared");
    assert.equal(now().amountUsdg, "17.25");
    assert.equal(now().maxFeeEth, "0.0003");
    assert.equal(now().transactionUrl, null);
    assert.equal(now().approveBlocked, true, "not before the box");
    await press(() => now().setConfirmed(true));
    assert.equal(now().approveBlocked, false);

    lose = true;
    await press(() => now().approve());
    assert.equal(now().phase, "signed");
    assert.match(now().error, /connection was lost/);
    assert.equal(now().checkBlocked, false);
    await press(() => now().approve());
    assert.equal(now().phase, "confirmed");
    assert.equal(now().transactionUrl, `https://robin.etherscan.io/tx/0x${"ef".repeat(32)}`);
    await press(() => now().clear());
    assert.equal(now().phase, "form");
    assert.deepEqual(calls, ["prepare 17.25 to gloamr1.test", "approve 0xabab while prepared", "approve 0xabab while signed", "clear"]);
  });

  it("a saved one opens itself, and still wants the box ticked again", async () => {
    saved = record("prepared");
    const now = await open();
    assert.equal(now().phase, "prepared");
    assert.equal(now().approveBlocked, true);
  });

  it("a saved one that cannot be read is not the same as none", async () => {
    unreadable = true;
    const now = await open();
    assert.equal(now().phase, "closed");
    assert.match(now().error, /could not be read/, "said even while closed, so a drawing can open it");
    await press(() => now().setOpen(true));
    assert.equal(now().phase, "unreadable");
  });

  it("without a hand to sign nothing can be prepared or sent, but a finished one can be put away", async () => {
    const now = await open(false);
    await press(() => now().setOpen(true));
    assert.equal(now().hasSigner, false);
    assert.equal(now().reviewBlocked, true);
    assert.equal(now().checkBlocked, true);
    assert.equal(now().clearBlocked, false);
  });
});

describe("whose hand signs it", () => {
  it("the recovery key when there is one, else the connected sign-in, else nobody", () => {
    const key = "0x01" as `0x${string}`;
    assert.deepEqual(gloamWallet({ account: ACCOUNT, chainId: 4663, ownerKey: key, privyOwner: OWNER }), { smartAccount: ACCOUNT, chainId: 4663, ownerKey: key });
    assert.deepEqual(gloamWallet({ account: ACCOUNT, chainId: 4663, privyOwner: OWNER }), { smartAccount: ACCOUNT, chainId: 4663, ownerAccount: OWNER.account });
    assert.equal(gloamWallet({ account: ACCOUNT, chainId: 4663, privyOwner: null }).ownerAccount, undefined);
  });
});
