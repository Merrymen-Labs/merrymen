/**
 * readAccountBalances had no tests at all, which is how it shipped the mirror
 * image of the bug positions.ts is careful about: a failed read collapsing into
 * a zero balance that is indistinguishable from an empty wallet.
 *
 * That zero is not harmless. It writes a ~0 equity row, and every last-minus-
 * first P&L reader takes the FIRST row as its baseline — so one RPC hiccup at
 * the wrong moment misreports the account's whole return, permanently.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { PublicClient } from "viem";
import { mainnetClient, readAccountBalances, readMarketSafety, setMainnetRpc } from "./snapshot";

const ACCT = "0x00000000000000000000000000000000000000a1" as const;
const USDG = 6n; // decimals, for readability below
const usdg = (v: number) => BigInt(Math.round(v * 10 ** Number(USDG)));

type CallResult = { status: "success"; result: bigint } | { status: "failure"; error: Error };
const good = (v: bigint): CallResult => ({ status: "success", result: v });
const bad = (): CallResult => ({ status: "failure", error: new Error("reverted") });

/** A viem-shaped client with just the three reads readAccountBalances makes. */
function client(opts: {
  eth?: bigint | "throw";
  multi?: CallResult[] | "throw";
  convert?: bigint | "throw";
}): PublicClient {
  return {
    async getBalance() {
      if (opts.eth === "throw") throw new Error("rpc down");
      return opts.eth ?? 0n;
    },
    async multicall() {
      if (opts.multi === "throw") throw new Error("rpc down");
      return opts.multi ?? [good(0n), good(0n)];
    },
    async readContract() {
      if (opts.convert === "throw") throw new Error("rpc down");
      return opts.convert ?? 0n;
    },
  } as unknown as PublicClient;
}

describe("readAccountBalances — an unknown is never a zero", () => {
  it("a clean read reports every figure and no gaps", async () => {
    const b = await readAccountBalances(
      client({ eth: 5n, multi: [good(usdg(250)), good(0n)] }),
      ACCT,
    );
    assert.equal(b.cashUsdg, usdg(250));
    assert.equal(b.vaultUsdg, 0n);
    assert.equal(b.ethWei, 5n);
    assert.deepEqual(b.unread, []);
  });

  it("a totally failed multicall reports BOTH balances unread, not zero", async () => {
    const b = await readAccountBalances(client({ eth: 1n, multi: "throw" }), ACCT);
    assert.deepEqual(b.unread, ["cash", "vault"]);
  });

  it("a reverted cash call is unread even though the vault answered", async () => {
    const b = await readAccountBalances(client({ multi: [bad(), good(0n)] }), ACCT);
    assert.deepEqual(b.unread, ["cash"]);
  });

  it("holding shares we cannot convert marks the vault unread — the worst zero of the three", async () => {
    // Shares read fine, so the old code took the convertToAssets catch(() => 0n)
    // and silently erased the entire vault leg from equity.
    const b = await readAccountBalances(
      client({ multi: [good(usdg(10)), good(999n)], convert: "throw" }),
      ACCT,
    );
    assert.equal(b.cashUsdg, usdg(10));
    assert.deepEqual(b.unread, ["vault"]);
  });

  it("zero shares needs no conversion and is a real answer, not a gap", async () => {
    const b = await readAccountBalances(client({ multi: [good(usdg(10)), good(0n)] }), ACCT);
    assert.equal(b.vaultUsdg, 0n);
    assert.deepEqual(b.unread, []);
  });

  it("a failed ETH read is reported too — gas is spent from it", async () => {
    const b = await readAccountBalances(client({ eth: "throw" }), ACCT);
    assert.deepEqual(b.unread, ["eth"]);
  });
});

describe("only the prices of stocks are missing — and nothing else is", () => {
  const market = async (o: { block?: "no" | "old"; paused?: "no" | "each"; feeds?: "no" | "each" }) => {
    setMainnetRpc();
    Object.assign(mainnetClient(), {
      getBlock: async () => { if (o.block === "no") throw new Error("429"); return { number: 7n, timestamp: BigInt(Math.floor(Date.now() / 1000) - (o.block === "old" ? 500 : 1)) }; },
      multicall: async ({ contracts }: { contracts: { functionName: string }[] }) => {
        const feeds = contracts[0]!.functionName === "latestRoundData";
        if (feeds ? o.feeds === "no" : o.paused === "no") throw new Error("429");
        if (feeds && o.feeds === "each") return contracts.map(() => ({ status: "failure", error: new Error("429") }));
        if (!feeds && o.paused === "each") return contracts.map(() => ({ status: "failure", error: new Error("429") }));
        return contracts.map(() => ({ status: "success", result: feeds ? [1n, 100n, 0n, BigInt(Math.floor(Date.now() / 1000)), 1n] : false }));
      },
    });
    const m = await readMarketSafety();
    setMainnetRpc();
    return [m.unreadable, m.onlyStockPricesMissing];
  };
  it("says so when every feed failed and the chain, the pauses and the blocks were read", async () => {
    assert.deepEqual(await market({ feeds: "no" }), [true, true]);
    assert.deepEqual(await market({ feeds: "each" }), [true, true]);
  });
  it("and for no other reason to stand still", async () => {
    assert.deepEqual(await market({}), [false, false]);
    assert.deepEqual(await market({ block: "no", feeds: "no" }), [true, false]);
    assert.deepEqual(await market({ paused: "no", feeds: "no" }), [true, false]);
    assert.deepEqual(await market({ paused: "each", feeds: "each" }), [true, false], "a node that refuses every call");
    assert.deepEqual(await market({ block: "old", feeds: "no" }), [true, false], "the chain has stopped");
    assert.deepEqual(await market({ block: "old" }), [false, false]);
  });
});
