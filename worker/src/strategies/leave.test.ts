/** WHEN A HELD COIN IS SOLD: a made-up chain, made-up time, and the strategy as index.ts joins it. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mock, test, type TestContext } from "node:test";
import { CASH } from "../../../packages/core/src/index";
import type { ExitPrice } from "../venues/exit-price";
import { minOutWithSlippage } from "../venues/uniswap";
import { FALL_STANDS_MS } from "./leave";
import { makeTrencher, TRENCHER_FAST, type OpenPosition } from "./trencher";
import type { Snapshot } from "./types";

const START = 1_800_000_000_000, COIN = `0x${"c1".repeat(20)}` as const, QTY = 500n * 10n ** 18n;
const POS: OpenPosition = { symbol: "CHONK", token: COIN, entryPrice8: 1_000_000n, entryLiquidityUsd: 50_000, entrySec: START / 1000 - 60, costUsdg: 5_000_000n, qtyRaw: QTY };
type Seen = { price: number; depth?: number } | "empty" | "unread";
interface Case {
  /** What the chain says so many ms after the round began. */
  at: (ms: number) => Seen;
  /** What the pool keeps of a sale. */
  fee?: number;
  /** What the sale is quoted at instead. */
  quote?: number | null;
  practice?: boolean;
  /** Its price in the book. null: refused, because it moves. */
  book?: number | null;
  ageMs?: number;
  open?: (ms: number) => OpenPosition[];
}
/** One round, and what it sold, why and when. */
async function round(t: TestContext, c: Case) {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: START }); t.after(() => mock.timers.reset());
  let looks = 0;
  const now = () => Date.now() - START, book = c.book === undefined ? null : c.book;
  const pos = { ...POS, entrySec: POS.entrySec - (c.ageMs ?? 0) / 1000 };
  const strategy = makeTrencher({
    cfg: TRENCHER_FAST, swapRouter: `0x${"cc".repeat(20)}`, usdgToken: CASH.USDG as `0x${string}`, candidates: () => [], open: () => c.open?.(now()) ?? [pos], liquidityOf: () => 50_000,
    unpriceable: () => new Set(book === null ? ["CHONK"] : []),
    leave: {
      exitPrice: async (): Promise<ExitPrice | null | undefined> => {
        looks++;
        const seen = c.at(now());
        return seen === "unread" ? undefined : seen === "empty" ? null : { price8: BigInt(Math.round(seen.price * 1e8)), liquidityUsd: seen.depth ?? 50_000 };
      },
      brings: async (_, raw) => {
        const seen = c.at(now()), each = c.quote !== undefined ? c.quote : typeof seen === "string" ? null : seen.price * (1 - (c.fee ?? 0.003));
        return each === null ? null : BigInt(Math.floor((Number(raw) / 1e18) * each * 1e6));
      },
      practice: () => !!c.practice,
    },
  });
  const snap = { sequencerUp: true, cashUsdg: 0n, holdings: new Map(book === null ? [] : [["CHONK", { token: COIN, rawBalance: QTY, valueUsdg: BigInt(Math.round(book * 500 * 1e6)), priceStale: false }]]), prices: new Map(book === null ? [] : [["CHONK", { price8: BigInt(Math.round(book * 1e8)), stale: false, source: "pool" }]]), pausedTokens: new Set(), staleFeeds: new Set(), perTradeCapUsdg: 5_000_000n, spendHeadroomUsdg: 25_000_000n } as unknown as Snapshot;
  let tick: Awaited<ReturnType<typeof strategy.tick>> | null = null;
  void Promise.resolve(strategy.tick(snap)).then((r) => { tick = r; });
  for (let i = 0; i < 600 && !tick; i++) { for (let k = 0; k < 20; k++) await Promise.resolve(); if (!tick) mock.timers.tick(100); }
  mock.timers.reset();
  assert.ok(tick, "the round ends");
  const { intents, why } = tick as { intents: { kind: string; sellAmountRaw: bigint; notionalUsdg: bigint; atLeastUsdg?: bigint }[]; why: ({ cause?: string } | null)[] };
  return { sold: intents[0], cause: why[0]?.cause, orders: intents.length, looks };
}
const STANDS = (price: number) => () => ({ price });
/** The seconds since the round began, as the case counts them. */
const during = (from: number, to: number, then: Seen, else_: Seen) => (ms: number) => (ms >= from && ms < to ? then : else_);

test("up 8%, which the book refuses to price: held", async (t) => {
  for (const book of [null, 0.0101]) assert.equal((await round(t, { at: STANDS(0.0108), book })).orders, 0);
});

test("up 21%: sold as a profit at first sight, for no less than the profit", async (t) => {
  const r = await round(t, { at: during(0, 1, { price: 0.0121 }, { price: 0.01 }) });
  assert.deepEqual([r.orders, r.cause, r.looks, r.sold?.atLeastUsdg, r.sold?.sellAmountRaw], [1, "take", 1, 6_000_000n, QTY]);
});

