/**
 * A WAY THAT WAS NOT HEARD IS NOT A WAY THAT DOES NOT EXIST. The real router,
 * the real transport and the real library, with a node made up below them: it
 * counts every question, and refuses, hangs, breaks or says no as told.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createPublicClient, decodeFunctionData, defineChain, encodeFunctionResult, type Hex, type PublicClient } from "viem";
import { UNISWAP } from "../../../packages/core/src/index";
import { chainAnswered } from "../rpc-error";
import { STATE_VIEW_ABI, V4_QUOTER_ABI, V4_TIERS, makePoolKey, poolId, type PoolKey } from "./uniswap-v4";

process.env.MERRYMEN_HOME = mkdtempSync(path.join(tmpdir(), "merrymen-ask-twice-"));
delete process.env.MERRYMEN_FLEET_HOME;
const { chainRead, readFirst, resetGovernorForTest } = await import("../rpc-meter");
const { publishCooldown } = await import("../rpc-cooldown");
const { endpointKey } = await import("../rpc-failover");
const { QUOTER_V2_ABI, RouteUnread, bestRoute, requoteRoute } = await import("./uniswap");

const CASH = "0x00000000000000000000000000000000000000aa", WETH = "0x00000000000000000000000000000000000000cc", COIN = "0x00000000000000000000000000000000000000bb";
const HOOK = "0x00000000000000000000000000000000000000f1";
const chain = defineChain({ id: 4663, name: "stub", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: ["http://127.0.0.1:9/chain"] } } });

/** What the node says to one question: an answer, or an error in its own words. */
type Said = { out: Hex } | { code: number; message: string };
const NO: Said = { code: 3, message: "execution reverted" };
const BUSY: Said = { code: 429, message: "Too Many Requests" };
/** Each question by a short name: `v3 3000`, `via 500 3000`, `slot0 3000`, `depth 3000`, `v4 3000 in`. */
let say: (q: string, nth: number) => Said = () => NO;
/** What happens to a whole request before the node looks into it. */
let line: ((nth: number, signal: AbortSignal | null | undefined) => Response | Promise<Response> | null) | null = null;
let asked: string[] = [];
let requests = 0;

const is = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const TIER = new Map(V4_TIERS.map(([fee, step]) => [poolId(makePoolKey(CASH, COIN, fee, step)), fee]));
function nameOf(to: string, data: Hex): string {
  if (is(to, UNISWAP.v4StateView)) {
    const { functionName, args } = decodeFunctionData({ abi: STATE_VIEW_ABI, data });
    return `${functionName === "getSlot0" ? "slot0" : "depth"} ${TIER.get(args[0])}`;
  }
  if (is(to, UNISWAP.v4Quoter)) {
    const { args: [p] } = decodeFunctionData({ abi: V4_QUOTER_ABI, data });
    const from = p.zeroForOne ? p.poolKey.currency0 : p.poolKey.currency1;
    return `v4 ${p.poolKey.fee} ${is(from, CASH) ? "in" : "out"}`;
  }
  const { functionName, args } = decodeFunctionData({ abi: QUOTER_V2_ABI, data });
  if (functionName === "quoteExactInputSingle") return `v3 ${args[0].fee}`;
  const p = args[0];
  return `via ${parseInt(p.slice(42, 48), 16)} ${parseInt(p.slice(88, 94), 16)}`;
}
const v3 = (n: bigint): Said => ({ out: encodeFunctionResult({ abi: QUOTER_V2_ABI, functionName: "quoteExactInputSingle", result: [n, 0n, 0, 21_000n] }) });
const via = (n: bigint): Said => ({ out: encodeFunctionResult({ abi: QUOTER_V2_ABI, functionName: "quoteExactInput", result: [n, [0n], [0], 21_000n] }) });
const v4 = (n: bigint): Said => ({ out: encodeFunctionResult({ abi: V4_QUOTER_ABI, functionName: "quoteExactInputSingle", result: [n, 21_000n] }) });
const slot0 = (price: bigint): Said => ({ out: encodeFunctionResult({ abi: STATE_VIEW_ABI, functionName: "getSlot0", result: [price, 0, 0, 0] }) });
const depth = (n: bigint): Said => ({ out: encodeFunctionResult({ abi: STATE_VIEW_ABI, functionName: "getLiquidity", result: n }) });

