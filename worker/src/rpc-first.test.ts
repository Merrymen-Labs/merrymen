/**
 * WHAT A SALE READS GOES BEFORE WHAT A SCOUT READS, in the same process and at
 * the same address. The real transport, a chain that answers at once, and the
 * real pace of rpc-governor.ts.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createPublicClient, defineChain } from "viem";

process.env.MERRYMEN_HOME = mkdtempSync(path.join(tmpdir(), "merrymen-rpc-first-"));
delete process.env.MERRYMEN_FLEET_HOME;
const { chainRead, readFirst, resetGovernorForTest } = await import("./rpc-meter");
const { BuyRehearsals } = await import("./buy-rehearsal");

const URL_ = "http://127.0.0.1:9/chain";
const chain = defineChain({ id: 4663, name: "stub", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [URL_] } } });
const realFetch = globalThis.fetch, realRandom = Math.random;
let refuse = false;
const requests: string[][] = [];

beforeEach(() => {
  resetGovernorForTest();
  refuse = false;
  requests.length = 0;
  Math.random = () => 0.99;
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as { id: number; method: string } | { id: number; method: string }[];
    const calls = Array.isArray(body) ? body : [body];
    requests.push(calls.map((c) => c.method));
    if (refuse) return new Response("{}", { status: 429 });
    const said = calls.map((c) => ({ jsonrpc: "2.0", id: c.id, result: "0x10" }));
    return new Response(JSON.stringify(Array.isArray(body) ? said : said[0]), { headers: { "content-type": "application/json" } });
  }) as typeof globalThis.fetch;
});
afterEach(() => { globalThis.fetch = realFetch; Math.random = realRandom; });

const client = () => createPublicClient({ chain, transport: chainRead(undefined) });
const block = (c: ReturnType<typeof client>) => c.getBlockNumber({ cacheTime: 0 });
/** Each its own question: the library asks the same one only once at a time. */
const scout = (c: ReturnType<typeof client>, i: number) => c.getStorageAt({ address: `0x${"1".repeat(40)}`, slot: `0x${i.toString(16)}` });

describe("reads that go first", () => {
  it("A SALE'S TEN READS, ONE AFTER THE OTHER, DO NOT WAIT BEHIND TWENTY REQUESTS OF SCOUTING", async () => {
    const c = client();
    const scouting = Promise.allSettled(Array.from({ length: 400 }, (_, i) => scout(c, i)));
    await new Promise((r) => setTimeout(r, 100)); // the first dozen are through, the rest wait for their turn
    const before = requests.length;
    assert.ok(before >= 6 && before < 20, `scouting is held at its pace (${before} requests so far)`);
    const started = Date.now();
    await readFirst(async () => { for (let i = 0; i < 10; i++) await c.getGasPrice(); });
    const took = Date.now() - started;
    assert.ok(took < 2_500, `ten reads took ${took} ms`);
    await scouting;
  });

  it("A BUY'S REHEARSAL DOES NOT WAIT BEHIND THE SCOUTING EITHER: its clock runs while it stands in our own queue", async () => {
    const c = client(), one = `0x${"1".repeat(40)}` as const;
    const scouting = Promise.allSettled(Array.from({ length: 400 }, (_, i) => scout(c, i)));
    await new Promise((r) => setTimeout(r, 100));
    const quote = { fee: 3000, amountOut: 1n, gasEstimate: 1n };
    // Pretend money, so that this chain's nonsense is not shouted into the log.
    await new BuyRehearsals({ pauseMs: 0 }).rehearse(c as never, { account: one, holder: one, pay: one, token: one, amountIn: 1n, minOut: 1n, buy: [], sale: () => [], quote, pretend: true });
    await scouting;
    const tried = requests.findIndex((r) => r[0] === "eth_simulateV1");
    assert.ok(tried > 0 && tried < requests.length - 3, `asked as number ${tried + 1} of ${requests.length}`);
  });

  it("they travel in requests of their own, and what is read afterwards is ordinary again", async () => {
    const c = client();
    await Promise.all([block(c), readFirst(() => Promise.all([c.getGasPrice(), c.getChainId()])), c.getCode({ address: `0x${"1".repeat(40)}` })]);
    assert.deepEqual(requests.map((r) => r.join(" ")).sort(), ["eth_blockNumber eth_getCode", "eth_gasPrice eth_chainId"].sort());
    requests.length = 0;
    await Promise.all([block(c), c.getGasPrice()]);
    assert.equal(requests.length, 1);
  });

  it("A PAUSE THE CHAIN ASKED FOR IS SAT OUT by a sale, and declined for the rest", async () => {
    const c = client();
    refuse = true;
    for (let i = 0; i < 3; i++) await assert.rejects(block(c));
    refuse = false;
    const sale = readFirst(() => block(c));
    await assert.rejects(c.getGasPrice(), /not sent/);
    assert.equal(requests.length, 3, "nobody asked during the pause");
    assert.equal(await sale, 16n);
  });

  it("the look at the market, the book and every way home go first", () => {
    const strip = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    assert.match(strip("./snapshot.ts"), /await readFirst\(\(\) => Promise\.all\(\[\s*mainnet\.getBlock/);
    const index = strip("./index.ts");
    assert.match(index, /await readFirst\(\(\) => mergePoolPrices\(market\.prices, agentId\)\)/);
    assert.match(index, /await readFirst\(\(\) => Promise\.all\(\[\s*readAccountBalances\(/);
    const calls = [...index.matchAll(/(.{0,30})\bprocessIntentLocked\(intent/g)].map((m) => m[1]!)
      // The first buy again, from inside the way it was sent on (first-buy.test.ts).
      .filter((b) => !b.endsWith("return await "));
    assert.equal(calls.length, 3);
    assert.ok(calls.every((b) => b.endsWith("homeFirst(intent, () => ")), "every way to carry out an intent");
    assert.match(index, /const homeFirst = [\s\S]{0,120}bringsHome\(intent, active\.limits, lastHeldLegs\) \? readFirst\(run\) : run\(\);/);
  });
});
