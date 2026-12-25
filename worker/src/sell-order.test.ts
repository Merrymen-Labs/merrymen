import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { saleOf } from "./sell-order";

const held = { rawBalance: 1_000n, valueUsdg: 40_000_000n };

describe("how much an owner's sale sells, and from where", () => {
  it("a part is sized by the book's worth, and more than there is means all of it", () => {
    assert.deepEqual(saleOf(10_000_000n, held, 0n), { sellAmountRaw: 250n, notionalUsdg: 10_000_000n, from: "account", all: false, restUsdg: 0n });
    for (const want of [40_000_000n, 90_000_000n]) assert.deepEqual(saleOf(want, held, 0n), { sellAmountRaw: 1_000n, notionalUsdg: 40_000_000n, from: "account", all: true, restUsdg: 0n });
  });

  it("WHAT LIES IN THE VAULT GOES FIRST, and never more than lies there", () => {
    assert.deepEqual(saleOf(90_000_000n, held, 600n), { sellAmountRaw: 600n, notionalUsdg: 24_000_000n, from: "vault", all: true, restUsdg: 16_000_000n });
    assert.deepEqual(saleOf(12_000_000n, held, 600n), { sellAmountRaw: 300n, notionalUsdg: 12_000_000n, from: "vault", all: false, restUsdg: 0n });
    assert.deepEqual(saleOf(90_000_000n, held, 1_000n), { sellAmountRaw: 1_000n, notionalUsdg: 40_000_000n, from: "vault", all: true, restUsdg: 0n });
    // The book's row is the last tick's: a vault that holds more by now sells what the row knows of.
    assert.equal(saleOf(90_000_000n, held, 5_000n)!.sellAmountRaw, 1_000n);
  });

  it("the vault's part is not all of it while the rest lies in the account, and the owner is told what is still held", () => {
    const code = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
    // The worker's own sentence, cut out of index.ts and run.
    const from = code.indexOf("    const off = Math.abs(actual - asked)");
    const src = code.slice(from, code.indexOf("    if (!outcome)", from));
    const note = new Function("asked", "actual", "rest", `${src}\nreturn note;`) as (a: number, b: number, c: number) => string;
    const two = saleOf(33_000_000n, { rawBalance: 30n, valueUsdg: 30_000_000n }, 10n)!;
    assert.deepEqual([two.sellAmountRaw, two.notionalUsdg, two.restUsdg], [10n, 10_000_000n, 20_000_000n]);
    const said = note(33, 10, Number(two.restUsdg) / 1e6);
    assert.doesNotMatch(said, /all of it/);
    assert.match(said, /about 20\.00 USDG of it is still held\. Ask again to sell that/);
    const one = saleOf(33_000_000n, { rawBalance: 30n, valueUsdg: 30_000_000n }, 30n)!;
    assert.equal(one.restUsdg, 0n);
    assert.match(note(33, 30, 0), /that was all of it — less than the 33\.00/);
    // A coin without a price is counted in both places too, or its vault's part would again be "all of it".
    assert.match(code, /const raw = vaultRaw \+ await active\.client\s*\.readContract\(\{ address: token, abi: erc20Abi, functionName: "balanceOf"/);
  });

  it("nothing held is nothing to sell, and a coin worth nothing is not divided by its worth", () => {
    assert.equal(saleOf(1n, { rawBalance: 0n, valueUsdg: 0n }, 0n), null);
    assert.deepEqual(saleOf(5n, { rawBalance: 7n, valueUsdg: 0n }, 0n), { sellAmountRaw: 7n, notionalUsdg: 0n, from: "account", all: true, restUsdg: 0n });
  });

  it("the order asks for the vault and for the coin without a price before it says there is none", () => {
    const code = readFileSync(new URL("./index.ts", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    const order = code.slice(code.indexOf("async function submitChatTrade("), code.indexOf("async function submitChatTransfer("));
    assert.match(order, /vault = vaultOf\(token\);\s*const pos = readPositionRaw\(active\.agentId, named, usdg\) \?\? \(await unpricedHolding\(named, token, vault\?\.raw \?\? 0n, want\)\);\s*const sale = pos && saleOf\(want, pos, vault\?\.raw \?\? 0n\);/);
    assert.match(order, /\.\.\.\(vault \? \{ target: vault\.address, custody: "trencher" as const \} : \{ target: router \}\),\s*sellToken: token,/);
    // The very route the strategy's own exits take.
    assert.match(code, /mode === "live" && autoTrenchBalances\.get\(t\.address\.toLowerCase\(\)\) \? \{custodyVault:autoTrench!\.custody\.vault/);
  });
});
