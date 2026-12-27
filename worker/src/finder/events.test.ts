import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { coinText, pricesAgree } from "../../../packages/core/src/coins";
import * as E from "./events";
import { addressesOf, FAILED, Line, PastHead, Refused, TooWide, type Call } from "./rpc";
import { sides } from "./robinhood";
import { CASH } from "../../../packages/core/src/tokens";

const word = (n: number | bigint) => { const v = BigInt(n); return (v < 0n ? v + (1n << 256n) : v).toString(16).padStart(64, "0"); };
const data = (...w: (number | bigint)[]) => `0x${w.map(word).join("")}`;
const close = (a: number, b: number) => assert.ok(Math.abs(a / b - 1) < 1e-9, `${a} is not ${b}`);
const X96 = 1n << 96n;

test("a v3 trade says what the pool got, a v4 trade what the trader got: both are the same purchase", () => {
  // The coin (18 decimals) is the second of the two, dollars (6) the first: 4 coins cost 1 dollar.
  const shape: E.Shape = { coinFirst: false, coinDecimals: 18, quoteDecimals: 6, goal: null }, root = 2_000_000n * X96;
  const v3 = E.rootTrade({ topics: [E.TOPIC.v3], data: data(10_000_000n, -39n * 10n ** 18n, root, 5n, 0n) }, shape)!;
  const v4 = E.rootTrade({ topics: [E.TOPIC.v4], data: data(-10_000_000n, 39n * 10n ** 18n, root, 5n, 0n, 3000n) }, shape)!;
  assert.deepEqual([v3.buy, v3.coins, v3.paid, v3.fee], [true, 39, 10, null]);
  close(v3.price, 0.25);
  assert.deepEqual([v4.buy, v4.coins, v4.paid, v4.fee], [true, 39, 10, 0.003]);
  const sold = E.rootTrade({ topics: [E.TOPIC.v3], data: data(-9_000_000n, 40n * 10n ** 18n, root, 5n, 0n) }, shape)!;
  assert.deepEqual([sold.buy, sold.coins, sold.paid], [false, 40, 9]);
  assert.equal(E.rootTrade({ topics: [E.TOPIC.v3], data: data(1n, 1n, root, 5n, 0n) }, shape), null, "both sides in: no trade");
  assert.equal(E.rootTrade({ topics: [E.TOPIC.v3], data: "0x" }, shape), null);
});

test("a v2 trade takes its price from the reserves after it", () => {
  const shape: E.Shape = { coinFirst: true, coinDecimals: 9, quoteDecimals: 18, goal: null };
  const t = E.pairTrade({ data: data(0n, 10n ** 18n, 500n * 10n ** 9n, 0n) }, [1000e9, 2e18], shape)!;
  assert.deepEqual([t.buy, t.coins, t.paid, t.price], [true, 500, 1, 0.002]);
});

test("one trade on a launch curve says where the curve stands", () => {
  const goal = 4e18, start = E.curveStart(goal), k = start * 1e27, shape: E.Shape = { coinFirst: true, coinDecimals: 18, quoteDecimals: 18, goal };
  // From an empty curve 1 ether goes in, 2 % of it is kept.
  const money = start + 0.98e18, out = 1e27 - k / money;
  const buy = E.curveTrade({ topics: [E.TOPIC.buy], data: data(10n ** 18n, BigInt(Math.round(out)), 10n ** 16n, 10n ** 16n) }, shape)!;
  assert.equal(buy.buy, true);
  close(buy.price, money / (k / money));
  close(buy.fee!, 0.02);
  // The same coins go back: the curve is empty again.
  const sell = E.curveTrade({ topics: [E.TOPIC.sell], data: data(BigInt(Math.round(out)), 96n * 10n ** 16n, 10n ** 16n, 10n ** 16n) }, shape)!;
  assert.equal(sell.buy, false);
  close(sell.price, start / 1e27);
});

test("the money below a v4 price: thin ranges count for the little they hold", () => {
  const at = { root: 1, tick: 0, liquidity: 1000 };
  close(E.moneyBelow(at, new Map(), true), 1000);
  // Liquidity that begins just below today's price holds almost nothing.
  const thin = E.moneyBelow(at, new Map([[-10, 1000]]), true);
  close(thin, 1000 * (1 - 1.0001 ** -5));
  close(E.moneyBelow(at, new Map([[10, -1000]]), false), thin);
  assert.ok(E.moneyBelow(at, new Map([[-10, 400]]), true, false) < 1000 * (1 - 1.0001 ** -5) + 1e-9, "ranges nobody read are not guessed");
});

test("the coin is the one that is no money; two coins or two moneys are no pair", () => {
  const coin = `0x${"9".repeat(40)}`, usd = CASH.USDG.toLowerCase(), weth = CASH.WETH.toLowerCase();
  assert.deepEqual(sides(coin, usd), { coin, quote: usd, coinFirst: true });
  assert.deepEqual(sides(weth, coin), { coin, quote: weth, coinFirst: false });
  assert.equal(sides(weth, usd), null);
  assert.equal(sides(coin, `0x${"8".repeat(40)}`), null);
});

test("names are cleaned, and two prices agree only when both are known and of one time", () => {
  assert.equal(coinText("  A\u202eB\u200b\nC ", 32), "ABC");
  assert.equal(coinText("\u0000", 32), null);
  assert.deepEqual([pricesAgree(1, 100, 1.02, 90), pricesAgree(1, 100, 1.2, 90), pricesAgree(1, 100, null, null), pricesAgree(1, 1000, 1, 100)], ["yes", "no", "unknown", "unknown"]);
});