const realFetch = globalThis.fetch, realRandom = Math.random;
beforeEach(() => {
  resetGovernorForTest();
  Math.random = () => 0.01;
  say = () => NO;
  line = null;
  asked = [];
  requests = 0;
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    requests++;
    const body = JSON.parse(String(init?.body)) as unknown;
    const calls = (Array.isArray(body) ? body : [body]) as { id: number; params: [{ to: string; data: Hex }] }[];
    const names = calls.map((c) => nameOf(c.params[0].to, c.params[0].data));
    asked.push(...names);
    const cut = await line?.(requests, init?.signal);
    if (cut) return cut;
    const said = calls.map((c, i) => {
      const s = say(names[i]!, asked.filter((n) => n === names[i]).length);
      return { jsonrpc: "2.0", id: c.id, ...("out" in s ? { result: s.out } : { error: s }) };
    });
    return new Response(JSON.stringify(Array.isArray(body) ? said : said[0]), { headers: { "content-type": "application/json" } });
  }) as typeof globalThis.fetch;
});
afterEach(() => { globalThis.fetch = realFetch; Math.random = realRandom; });

const client = (timeoutMs?: number) => createPublicClient({ chain, transport: chainRead(undefined, "read", { timeoutMs }) }) as PublicClient;
type Asked = Partial<Parameters<typeof bestRoute>[1]>;
const buy = (more: Asked = {}, timeoutMs?: number) => bestRoute(client(timeoutMs), { tokenIn: CASH, tokenOut: COIN, amountIn: 1_000n, via: WETH, v4: true, ...more });
const sell = (more: Asked = {}, timeoutMs?: number) => buy({ tokenIn: COIN, tokenOut: CASH, sale: true, ...more }, timeoutMs);
const refused = (after?: string) => new Response("{}", { status: 429, headers: after === undefined ? {} : { "retry-after": after } });
const twice = () => [...new Set(asked)].filter((q) => asked.filter((n) => n === q).length === 2).sort();
const most = () => Math.max(...[...new Set(asked)].map((q) => asked.filter((n) => n === q).length));
/** Four direct, sixteen over ether, four looks for a v4 pool. */
const ALL = 24;

describe("a node that answers", () => {
  it("IS NOT ASKED ONE QUESTION MORE: every no is an answer, and none at all is no route", async () => {
    assert.equal(await buy(), null);
    assert.equal(asked.length, ALL);
    assert.equal(most(), 1);
  });

  it("the best way wins, over v3, over ether and over v4, and each is asked once", async () => {
    say = (q) => (q === "v3 3000" ? v3(900n) : q === "via 100 10000" ? via(950n) : q === "slot0 500" ? slot0(1n << 96n) : q === "depth 500" ? depth(9n) : q === "v4 500 in" ? v4(990n) : NO);
    const q = await buy();
    assert.equal(q!.amountOut, 990n);
    assert.equal(q!.v4!.key.fee, 500);
    assert.equal(asked.length, ALL + 2);
    assert.equal(most(), 1);
  });

  it("A POOL THAT BURNS ALL THE GAS HAS ANSWERED, and so has one that writes our own words into its revert", async () => {
    const hooked: PoolKey = { ...makePoolKey(CASH, COIN, 0x800000, 200), hooks: HOOK };
    for (const no of [
      { code: -32000, message: "out of gas" },
      { code: -32000, message: "invalid opcode: INVALID" },
      { code: -32000, message: "execution aborted (timeout = 5s)" },
      { code: 3, message: "execution reverted: Too Many Requests, rate limit hit" },
    ]) {
      asked = [];
      say = (q) => (q.startsWith("v4 ") ? no : q === "v3 500" ? v3(700n) : NO);
      assert.equal((await buy({ v4Keys: [hooked] }))!.amountOut, 700n, no.message);
      assert.equal(asked.length, ALL + 1, no.message);
    }
  });
});

