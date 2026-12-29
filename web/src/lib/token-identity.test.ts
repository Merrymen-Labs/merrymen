/** What a coin calls itself, asked of a chain that the test plays. */
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { isValidCustomToken } from "@merrymen/core";
import { fakeChain } from "./chain-testing";
import { identityIsKnown, identityOf, MOST_KEPT } from "./token-identity";

type Address = `0x${string}`;
const chain = fakeChain();
beforeEach(() => chain.reset());

let made = 0;
function coin(symbol: string, decimals = 18): Address {
  made += 1;
  const address: Address = `0xc0${made.toString(16).padStart(38, "0")}`;
  chain.coins.set(address, { symbol, decimals });
  return address;
}

test("its ticker and its decimals come from its own contract, in one request and only once", async () => {
  const pepe = coin("PEPE", 9);
  assert.equal(identityIsKnown(pepe), false);
  assert.deepEqual(await identityOf(pepe), { symbol: "PEPE", decimals: 9 });
  assert.deepEqual(chain.asked, { requests: 1, coins: [pepe, pepe] });
  const loud = pepe.toUpperCase().replace("0X", "0x") as Address;
  assert.equal(identityIsKnown(loud), true);
  assert.deepEqual(await identityOf(loud), { symbol: "PEPE", decimals: 9 });
  assert.equal(chain.asked.requests, 1, "however its address is written");
});

test("what it says is cut down to what the list of own coins takes", async () => {
  for (const [says, kept] of [["$PEPE", "PEPE"], ["PE PE\n", "PEPE"], ["A".repeat(40), "A".repeat(16)], ["<b>x</b>", "bxb"], ["USD\u20ae0", "USD0"], ["a.b-c_d", "a.b-c_d"]] as const) {
    const address = coin(says, 0);
    const is = await identityOf(address);
    assert.deepEqual(is, { symbol: kept, decimals: 0 });
    assert.equal(isValidCustomToken({ ...is, address }), true, kept);
  }
});

test("a contract that says nothing the list could take has no name, and is asked once", async () => {
  for (const [says, decimals] of [["", 18], ["\u{1f48e}", 18], ["PEPE", 37], ["PEPE", 255]] as const) {
    const address = coin(says, decimals);
    assert.equal(await identityOf(address), null);
    assert.equal(identityIsKnown(address), true);
    const { requests } = chain.asked;
    assert.equal(await identityOf(address), null);
    assert.equal(chain.asked.requests, requests);
  }
  assert.deepEqual(await identityOf(coin("PEPE", 36)), { symbol: "PEPE", decimals: 36 }, "the most the list takes");
});

test("a read that failed says nothing about the coin: the next one who asks gets its name", async () => {
  const address = coin("PEPE");
  for (const trouble of [
    async () => new Response("slow down", { status: 429 }),
    async () => { throw new Error("no way out of here"); },
    async () => new Response("<html>back soon</html>"),
  ]) {
    chain.trouble = trouble;
    assert.equal(await identityOf(address), null);
    assert.equal(identityIsKnown(address), false);
  }
  chain.reset();
  assert.equal(await identityOf(address), null, "no contract answered");
  assert.equal(identityIsKnown(address), false);
  chain.coins.set(address, { symbol: "PEPE", decimals: 18 });
  assert.deepEqual(await identityOf(address), { symbol: "PEPE", decimals: 18 });
});

test("there is an end to what is kept, and the one kept longest goes first", async () => {
  const [first, second] = [coin("FIRST"), coin("SECOND")];
  await identityOf(first);
  await identityOf(second);
  await Promise.all(Array.from({ length: MOST_KEPT - 2 }, () => identityOf(coin("MORE"))));
  assert.equal(identityIsKnown(first), true);
  await identityOf(coin("ONE.MORE"));
  assert.deepEqual([identityIsKnown(first), identityIsKnown(second)], [false, true]);
  assert.deepEqual(await identityOf(first), { symbol: "FIRST", decimals: 18 }, "and is read again when somebody asks");
});