/** Addresses that answer as told. */
function fake(answer: (url: string, calls: Call[]) => { status?: number; body: unknown }): { ask: typeof fetch; seen: [string, string[]][] } {
  const seen: [string, string[]][] = [];
  return { seen, ask: (async (url: unknown, init: { body: string }) => {
    const calls = (JSON.parse(init.body) as { method: string; params: unknown[] }[]).map((c): Call => [c.method, c.params]);
    seen.push([String(url), calls.map((c) => c[0])]);
    const { status = 200, body } = answer(String(url), calls);
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch };
}
const fine = (calls: Call[]) => ({ body: calls.map((c, id) => ({ id, result: c[0] })) });
const two = () => [{ url: "http://a", bundle: 4, span: 1000, far: true }, { url: "http://b", bundle: 2, span: 100, far: false }];

test("when the first address refuses the second answers, and what can wait rides along", { timeout: 20_000 }, async () => {
  let shut = true;
  const f = fake((url, calls) => (url.includes("//a") && shut ? { status: 429, body: { error: {} } } : fine(calls))), line = new Line(two(), 0, f.ask);
  assert.deepEqual(await line.now([["x", []], ["y", []], ["z", []]]), ["x", "y", "z"]);
  assert.deepEqual(f.seen.map((s) => [s[0], s[1].length]), [["http://a", 3], ["http://b", 2], ["http://b", 1]]);
  shut = false;
  const along = line.ride([["r1", []], ["r2", []], ["r3", []]]), small = line.ride([["s", []]]);
  assert.deepEqual(await line.bundle(line.addresses[1]!, [["m", []]]), ["m"]);
  assert.deepEqual(await small, ["s"], "the small one fits where the big one does not");
  assert.deepEqual(await line.bundle(line.addresses[0]!, [["m", []]]), ["m"]);
  assert.equal(f.seen.at(-1)![1].length, 1, "after a refusal it is asked for less at once");
  await line.bundle(line.addresses[0]!, [["m", []]]);
  assert.deepEqual(await along, ["r1", "r2", "r3"]);
});

test("too many blocks: half as many the next time. One failed question fails its bundle", async () => {
  const f = fake((_, calls) => ({ body: calls.map((c, id) => (c[0] === "wide" ? { id, error: { message: "query exceeds the limit of 10000 logs" } } : c[0] === "bad" ? { id, error: { message: "internal" } } : { id, result: 1 })) }));
  const line = new Line(two(), 0, f.ask), a = line.addresses[0]!;
  await assert.rejects(line.bundle(a, [["ok", []], ["wide", []]]), TooWide);
  assert.equal(a.span, 500);
  await assert.rejects(line.bundle(a, [["ok", []], ["bad", []]]), Refused);
  await line.bundle(a, [["ok", []]]);
  assert.equal(a.span, 525);
  for (let i = 0; i < 12; i++) await assert.rejects(line.bundle(a, [["wide", []]]), TooWide);
  assert.equal(a.span, 1, "down to a single block");
});

test("a question that used up all its gas is not an address that says nothing", async () => {
  const f = fake((_, calls) => ({ body: calls.map((c, id) => (c[0] === "fine" ? { id, result: 1 } : { id, error: { code: -32000, message: c[0] } })) })), line = new Line(two(), 0, f.ask);
  assert.deepEqual(await line.now([["fine", []], ["out of gas", []], ["header not found", []]]), [1, FAILED, null]);
});

test("events far back: only where they are answered, and not waited for long", async () => {
  const f = fake((_, calls) => ({ body: calls.map((c, id) => ({ id, result: c[0] === "early" ? undefined : [c[0]], ...(c[0] === "early" ? { error: { message: "block range extends beyond current head block" } } : {}) })) })), line = new Line(two(), 0, f.ask);
  assert.deepEqual(await line.far([["1", []], ["2", []], ["3", []], ["4", []]]), [["1"], ["2"], ["3"], ["4"]]);
  assert.deepEqual(f.seen.map((s) => [s[0], s[1].length]), [["http://a", 3], ["http://a", 1]]);
  await assert.rejects(line.bundle(line.addresses[0]!, [["early", []]]), PastHead);
  assert.equal(line.addresses[0]!.span, 1000, "that is no reason to ask for fewer");
  assert.deepEqual(await new Line([{ url: "http://b", bundle: 2, span: 100, far: false }], 0, f.ask).far([["1", []]]), [null]);
});

test("addresses: two of its own, or the ones that are named", () => {
  assert.equal(addressesOf({}).length, 2);
  assert.deepEqual(addressesOf({ MERRYMEN_FINDER_RPC: "https://one.example/k, https://two.example" }).map((a) => a.url), ["https://one.example/k", "https://two.example"]);
});

test("off unless it is asked for: the process refuses, and says why", () => {
  const start = (env: Record<string, string>) => spawnSync(process.execPath, ["--import", "tsx", "worker/src/finder/main.ts"], { cwd: fileURLToPath(new URL("../../..", import.meta.url)), env: { PATH: process.env.PATH ?? "", ...env }, encoding: "utf8", timeout: 60_000 });
  const off = start({ DATABASE_URL: "postgres://nobody.invalid/x" });
  assert.equal(off.status, 78);
  assert.match(off.stderr, /MERRYMEN_FINDER is not 1/);
  const nowhere = start({ MERRYMEN_FINDER: "1" });
  assert.equal(nowhere.status, 78);
  assert.match(nowhere.stderr, /DATABASE_URL is not set/);
});
