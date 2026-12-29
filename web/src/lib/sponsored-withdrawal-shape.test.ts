import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encodeCallDataEpV07 } from "@zerodev/sdk";
import { concatHex, encodeFunctionData, erc20Abi, parseAbi, type Address, type Hex } from "viem";
import { CASH, MERRYMEN_TOKEN, STOCK_TOKENS } from "@merrymen/core";
import { sponsoredShape, worthPaying } from "./sponsored-withdrawal-shape";

const HOME = `0x${"11".repeat(20)}` as Address, LINKED = `0x${"22".repeat(20)}` as Address, THIEF = `0x${"66".repeat(20)}` as Address, SELF = `0x${"a1".repeat(20)}` as Address;
const USDG = CASH.USDG as Address, STOCK = STOCK_TOKENS[0]!.address as Address, OTHER = `0x${"0c".repeat(20)}` as Address;
const may = { to: new Set([HOME, LINKED]), coins: new Set([USDG, STOCK].map((a) => a.toLowerCase())) };
type Leg = { to: Address; value: bigint; data: Hex };
const send = (token: Address, to: Address, n = token === STOCK ? 10n ** 15n : 5_000_000n, value = 0n): Leg => ({ to: token, value, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [to, n] }) });
const ether = (to: Address, value = 7n): Leg => ({ to, value, data: "0x" });
const other = (abi: string, name: string, args: unknown[], to = USDG): Leg => ({ to, value: 0n, data: encodeFunctionData({ abi: parseAbi([abi]), functionName: name, args } as never) });
const seen = async (legs: Leg[]) => sponsoredShape(await encodeCallDataEpV07(legs), may);

describe("what the house pays the fee for", () => {
  it("one coin, several coins, and the ETH behind them, to one wallet of the owner's own", async () => {
    for (const legs of [[send(USDG, HOME)], [send(USDG, LINKED), send(STOCK, LINKED)], [send(USDG, HOME), ether(HOME)], [send(USDG, HOME), send(STOCK, HOME), ether(HOME)]])
      assert.deepEqual(await seen(legs), { ok: true, to: legs.length === 2 && legs[1]!.to === STOCK ? LINKED : HOME });
  });

  it("about a dollar is enough, in any one of them, and a little of another coin may go along", async () => {
    assert.equal((await seen([send(USDG, HOME, 1_000_000n), send(STOCK, HOME, 1n)])).ok, true);
    assert.deepEqual([worthPaying(USDG.toUpperCase().replace("0X", "0x"), 1_000_000n), worthPaying(STOCK, 10n ** 15n - 1n), worthPaying(MERRYMEN_TOKEN.address, 10n ** 20n), worthPaying(MERRYMEN_TOKEN.address, 10n ** 21n)], [true, false, false, true]);
  });

  const bad: [string, Leg[]][] = [
    ["somebody else's address", [send(USDG, THIEF)]],
    ["the account itself", [send(USDG, SELF)]],
    ["half of it to somebody else", [send(USDG, HOME), send(STOCK, THIEF)]],
    ["two wallets, both their own", [send(USDG, HOME), send(STOCK, LINKED)]],
    ["the ETH to somebody else", [send(USDG, HOME), ether(THIEF)]],
    ["the ETH to their other wallet", [send(USDG, HOME), ether(LINKED)]],
    ["ETH and nothing else", [ether(HOME)]],
    ["ETH in front", [ether(HOME), send(USDG, HOME)]],
    ["ETH twice", [send(USDG, HOME), ether(HOME), ether(HOME)]],
    ["ETH of nothing", [send(USDG, HOME), ether(HOME, 0n)]],
    ["nothing at all", [send(USDG, HOME, 0n)]],
    ["the same coin twice", [send(USDG, HOME), send(USDG, HOME)]],
    ["a coin nobody knows", [send(OTHER, HOME)]],
    ["a coin nobody knows beside one that is known", [send(USDG, HOME), send(OTHER, HOME)]],
    ["less than a dollar", [send(USDG, HOME, 999_999n)]],
    ["dust of two coins, and ETH behind it", [send(USDG, HOME, 1n), send(STOCK, HOME, 1n), ether(HOME, 10n ** 18n)]],
    ["a transfer that carries ETH", [send(USDG, HOME, 5_000_000n, 1n)]],
    ["an approval", [other("function approve(address,uint256)", "approve", [HOME, 5n])]],
    ["an approval behind a transfer", [send(USDG, HOME), other("function approve(address,uint256)", "approve", [THIEF, 5n])]],
    ["transferFrom", [other("function transferFrom(address,address,uint256)", "transferFrom", [SELF, HOME, 5n])]],
    ["a vault's own step", [other("function recover(address)", "recover", [USDG], OTHER)]],
    ["a call on the account itself", [send(USDG, HOME), other("function installModule(uint256,address,bytes)", "installModule", [1n, THIEF, "0x"], SELF)]],
    ["bytes behind the transfer", [{ ...send(USDG, HOME), data: concatHex([send(USDG, HOME).data, "0x00"]) }]],
    ["dirt in the address word", [{ ...send(USDG, HOME), data: send(USDG, HOME).data.replace(/^(0xa9059cbb)00/, "$101") as Hex }]],
    ["half a transfer", [{ ...send(USDG, HOME), data: send(USDG, HOME).data.slice(0, -2) as Hex }]],
    ["more than one operation holds", Array.from({ length: 65 }, () => send(USDG, HOME))],
  ];
  for (const [what, legs] of bad) it(`not for ${what}`, async () => assert.equal((await seen(legs)).ok, false));

  it("nor for the right transfer written in any other way: a tail, another mode, a wrapper, a delegate call, no call", async () => {
    const one = await encodeCallDataEpV07([send(USDG, HOME)]), two = await encodeCallDataEpV07([send(USDG, HOME), ether(HOME)]);
    // The mode is the first word behind the selector: call type, whether a failure is swallowed, and room for more.
    const mode = (d: Hex, i: number, b: string) => (d.slice(0, 10 + i * 2) + b + d.slice(12 + i * 2)) as Hex;
    const wrapped = concatHex(["0x8dd7712f", one]), delegate = mode(one, 0, "ff");
    for (const d of [concatHex([one, "0x00"]), concatHex([two, `0x${"00".repeat(32)}`]), mode(one, 1, "01"), mode(two, 1, "01"), mode(one, 31, "01"), wrapped, delegate, "0x", one.slice(0, 40) as Hex])
      assert.equal((await sponsoredShape(d as Hex, may)).ok, false, d.slice(0, 80));
  });
});
