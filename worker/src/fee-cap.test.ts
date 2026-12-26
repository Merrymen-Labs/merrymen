/**
 * AS MUCH AS WE PAY OF AN AGENT'S NETWORK FEES — on a real sqlite book.
 *
 * MERRYMEN_HOME is set before any store import runs getDb(); node's --test runs
 * each file in its own process, so the override never leaks.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, beforeEach, describe, it } from "node:test";
import { DAY_SEC, type Position } from "./cost-meter";
import { sellsOnlyForFeesNotice } from "./exec-mode";
import { FeeCap, FEE_WINDOW_SEC, feeCapPosition, feeCapUsd6, feeSum } from "./fee-cap";
import type { TradeIntent } from "./policy";
import { admissionRefusal, levelWhile } from "./worker-admission";

const HOME = mkdtempSync(path.join(os.tmpdir(), "merrymen-fee-cap-"));
process.env.MERRYMEN_HOME = HOME;
delete process.env.DATABASE_URL;
const store = await import("./store");
const { homePaths } = await import("./home");

const NOON = Date.parse("2026-12-24T12:00:00Z") / 1000;
const ETH = 4000n * 10n ** 8n;
/** So many cents, in wei, with ETH at 4,000 dollars. */
const cents = (n: number): bigint => BigInt(Math.round(n * 1000)) * 2_500_000_000n;

