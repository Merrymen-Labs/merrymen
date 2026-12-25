import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { saleOf } from "./sell-order";

const held = { rawBalance: 1_000n, valueUsdg: 40_000_000n };

describe("how much an owner's sale sells, and from where", () => {
  it("a part is sized by the book's worth, and more than there is means all of it", () => {
    assert.deepEqual(saleOf(10_000_000n, held, 0n), { sellAmountRaw: 250n, notionalUsdg: 10_000_000n, from: "account", all: false });
    for (const want of [40_000_000n, 90_000_000n]) assert.deepEqual(saleOf(want, held, 0n), { sellAmountRaw: 1_000n, notionalUsdg: 40_000_000n, from: "account", all: true });
  });

  it("WHAT LIES IN THE VAULT GOES FIRST, and never more than lies there", () => {
    assert.deepEqual(saleOf(90_000_000n, held, 600n), { sellAmountRaw: 600n, notionalUsdg: 24_000_000n, from: "vault", all: true });
    assert.deepEqual(saleOf(12_000_000n, held, 600n), { sellAmountRaw: 300n, notionalUsdg: 12_000_000n, from: "vault", all: false });
    assert.deepEqual(saleOf(90_000_000n, held, 1_000n), { sellAmountRaw: 1_000n, notionalUsdg: 40_000_000n, from: "vault", all: true });
    // The book's row is the last tick's: a vault that holds more by now sells what the row knows of.
    assert.equal(saleOf(90_000_000n, held, 5_000n)!.sellAmountRaw, 1_000n);
  });

  it("nothing held is nothing to sell, and a coin worth nothing is not divided by its worth", () => {
    assert.equal(saleOf(1n, { rawBalance: 0n, valueUsdg: 0n }, 0n), null);
    assert.deepEqual(saleOf(5n, { rawBalance: 7n, valueUsdg: 0n }, 0n), { sellAmountRaw: 7n, notionalUsdg: 0n, from: "account", all: true });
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