describe("a node that is busy", () => {
  it("FOR SOME, THE FIRST TIME: only those are asked again, and the better pool still wins", async () => {
    say = (q, nth) => (q === "v3 3000" ? v3(900n) : ["v3 500", "via 500 500"].includes(q) && nth === 1 ? BUSY : q === "v3 500" ? v3(999n) : NO);
    assert.equal((await buy())!.amountOut, 999n);
    assert.deepEqual(twice(), ["v3 500", "via 500 500"]);
    assert.equal(asked.length, ALL + 2);
  });

  it("FOR SOME, FOR GOOD: a buy is not made through whatever was heard, a sale takes the best that was", async () => {
    say = (q) => (q === "v3 3000" ? v3(900n) : q === "v3 10000" ? v3(800n) : q === "v3 500" ? BUSY : NO);
    await assert.rejects(buy(), (e) => e instanceof RouteUnread && e.unheard === 1);
    assert.equal(asked.length, ALL + 1);
    asked = [];
    assert.equal((await sell())!.amountOut, 900n);
    assert.equal(asked.length, ALL + 1);
  });

  it("with nothing but honest noes beside it, not even a sale says that there is no way", async () => {
    say = (q) => (q === "v3 500" ? BUSY : NO);
    await assert.rejects(sell(), RouteUnread);
  });

  it("FOR ALL: nobody says there is no way, and no question is asked a third time", async () => {
    line = () => refused();
    for (const ask of [buy, sell]) {
      asked = [];
      await assert.rejects(ask({}, 1_000), RouteUnread);
      assert.ok(most() <= 2, `${most()} times`);
    }
  });

  it("FOR ALL, THE FIRST TIME: everything is asked once more, not before the pause it asked for", async () => {
    let until = 0; // whoever asks before it is refused again, and then there is no third time
    line = () => (Date.now() < until || until === 0 ? ((until ||= Date.now() + 1_000), refused("1")) : null);
    say = (q) => (q === "v3 3000" ? v3(900n) : NO);
    assert.equal((await buy())!.amountOut, 900n);
    assert.equal(asked.length, 2 * ALL);
  });

  it("a pause longer than a trade can wait is not waited for, and not broken either", async () => {
    line = () => refused("60");
    const t = Date.now();
    await assert.rejects(buy(), RouteUnread);
    assert.equal(asked.length, ALL);
    assert.ok(Date.now() - t < 3_000);
  });

  it("A SALE THAT HAS A WAY does not stand still for a better one: two seconds, and what came by then counts", async () => {
    say = (q) => (q === "v3 3000" ? v3(900n) : q === "v3 500" ? BUSY : NO);
    line = (_, signal) => (asked.length <= ALL ? null : new Promise((_ok, no) => signal!.addEventListener("abort", () => no(signal!.reason))));
    let t = Date.now();
    assert.equal((await sell({}, 6_000))!.amountOut, 900n);
    assert.equal(asked.length, ALL + 1, "it was asked once more");
    assert.ok(Date.now() - t < 5_000, `${Date.now() - t} ms`);
    // Asked for a pause it cannot wait for: it goes at once.
    asked = [];
    line = () => (asked.length > 20 ? refused("3") : null); // the second of the two requests they travel in
    resetGovernorForTest();
    t = Date.now();
    assert.equal((await sell())!.amountOut, 900n);
    assert.ok(asked.length <= ALL && Date.now() - t < 2_500, `${asked.length} questions, ${Date.now() - t} ms`);
  });

  it("A LONG PAUSE THAT HAS ALREADY BEGUN is not waited for a second time, whoever was asked for it", async () => {
    const url = "http://127.0.0.1:9/chain", most = 3_000;
    for (const whose of ["ours", "another process's"]) {
      // A buy is declined at once, and a sale has sat the pause out for as long as a question may take.
      for (const [ask, takes] of [[buy, 0], [() => readFirst(() => sell({}, most)), most]] as const) {
        resetGovernorForTest();
        if (whose === "ours") { line = () => refused("60"); for (let i = 0; i < 3; i++) await buy({}, most).catch(() => {}); }
        else publishCooldown(process.env.MERRYMEN_HOME!, Date.now() + 60_000, "test", endpointKey(url));
        line = null; asked = [];
        const t = Date.now();
        await assert.rejects(ask(), RouteUnread);
        assert.equal(asked.length, 0, whose);
        assert.ok(Date.now() - t < takes + 2_500, `${whose}: ${Date.now() - t} ms`);
      }
    }
  });

  it("a refusal that arrives as one object instead of a list is no answer either", async () => {
    line = () => new Response(JSON.stringify({ jsonrpc: "2.0", error: BUSY }), { headers: { "content-type": "application/json" } });
    await assert.rejects(buy(), RouteUnread);
  });
});

describe("a line that breaks", () => {
  it("a timeout, a dead line, a spent quota and a broken gateway are no answers", async () => {
    const lines: Record<string, NonNullable<typeof line>> = {
      timeout: (_, signal) => new Promise((_ok, no) => signal!.addEventListener("abort", () => no(signal!.reason))),
      dead: () => { throw new TypeError("fetch failed"); },
      quota: () => new Response("Monthly capacity limit exceeded", { status: 429 }),
      gateway: () => new Response("bad gateway", { status: 502 }),
      forbidden: () => new Response("no", { status: 403 }),
    };
    for (const [name, cut] of Object.entries(lines)) {
      resetGovernorForTest();
      asked = [];
      line = cut;
      await assert.rejects(buy({ via: undefined, v4: false }, 800), RouteUnread, name);
      assert.ok(most() <= 2, name);
      line = (nth, signal) => (nth === 1 ? cut(nth, signal) : null);
      resetGovernorForTest();
      requests = 0;
      say = (q) => (q === "v3 3000" ? v3(5n) : NO);
      assert.equal((await buy({ via: undefined, v4: false }, 800))!.amountOut, 5n, `${name}, once`);
    }
  });
});