let raw: DatabaseSync, now = NOON, n = 0, id = "";
before(async () => {
  await store.initStore();
  raw = new DatabaseSync(homePaths.db());
});
after(() => {
  raw.close();
  store.closeStoreForTest();
  rmSync(HOME, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});
beforeEach(() => { now = NOON; id = `0xagent${++n}`; });

const trade = (op: string, at: number, sponsored: bigint | null, own: bigint | null = null, agent = id) =>
  raw.prepare("INSERT INTO trades (agent_id, kind, target, amount_usdg, user_op_hash, status, sponsored_gas_wei, gas_wei, created_at) VALUES (?, 'swap', 'X', 1, ?, 'landed', ?, ?, ?)")
    .run(agent, op, sponsored === null ? null : String(sponsored), own === null ? null : String(own), at);
const cap = (position: Position, log: string[] = [], o: { price8?: () => Promise<bigint | null>; book?: typeof store.costBook } = {}) =>
  new FeeCap({ position, capUsd6: 3_000_000, book: o.book ?? store.costBook, price8: o.price8 ?? (async () => ETH), log: (l) => log.push(l), nowSec: () => now });

describe("the switch and the sum", () => {
  it("is off unless switched on, and three dollars unless it is told another sum", () => {
    assert.deepEqual([undefined, "", "yes", "Watch", " ON ", "off"].map((v) => feeCapPosition({ MERRYMEN_FEE_CAP: v })), ["off", "off", "off", "watch", "on", "off"]);
    assert.deepEqual([undefined, "", "0", "-1", "three", "2.5"].map((v) => feeCapUsd6({ MERRYMEN_FEE_CAP_USD: v })), [3e6, 3e6, 3e6, 3e6, 3e6, 2.5e6]);
  });

  it("is reached at the sum and left a tenth below it, on a day that can be named", () => {
    const paid = [2, 5, 9].map((day) => ({ at: NOON - day * DAY_SEC, wei: cents(100) })).reverse();
    const at = feeSum(paid, ETH, 3_000_000, false);
    assert.deepEqual(at, { usd6: 3_000_000, reached: true, opensAt: NOON - 9 * DAY_SEC + FEE_WINDOW_SEC }, "with the oldest gone, two dollars are left");
    const little = [{ at: NOON - 20 * DAY_SEC, wei: cents(4) }, { at: NOON - 19 * DAY_SEC, wei: cents(40) }, { at: NOON, wei: cents(258) }];
    assert.equal(feeSum(little, ETH, 3_000_000, false).opensAt, NOON - 19 * DAY_SEC + FEE_WINDOW_SEC, "four cents less are not enough");
    const less = [{ at: NOON, wei: cents(290) }];
    assert.deepEqual([feeSum(less, ETH, 3_000_000, false).reached, feeSum(less, ETH, 3_000_000, true).reached], [false, true]);
    assert.equal(feeSum([{ at: NOON, wei: cents(270) }], ETH, 3_000_000, true).reached, false);
    assert.deepEqual(feeSum([], ETH, 3_000_000, true), { usd6: 0, reached: false, opensAt: null });
  });
});

describe("one agent", () => {
  it("OFF, nothing is read", async () => {
    const c = cap("off", [], { book: () => assert.fail("the book"), price8: () => assert.fail("the price") });
    await c.look(id);
    assert.equal(c.holds, false);
  });

  it("ON, its buys wait from the cap on, for what WE paid in the last 30 days, each operation once", async () => {
    const log: string[] = [], c = cap("on", log);
    trade("0xold", NOON - FEE_WINDOW_SEC - 1, cents(500)); // dropped out a second ago
    trade("0xAA", NOON - 10 * DAY_SEC, cents(150));
    trade("0xaa", NOON - 9 * DAY_SEC, cents(150)); // the same operation, written down by a second hand
    trade("0xbb", NOON - 8 * DAY_SEC, null, cents(900)); // the wallet paid this one itself
    trade("0xcc", NOON - 60, cents(900), null, "0xanother");
    trade("0xdd", NOON - 50, cents(149));
    await c.look(id);
    assert.equal(c.holds, false, "$2.99");
    trade("0xee", NOON - 40, cents(1));
    now += 30;
    await c.look(id);
    assert.equal(c.holds, false, "looked up once a minute");
    now += 30;
    await c.look(id);
    assert.deepEqual([c.holds, c.words()], [true, { paid: "$3.00", opens: "13 January" }]);

    // Thirty days after the oldest it is over, and nobody had to do anything.
    now = NOON - 10 * DAY_SEC + FEE_WINDOW_SEC;
    await c.look(id);
    assert.equal(c.holds, true);
    now += 60;
    await c.look(id);
    assert.equal(c.holds, false);
    assert.deepEqual(log, [
      "[fees] on: we pay up to $3.00 of network fees for an agent in 30 days, then its buys wait",
      "[fees] $3.00 of network fees paid for this agent in 30 days (3 operations), the cap is $3.00: its buys wait until about 13 January; sales, stops and ways out go on",
      "[fees] $1.50 of network fees in the last 30 days: its buys no longer wait",
    ]);
  });

  it("WATCH, it is said and nobody waits", async () => {
    const log: string[] = [], c = cap("watch", log);
    trade("0xaa", NOON - 60, cents(301));
    await c.look(id);
    assert.equal(c.holds, false);
    assert.match(log[1]!, /^\[fees\] \$3\.01 .*its buys would wait until about 23 January/);
    now += 60;
    await c.look(id);
    assert.equal(log.length, 2, "once");
  });

  it("a price or a book that cannot be read changes nothing, and is said once", async () => {
    let price: bigint | null = null, asked = 0, broken = false;
    const log: string[] = [];
    const c = cap("on", log, {
      price8: async () => { asked++; if (price === null) throw new Error("away"); return price; },
      book: () => { if (broken) throw new Error("disk"); return store.costBook(); },
    });
    await c.look(id);
    assert.equal(asked, 0, "no price is asked while there is no fee");
    trade("0xaa", NOON - 60, cents(300));
    const look = async () => { now += 60; await c.look(id); return c.holds; };
    assert.deepEqual([await look(), await look()], [false, false], "before anything is known nobody waits");
    price = ETH;
    assert.equal(await look(), true);
    price = null;
    now += 3600;
    assert.equal(await look(), true, "the last price known stands");
    broken = true;
    assert.deepEqual([await look(), await look()], [true, true]);
    assert.deepEqual(log.filter((l) => l.includes("not counted")), [
      "[fees] not counted (nobody can say what ETH is worth): what was known before stands",
      "[fees] not counted (disk): what was known before stands",
    ]);
  });

  it("another account that is armed begins with its own fees", async () => {
    const c = cap("on");
    trade("0xaa", NOON - 60, cents(300));
    await c.look(id);
    assert.equal(c.holds, true);
    await c.look("0xfresh");
    assert.equal(c.holds, false);
  });

  it("the owner reads what was paid, about when buying starts again, and that selling goes on", () => {
    const said = sellsOnlyForFeesNotice("$3.00", "13 January");
    assert.match(said, /^trading for real, sells only for now: .*\$3\.00 in the last 30 days.*again about 13 January\. Sales go out and are paid for as always/);
    assert.match(said, /nothing for you to sign or send/);
    assert.doesNotMatch(said, /soon|shortly|Turn on|Settings/i);
  });
});

describe("where it is asked", () => {
  const src = readFileSync(new URL("./index.ts", import.meta.url), "utf8");

  it("while its buys wait, a sale and every way out go on", () => {
    const USDG = "0x00000000000000000000000000000000000000dd", COIN = "0x0000000000000000000000000000000000000001", X = "0x00000000000000000000000000000000000000ff";
    const swap = (sellToken: string, buyToken: string) => ({ kind: "swap", target: X, sellToken, buyToken, sellAmountRaw: 1n, notionalUsdg: 1n }) as unknown as TradeIntent;
    const judge = (i: TradeIntent) => admissionRefusal({ level: levelWhile("trade", true), draining: false }, i, { cashToken: USDG, quoteAssets: [USDG] } as never, new Map());
    assert.equal(judge(swap(USDG, COIN)), "rollout-hold");
    for (const i of [swap(COIN, USDG), { kind: "vault-withdraw", target: X, amountUsdg: 1n }, { kind: "transfer", target: USDG, recipient: X, amountUsdg: 1n }] as TradeIntent[]) assert.equal(judge(i), null, i.kind);
  });

  it("only of a buy that we would pay for: on the live rail, while we are the payer, and never of a perp", () => {
    assert.match(src, /feeCap\.holds && !perp && execMode\(\)\.mode === "live" && gasSponsored\(\) && feeSponsor\?\.quotes !== false \? "fees"/);
    assert.match(src, /admissionRefusal\(\{ level: levelNow\(perpIntent\), draining \}/);
    const perps = src.slice(src.indexOf("await perpLane.runRoute("));
    assert.match(perps.slice(0, 1600), /energyEntriesLeft: !energyNow\.enforce \|\| energyNow\.entries\.open,[\s\S]*\n {8}claimEntry,/);
  });

  it("before the owner is told what it may do and before a tick's first buy; nothing about a buy that waits is written down", () => {
    const tick = src.slice(src.indexOf("  async function tick() {"));
    const look = tick.indexOf("if (active) await feeCap.look(active.agentId);");
    assert.ok(look > 0 && look < tick.indexOf("heartbeat(market.blockNumber"), "looked up first");
    assert.equal(tick.split("const energyClaim = entry ? await claimBuy() : null;").length - 1, 2, "the strategy's buys and the class route's");
    assert.match(src, /async function claimBuy\(\)[^{]*\{\s*return buysWait\(\) \? \{ ok: false, day: null, agentId: null \} : claimEntry\(\);/);
    assert.match(src, /async function withholdEntry\(agentId: string\)[^{]*\{\s*if \(buysWait\(\)\) return;/, "and it is not put down to energy");
  });
});
