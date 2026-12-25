/**
 * A BALANCE IS A NUMBER THE CHAIN SAID, OR NOTHING. The reader is run against a
 * network that answers, refuses, or knows no such token.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { robinhoodChain, robinhoodTestnet } from "@merrymen/core";
import { readBalances } from "./read-funding";

const account = `0x${"1".repeat(40)}` as const;
const word = (n: bigint) => `0x${n.toString(16).padStart(64, "0")}`;
const real = globalThis.fetch;
/** What each call is answered with: a result, or how it is refused. */
let answers: Record<string, string | { status: number } | { error: { code: number; message: string } }>;
let asked: string[];

beforeEach(() => {
  asked = [];
  answers = { eth_getBalance: "0x38d7ea4c68000", eth_call: word(71_580_000n) };
  globalThis.fetch = async (url, init) => {
    const { id, method } = JSON.parse(String(init?.body)) as { id: number; method: string };
    asked.push(`${new URL(String(url)).host} ${method}`);
    const answer = answers[method]!;
    if (typeof answer !== "string" && "status" in answer) return new Response("no", { status: answer.status });
    return Response.json({ jsonrpc: "2.0", id, ...(typeof answer === "string" ? { result: answer } : answer) });
  };
});
afterEach(() => { globalThis.fetch = real; });

describe("what an account holds", () => {
  for (const chain of [robinhoodChain, robinhoodTestnet]) {
    it(`is what ${chain.name} says, asked there and nowhere else`, async () => {
      assert.deepEqual(await readBalances(account, chain.id), { gasWei: 1_000_000_000_000_000n, usdgUnits: 71_580_000n, usdg: 71.58 });
      const host = new URL(chain.rpcUrls.default.http[0]!).host;
      assert.deepEqual(asked.sort(), [`${host} eth_call`, `${host} eth_getBalance`]);
    });

    it(`is unknown on ${chain.name} when either half was not answered`, async () => {
      for (const call of ["eth_getBalance", "eth_call"]) for (const refusal of [{ status: 404 }, { error: { code: -32000, message: "no" } }, { error: { code: 3, message: "execution reverted" } }]) {
        const was = answers[call]!;
        answers[call] = refusal;
        await assert.rejects(readBalances(account, chain.id), () => true, `${call} ${JSON.stringify(refusal)}`);
        answers[call] = was;
      }
    });
  }

  it("is nothing where the chain says nothing is there", async () => {
    answers = { eth_getBalance: "0x0", eth_call: word(0n) };
    assert.deepEqual(await readBalances(account, robinhoodChain.id), { gasWei: 0n, usdgUnits: 0n, usdg: 0 });
  });

  it("has no USDG on the practice network, where there is none; on the real one a missing token is no answer", async () => {
    answers.eth_call = "0x";
    assert.deepEqual(await readBalances(account, robinhoodTestnet.id), { gasWei: 1_000_000_000_000_000n, usdgUnits: 0n, usdg: 0 });
    await assert.rejects(readBalances(account, robinhoodChain.id));
  });

  it("is not looked up on a network this app does not run on", async () => {
    await assert.rejects(readBalances(account, 99901));
    assert.deepEqual(asked, []);
  });
});
