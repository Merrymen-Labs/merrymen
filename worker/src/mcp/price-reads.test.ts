/**
 * THE CONNECTOR'S PRICES WHILE THE HOUSE RPC WILL NOT SERVE.
 *
 * The configured endpoint's monthly quota has run out for weeks at a time. The
 * agents' own reads move to the chain's public endpoint when it does
 * (rpc-failover.ts); the backtests and price alerts had a plain transport of
 * their own and did not, so every oracle backtest would have ended "could not
 * be read" and no price alert would ever have had a price.
 *
 * Both real readers, against a stubbed house endpoint that is out of quota and
 * a stubbed public one that answers. Nothing here reaches a network.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { createPublicClient, decodeFunctionData, encodeFunctionResult, multicall3Abi } from "viem";

process.env.MERRYMEN_HOME = mkdtempSync(path.join(tmpdir(), "merrymen-mcp-prices-"));
delete process.env.MERRYMEN_FLEET_HOME;

const { CHAINLINK_ABI, STOCK_TOKENS, robinhoodChain } = await import("../../../packages/core/src/index");
const { chainRead, resetGovernorForTest, resetRpcMetersForTest } = await import("../rpc-meter");
const { oracleFeedReader } = await import("./jobs");
const { chainlinkPriceReader } = await import("./notify");

const HOUSE = "http://127.0.0.1:9/v2/HOUSE-KEY";
const PUBLIC = new URL(robinhoodChain.rpcUrls.default.http[0]).href;
const NVDA = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!;
const FEED = NVDA.chainlinkFeed!;
const PHASE = 3n << 64n;
const LATEST = 500n;
const START = 1_790_000_000;

const asked: string[] = [];
let houseServes = false;
const realFetch = globalThis.fetch;
const realWarn = console.warn;

/** What the feed answers: rounds an hour apart, one dollar more each, 8 decimals. */
function feedCall(data: `0x${string}`): `0x${string}` {
  const { functionName, args } = decodeFunctionData({ abi: CHAINLINK_ABI, data });
  if (functionName === "decimals") return encodeFunctionResult({ abi: CHAINLINK_ABI, functionName, result: 8 });
  const id = functionName === "getRoundData" ? (args as readonly [bigint])[0] : PHASE | LATEST;
  const n = id & ((1n << 64n) - 1n);
  const at = BigInt(START) + n * 3600n;
  return encodeFunctionResult({ abi: CHAINLINK_ABI, functionName, result: [id, (100n + n) * 100_000_000n, at, at, id] } as never);
}

function answer(body: string): Response {
  const parsed = JSON.parse(body) as unknown;
  const one = (c: { id: number; method: string; params: [{ to: string; data: `0x${string}` }] }) => {
    assert.equal(c.method, "eth_call");
    const { to, data } = c.params[0];
    if (to.toLowerCase() === FEED.toLowerCase()) return { jsonrpc: "2.0", id: c.id, result: feedCall(data) };
    assert.equal(to.toLowerCase(), robinhoodChain.contracts!.multicall3!.address.toLowerCase());
    const { args } = decodeFunctionData({ abi: multicall3Abi, data });
    const result = (args as unknown as [ReadonlyArray<{ target: string; callData: `0x${string}` }>])[0].map((x) => ({ success: true, returnData: feedCall(x.callData) }));
    return { jsonrpc: "2.0", id: c.id, result: encodeFunctionResult({ abi: multicall3Abi, functionName: "aggregate3", result }) };
  };
  return new Response(JSON.stringify(Array.isArray(parsed) ? parsed.map(one) : one(parsed as never)), { headers: { "content-type": "application/json" } });
}

before(() => {
  console.warn = () => {};
  globalThis.fetch = (async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    asked.push(url);
    if (url === HOUSE && !houseServes) {
      return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: 429, message: "Monthly capacity limit exceeded." } }), { status: 429, headers: { "content-type": "application/json" } });
    }
    if (url === HOUSE || url === PUBLIC) return answer(String(init?.body));
    throw new Error(`a price read went to ${new URL(url).host}`);
  }) as typeof fetch;
});
after(() => { globalThis.fetch = realFetch; console.warn = realWarn; });
beforeEach(() => { asked.length = 0; houseServes = false; resetGovernorForTest(); resetRpcMetersForTest(); });

test("a backtest's oracle history is read from the chain's public endpoint when the house one is out of quota", async () => {
  const h = await oracleFeedReader(HOUSE)(FEED);
  assert.equal(h.read, true, "read, not 'could not be read just now'");
  assert.equal(h.points.length, 400, "the whole walk, through Multicall3");
  assert.deepEqual(h.points.at(-1), { at: START + 500 * 3600, px: 600 });
  assert.ok(asked.includes(HOUSE) && asked.includes(PUBLIC));
  assert.equal(asked.filter((u) => u === HOUSE).length, 1, "the endpoint that refused is not asked again");
});

test("a price alert's price is too, and while the house endpoint serves it is the only one asked", async () => {
  const reader = () => chainlinkPriceReader(createPublicClient({ chain: robinhoodChain, transport: chainRead(HOUSE, "mcp") }) as never);
  const token = NVDA.address as `0x${string}`;
  assert.deepEqual(await reader()(token), { priceUsd: 600, updatedAt: START + 500 * 3600 });
  assert.ok(asked.includes(PUBLIC));

  resetGovernorForTest();
  asked.length = 0;
  houseServes = true;
  assert.deepEqual(await reader()(token), { priceUsd: 600, updatedAt: START + 500 * 3600 });
  assert.deepEqual([...new Set(asked)], [HOUSE]);
});

test("the background pass builds both of its readers on that transport, and neither on a plain one", () => {
  const src = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
  assert.match(src("./background.ts"), /chainlinkPriceReader\(createPublicClient\(\{ chain: robinhoodChain, transport: chainRead\(o\.rpcUrl, "mcp"\) \}\)/);
  assert.match(src("./background.ts"), /const readFeed = oracleFeedReader\(o\.rpcUrl\);/);
  for (const f of ["./background.ts", "./jobs.ts"]) assert.doesNotMatch(src(f), /[^\w]http\(/, `${f} opens an endpoint with no fallback`);
  // Loaded by the first read, never by the web, which imports jobs.ts for its queue.
  assert.match(src("./jobs.ts"), /import\(\/\* webpackIgnore: true \*\/ "\.\.\/rpc-meter"\)/);
  assert.doesNotMatch(src("./jobs.ts"), /^import .*rpc-meter/m);
});
