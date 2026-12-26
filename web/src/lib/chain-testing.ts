/**
 * A CHAIN FOR TESTS. It knows the coins a test tells it about and answers the
 * way a node does. It stands where `fetch` is, so nothing leaves this machine.
 * Not imported by production code.
 */
import { mock } from "node:test";
import { encodeFunctionResult, erc20Abi, toFunctionSelector } from "viem";

const SYMBOL = toFunctionSelector("symbol()");
const DECIMALS = toFunctionSelector("decimals()");

export interface FakeChain {
  /** What each coin's contract says, by its address in lower case. At any other address there is no contract. */
  coins: Map<string, { symbol: string; decimals: number }>;
  /** Every request, and every coin asked about: once for its ticker, once for its decimals. */
  asked: { requests: number; coins: string[] };
  /** What every request gets instead of an answer. */
  trouble: (() => Promise<Response>) | null;
  reset(): void;
}

export function fakeChain(): FakeChain {
  const chain: FakeChain = {
    coins: new Map(),
    asked: { requests: 0, coins: [] },
    trouble: null,
    reset() {
      chain.coins.clear();
      chain.asked = { requests: 0, coins: [] };
      chain.trouble = null;
    },
  };
  mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    const calls = JSON.parse(String(init.body)) as Array<{ id: number; method: string; params: [{ to: string; data: string }] }>;
    chain.asked.requests += 1;
    chain.asked.coins.push(...calls.map((c) => c.params[0].to.toLowerCase()));
    if (chain.trouble) return chain.trouble();
    return Response.json(calls.map((c) => ({ jsonrpc: "2.0", id: c.id, result: answer(c.params[0]) })));
  });
  const answer = ({ to, data }: { to: string; data: string }) => {
    const coin = chain.coins.get(to.toLowerCase());
    if (coin && data === SYMBOL) return encodeFunctionResult({ abi: erc20Abi, functionName: "symbol", result: coin.symbol });
    if (coin && data === DECIMALS) return encodeFunctionResult({ abi: erc20Abi, functionName: "decimals", result: coin.decimals });
    return "0x";
  };
  return chain;
}
