/**
 * ONE OWNER, ONE ADDRESS, whichever way it is worked out: from a recovery key
 * (lib/session.ts previewOwnerAccount, which the restore form shows before
 * anything is signed) or from the wallet of a sign-in. If the two ever part,
 * a stopped owner is shown an empty account that is not theirs.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { privateKeyToAccount } from "viem/accounts";
import type { LocalAccount } from "viem";
import { chainForId } from "@merrymen/core";
import { derivingChain } from "@/lib/canonical-wall-fixture";
import { previewOwnerAccount } from "@/lib/session";
import { accountOfSigner } from "./account-of-signer";

const KEY = `0x${"42".repeat(32)}` as const;
const OTHER = `0x${"43".repeat(32)}` as const;
const chain = derivingChain();
beforeEach(() => { chain.state.down = false; chain.install(); });
afterEach(() => chain.restore());

/** A sign-in's wallet: an address, and a hand that must not be asked for anything here. */
const signIn = (key: `0x${string}`): LocalAccount => {
  const refuse = async () => { throw new Error("nothing may be signed to find an address"); };
  return { ...privateKeyToAccount(key), signMessage: refuse, signTypedData: refuse, signTransaction: refuse } as unknown as LocalAccount;
};

describe("the account a sign-in owns", () => {
  for (const wallet of ["spot", "perps"] as const) {
    for (const chainId of [4663, 46630]) {
      it(`${wallet} on ${chainId}: the address the recovery key gives`, async () => {
        assert.deepEqual(await accountOfSigner(signIn(KEY), chainId, wallet), await previewOwnerAccount(KEY, chainId, wallet));
      });
    }
  }

  it("is another account for another wallet, and for another owner", async () => {
    const spot = (await accountOfSigner(signIn(KEY), 4663, "spot")).smartAccount;
    assert.notEqual((await accountOfSigner(signIn(KEY), 4663, "perps")).smartAccount, spot);
    assert.notEqual((await accountOfSigner(signIn(OTHER), 4663, "spot")).smartAccount, spot);
  });

  it("a chain that cannot be reached is an error, never an address", async () => {
    chain.state.down = true;
    await assert.rejects(accountOfSigner(signIn(KEY), 4663, "spot"));
  });

  it("nor is the zero address one: it would be shown as an empty account", async () => {
    const answer = globalThis.fetch;
    globalThis.fetch = (async (...args: Parameters<typeof fetch>) =>
      new Response((await (await answer(...args)).text()).replace(/0x6ca7b806[0-9a-f]{64}/g, `0x6ca7b806${"0".repeat(64)}`))) as typeof fetch;
    await assert.rejects(accountOfSigner(signIn(KEY), 4663, "spot"), /that sign-in does not derive an account/);
  });

  it("asks the network it was told, and only reads", async () => {
    for (const chainId of [4663, 46630]) {
      const asked: string[] = [];
      const answer = globalThis.fetch;
      globalThis.fetch = (async (url: string, init?: RequestInit) => {
        asked.push(new URL(url).host, ...String(init?.body).match(/eth_\w+/g) ?? []);
        return answer(url, init);
      }) as typeof fetch;
      await accountOfSigner(signIn(KEY), chainId, "spot");
      globalThis.fetch = answer;
      assert.deepEqual([...new Set(asked.filter((a) => !a.startsWith("eth_")))], [new URL(chainForId(chainId).rpcUrls.default.http[0]).host]);
      for (const method of asked.filter((a) => a.startsWith("eth_"))) assert.match(method, /^eth_(call|chainId|getCode|getStorageAt)$/);
    }
  });
});