describe("the ways of v4, asked one after the other", () => {
  const pools = (q: string): Said => (q === "slot0 500" || q === "slot0 3000" ? slot0(1n << 96n) : q === "depth 500" ? depth(9n) : q === "depth 3000" ? depth(5n) : q === "v4 500 in" ? v4(500n) : q.startsWith("v4 3000") ? v4(300n) : NO);

  it("the depth of the deeper pool was not heard: only that is asked again, and then its price", async () => {
    say = (q, nth) => (q === "depth 500" && nth === 1 ? BUSY : pools(q));
    assert.equal((await buy())!.amountOut, 500n);
    assert.deepEqual(twice(), ["depth 500"]);
    assert.equal(asked.length, ALL + 5);
  });

  it("never heard: a sale goes through the pool that was, a buy waits", async () => {
    say = (q) => (q === "depth 500" ? BUSY : pools(q));
    assert.equal((await sell())!.amountOut, 300n);
    await assert.rejects(buy(), RouteUnread);
  });

  it("a pool with a hook that did not say whether it sells again is not bought from, and is still sold into", async () => {
    const hooked: PoolKey = { ...makePoolKey(CASH, COIN, 0x800000, 200), hooks: HOOK };
    say = (q) => (q === `v4 ${0x800000} in` ? v4(70n) : q === `v4 ${0x800000} out` ? BUSY : NO);
    await assert.rejects(buy({ v4Keys: [hooked] }), RouteUnread);
    say = (q) => (q === `v4 ${0x800000} out` ? v4(70n) : q === `v4 ${0x800000} in` ? BUSY : NO);
    assert.equal((await sell({ v4Keys: [hooked] }))!.amountOut, 70n);
  });
});

describe("the same way at another size", () => {
  const route = { fee: 500, amountOut: 900n, gasEstimate: 1n };
  const legs = { tokenIn: CASH, tokenOut: COIN, amountIn: 10n } as const;
  it("a buy asks once more and then waits; a sale asks once and goes on without", async () => {
    say = () => BUSY;
    await assert.rejects(requoteRoute(client(), route, legs), RouteUnread);
    assert.equal(asked.length, 2);
    asked = [];
    assert.equal(await requoteRoute(client(), route, { ...legs, sale: true }), null);
    assert.equal(asked.length, 1);
    asked = [];
    say = (_, nth) => (nth === 1 ? BUSY : v3(9n));
    assert.equal(await requoteRoute(client(), route, legs), 9n);
    assert.equal(asked.length, 2);
  });
  it("a no is a no", async () => {
    assert.equal(await requoteRoute(client(), route, legs), null);
    assert.equal(asked.length, 1);
  });
});

describe("what counts as an answer", () => {
  it("nothing that nobody here knows does", () => {
    for (const e of [null, undefined, "x", new Error("no pool"), { code: -32603, message: "Internal error" }, { code: -32000, message: "header not found" }, new Error("outer", { cause: { code: 429, message: "slow down" } })]) assert.equal(chainAnswered(e), false);
    for (const e of [{ code: 3, message: "" }, new Error("outer", { cause: { code: -32000, message: "execution reverted" } }), Object.assign(new Error("x"), { name: "AbiDecodingZeroDataError" })]) assert.equal(chainAnswered(e), true);
  });
});

describe("in the worker", () => {
  const SRC = readFileSync(new URL("../index.ts", import.meta.url), "utf8");
  it("it is booked under a rule of its own, with the money given back, and never as no-route", () => {
    const at = SRC.indexOf("if (e instanceof RouteUnread) {\n        releaseBudget();");
    assert.ok(at > 0);
    const arm = SRC.slice(at, SRC.indexOf("if (e instanceof GasRefused) {", at));
    assert.match(arm, /status: "rejected",\s*reject_rule: "route-unread",[\s\S]*return;/);
    assert.doesNotMatch(arm, /execBackoff|suppressedIntents/, "nothing keeps the next round from asking again");
  });
  it("every route is asked for as what it is, a buy or a sale", () => {
    const asks = [...SRC.matchAll(/await (?:bestRoute|requoteRoute)\([\s\S]*?\}\)/g)].map((m) => m[0]);
    assert.equal(asks.length, 3);
    for (const a of asks) assert.match(a, /\bsale: (home|isExit|true),/);
  });
});