test("up 21%, but the sale would bring less than 20%, or nobody says what: held", async (t) => {
  assert.equal((await round(t, { at: STANDS(0.0121), fee: 0.03 })).orders, 0);
  assert.equal((await round(t, { at: STANDS(0.0121), quote: null })).orders, 0);
  assert.equal((await round(t, { at: STANDS(0.0121), fee: 0.03, ageMs: 3_600_000 })).cause, "aged", "its time is up all the same");
});

test("down 12% that stays: sold as a stop, ten seconds later, whatever the book says of it", async (t) => {
  for (const book of [null, 0.0101]) {
    const r = await round(t, { at: STANDS(0.0088), book });
    assert.deepEqual([r.orders, r.cause, r.looks, r.sold?.sellAmountRaw, r.sold?.atLeastUsdg], [1, "stop", 2, QTY, undefined]);
    assert.equal(r.sold?.notionalUsdg, 4_400_001n, "worth what it is sold at");
  }
});

test("down 12% for one block, and for nine seconds: held", async (t) => {
  for (const ms of [200, FALL_STANDS_MS - 1_000]) assert.equal((await round(t, { at: during(0, ms, { price: 0.0088 }, { price: 0.0099 }) })).orders, 0);
});

test("a fall that only one pool shows and the sale does not: held", async (t) => {
  assert.equal((await round(t, { at: STANDS(0.0088), quote: 0.00995 })).orders, 0);
});

test("the pool emptied: sold in the same round, by the second answer", async (t) => {
  for (const [seen, cause] of [["empty", "unpriceable"], [{ price: 0.0098, depth: 900 }, "drain"]] as const) {
    const r = await round(t, { at: () => seen });
    assert.deepEqual([r.orders, r.cause, r.looks], [1, cause, 2]);
  }
  assert.equal((await round(t, { at: during(0, 500, "empty", { price: 0.01 }) })).orders, 0, "one answer of that kind is not enough");
});

test("a fall that stood does not vouch for one answer that the pool is empty", async (t) => {
  const seen = (ms: number): Seen => (ms < 9_000 ? { price: 0.0088 } : ms < 11_000 ? "empty" : { price: 0.0095 });
  assert.equal((await round(t, { at: seen })).orders, 0);
  assert.equal((await round(t, { at: during(0, 9_000, { price: 0.0088 }, "empty") })).cause, "unpriceable", "the second answer does");
});

test("less than half of the money gone is no reason, though the book would call the pool too thin", async (t) => {
  assert.equal((await round(t, { at: () => ({ price: 0.0097, depth: 26_000 }) })).orders, 0);
});

test("one failed read delays the stop, and never makes one", async (t) => {
  assert.equal((await round(t, { at: during(0, 500, "unread", { price: 0.0088 }) })).cause, "stop");
  assert.equal((await round(t, { at: during(0, 500, "unread", { price: 0.0099 }) })).orders, 0);
});

test("three failed reads, and a round of nothing else: held, also where the book has no price", async (t) => {
  assert.equal((await round(t, { at: during(0, 5_000, "unread", { price: 0.0099 }) })).orders, 0);
  const r = await round(t, { at: () => "unread" });
  assert.deepEqual([r.orders, r.looks], [0, 4]);
  assert.equal((await round(t, { at: () => "unread", ageMs: 3_600_000 })).cause, "aged", "the clock needs no chain");
});

test("practice: the same rules, and what nobody can price waits there", async (t) => {
  assert.equal((await round(t, { at: STANDS(0.0088), practice: true })).cause, "stop");
  assert.equal((await round(t, { at: STANDS(0.0108), practice: true })).orders, 0);
  for (const seen of ["empty", "unread"] as const) assert.equal((await round(t, { at: () => seen, practice: true, ageMs: 3_600_000 })).orders, 0);
});

test("sold by its owner while the fall was being proved: not sold again", async (t) => {
  assert.equal((await round(t, { at: STANDS(0.0088), open: (ms) => (ms < 5_000 ? [POS] : []) })).orders, 0);
  assert.equal((await round(t, { at: STANDS(0.0088), open: (ms) => [ms < 5_000 ? POS : { ...POS, qtyRaw: QTY / 2n }] })).orders, 0);
});

test("real money: a profit that is gone when the order is made is not sold, and the order takes no less than the profit", () => {
  assert.deepEqual([minOutWithSlippage(1_000n, 100), minOutWithSlippage(1_000n, 100, 980n), minOutWithSlippage(1_000n, 100, 995n)], [990n, 990n, 995n]);
  const src = readFileSync(new URL("../index.ts", import.meta.url), "utf8"), at = src.indexOf("if (quote.amountOut < atLeast) {");
  assert.match(src.slice(at - 200, at), /const atLeast = isExit \? \(intent\.atLeastUsdg \?\? 0n\) : 0n;/);
  assert.match(src.slice(at, at + 900), /reject_rule: "slippage",[\s\S]*\}\);\s*return;\s*\}/);
  const least = src.indexOf("const minOut = minOutWithSlippage(quote.amountOut, cfg.slippageBps, atLeast);");
  assert.ok(at > 0 && least > at && src.indexOf("buildTradeCalls({", least) > least, "both before anything is built");
});
