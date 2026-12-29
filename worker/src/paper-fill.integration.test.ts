/**
 * THE PRACTICE BOOK AND ITS COST BASIS, FILL AFTER FILL: index.ts's own
 * statements over the real store and the real engine.
 *
 * They are closures inside main(), so their text is cut out of index.ts here, as
 * real-books.integration.test.ts does with the books of the real account. What
 * went wrong: a part sale rounded what is left while the basis kept it exact,
 * and half of all last sales had more to sell than they had a cost for, so they
 * lost their result and the owner read that a purchase was booked too low.
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HOME = mkdtempSync(path.join(os.tmpdir(), "merrymen-paper-fill-"));
process.env.MERRYMEN_HOME = HOME;
const store = await import("./store");
const { CASH, STOCK_TOKENS } = await import("../../packages/core/src/index");
after(() => rmSync(HOME, { recursive: true, force: true }));

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = readFileSync(path.join(HERE, "index.ts"), "utf8");
function cut(start: string, end: string): string {
  const at = SRC.indexOf(start);
  assert.ok(at >= 0, `index.ts still has: ${start}`);
  assert.equal(SRC.indexOf(start, at + 1), -1, `only once: ${start}`);
  const stop = SRC.indexOf(end, at);
  assert.ok(stop > at, `and after it: ${end}`);
  return SRC.slice(at, stop + end.length);
}
const from = (rel: string) => JSON.stringify(pathToFileURL(path.resolve(HERE, rel)).href);

writeFileSync(path.join(HOME, "lifted.mts"), `
import { CASH } from ${from("../../packages/core/src/index.ts")};
import { applyPaperIntent } from ${from("./paper.ts")};
import { applyFill } from ${from("./basis.ts")};
import { getBasis, getPaperBook, setBasis, setPaperBook } from ${from("./store.ts")};
const usdg = (n) => BigInt(Math.round(n * 1e6));
const usdgNum = (n) => Number(n) / 1e6;
export function practice(agentId, watchTokens, prices) {
  const events = [];
  const addEvent = async (_id, level, text) => { events.push({ level, text }); };
  const cfg = { paperStartUsdg: 1_000, slippageBps: 30, strategy: "steady-basket" };
  const perpLane = { serial: (work) => work() };
  const vaultMemory = { forget: () => {} };
  const lastLiquidityUsd = new Map(), buysOntoDust = () => false, clearTrenchEntry = async () => {}, setTrenchEntry = async () => {};
  const paperPriceOf = (token) => ({ priceUsd: prices.get(token), stale: false });
${cut("  const paperSymbolOf = (", " ?? null;\n")}
${cut("  let lastMultipliers: ", ";\n")}
${cut("  const paperMultiplierOf = (", "\n  };\n")}
${cut("  const paperPositionsOf = (", "}));\n")}
${cut("  async function bookFill(", "\n  }\n")}
  return {
    events,
    multipliers: (m) => { lastMultipliers = m; },
    /** measuredPx: what the buy's rehearsal brought for it (buy-rehearsal.ts), or what a coin's sale would bring now, in soldFor. */
    async fill(intent, notional, measuredPx = null, soldFor = null) {
${cut("      const { fill } = await perpLane.serial(async () => {\n        const bookRow", '}, "spot paper fill");\n')}
      if (!fill.ok) return { refused: fill.reason };
${cut("        // The sale that empties a holding", "          : null;\n")}
${cut("        // The paper book rounds share counts", "\n        }\n")}
      return { ...booked };
    },
    /** What a check does with a book it has read, before anything is valued. */
    async check(mults) {
      const bookRow = await getPaperBook(agentId, cfg.paperStartUsdg);
${cut("      // A holding from before \`unit\` is counted", "\n      }\n")}
      return bookRow;
    },
  };
}
`);
const { practice } = (await import(pathToFileURL(path.join(HOME, "lifted.mts")).href)) as { practice: (id: string, tokens: unknown, prices: Map<string, number>) => any };

const NVDA = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!;
const USDG = CASH.USDG as `0x${string}`;
const usd = (n: number) => BigInt(Math.round(n * 1e6));
let made = 0;
async function agent(multiplier = 1.0007751591646306) {
  const id = `0x${(++made).toString(16).padStart(40, "b")}`;
  await store.ensureAgent({ smartAccount: id, owner: `0x${"f".repeat(40)}`, sessionKeyAddress: `0x${"e".repeat(40)}`, chainId: 4663, caps: { perTradeUsdg: 25, dailyUsdg: 100, expiryDays: 14, maxDrawdownPct: 10, maxOpsPerDay: 24 }, grantedAt: 1_780_000_000, expiresAt: 2_000_000_000 } as never);
  const prices = new Map<string, number>([[NVDA.address, 100]]);
  const p = practice(id, [NVDA], prices);
  const mults = (m: number) => new Map([["NVDA", BigInt(Math.round(m * 1e18))]]);
  p.multipliers(mults(multiplier));
  const swap = (sellToken: string, buyToken: string, amount: number, measuredPx: number | null = null) => p.fill({ kind: "swap", target: NVDA.address, sellToken, buyToken, sellAmountRaw: 0n, notionalUsdg: usd(amount) }, usd(amount), measuredPx);
  return {
    p, prices, mults,
    buy: (amount: number, measuredPx?: number) => swap(USDG, NVDA.address, amount, measuredPx),
    sell: (amount: number) => swap(NVDA.address, USDG, amount),
    held: async () => (await store.getPaperBook(id, 1_000)).shares.NVDA,
    basis: () => store.getBasis(id, "paper", "NVDA"),
    /** As a write of it that never arrived leaves it. */
    basisIs: (b: { qtyRaw: bigint; costUsdg: bigint }) => store.setBasis(id, "paper", "NVDA", b),
    cash: async () => (await store.getPaperBook(id, 1_000)).cashUsdg,
    async store(shares: Record<string, unknown>) {
      await store.getPaperBook(id, 1_000); // opens it
      await store.setPaperBook(id, { cashUsdg: 900, vaultUsdg: 0, hwmUsdg: 0, shares } as never);
    },
  };
}

describe("a buy that was rehearsed first", () => {
  it("is filled with what the rehearsal brought, and slippage is not taken from it a second time", async () => {
    const a = await agent(1);
    await a.buy(50, 125);
    assert.ok(Math.abs((await a.held())!.shares - 0.4) < 1e-9, "50 dollars at the 125 it measured, and not at the price of 100");
  });
  it("is still refused when the coin has no price of its own: a measured one does not replace it", async () => {
    const a = await agent(1);
    a.prices.set(NVDA.address, 0);
    assert.ok((await a.buy(50, 125)).refused);
  });
});

describe("a coin that is sold", () => {
  it("brings what its pools would pay, all of it and nothing more taken off, also when the book has no price for it", async () => {
    const a = await agent(1);
    await a.buy(50, 100);
    a.prices.set(NVDA.address, 0);
    const sold = await a.p.fill({ kind: "swap", target: NVDA.address, sellToken: NVDA.address, buyToken: USDG, sellAmountRaw: 5n * 10n ** 17n, notionalUsdg: usd(48) }, usd(48), 88, usd(44));
    assert.deepEqual([sold.refused, await a.held(), await a.cash(), sold.realized_pnl_usdg], [undefined, undefined, 994, -6]);
  });
});

describe("part sales, and the last one", () => {
  it("the last sale has its result, the results are what the cash says, and nobody is told that a purchase was booked too low", async () => {
    // A price and an amount that leave more than six places at every step.
    for (let n = 0; n < 24; n++) {
      const a = await agent(n % 2 ? 1 : 1.0007751591646306);
      a.prices.set(NVDA.address, 131.7 + n * 7.31);
      assert.equal((await a.buy(97.13)).fill_side, "buy");
      const results: (number | null)[] = [];
      for (const part of [13.37, 11.11, 23.45].slice(0, 1 + (n % 3))) results.push((await a.sell(part)).realized_pnl_usdg);
      const left = await a.held(), basis = await a.basis();
      assert.ok(Math.abs(left!.shares - Number(basis.qtyRaw) / 1e18) < 1e-8, `book and basis hold the same after part sales, ${n}`);
      results.push((await a.sell(500)).realized_pnl_usdg);
      assert.equal(await a.held(), undefined, "nothing is left");
      assert.deepEqual(await a.basis(), { qtyRaw: 0n, costUsdg: 0n });
      assert.ok(results.every((r) => typeof r === "number"), `every sale has its result, ${n}: ${results}`);
      const made = (results as number[]).reduce((x, y) => x + y, 0);
      assert.ok(Math.abs(made - ((await a.cash()) - 1_000)) < 1e-5, `${made} is what the cash moved by, ${n}`);
      assert.deepEqual(a.p.events, []);
    }
  });

  it("A BASIS THAT LACKS A PURCHASE OR A SALE is not made whole by the last sale: no gain or loss comes from the gap", async () => {
    const a = await agent();
    await a.buy(100);
    const one = await a.basis();
    await a.buy(100);
    await a.basisIs(one);
    assert.equal((await a.sell(500)).realized_pnl_usdg, undefined, "half of it was bought at a price nobody wrote down");
    const b = await agent();
    await b.buy(200);
    const whole = await b.basis();
    await b.sell(100);
    await b.basisIs(whole);
    const lost = (await b.sell(500)).realized_pnl_usdg;
    assert.ok(typeof lost === "number" && lost < 0 && lost > -2, `what this sale lost, and not what the one before it brought: ${lost}`);
  });

  it("a sale of what no purchase is on record for still says that its result is unknown", async () => {
    const a = await agent();
    await a.store({ NVDA: { token: NVDA.address, shares: 0.5, unit: 1 } });
    const sold = await a.sell(500);
    assert.deepEqual([sold.fill_side, sold.realized_pnl_usdg], ["sell", undefined]);
    assert.equal(a.p.events.length, 1);
    assert.match(a.p.events[0].text, /no cost basis on record/);
  });
});

describe("the multiplier a holding is counted at", () => {
  it("is kept with it by the fill, so a split is not a gain", async () => {
    const a = await agent(1.5);
    await a.buy(90);
    assert.equal((await a.held())!.unit, 1, "a new holding is counted in tokens");
    assert.equal((await a.p.check({ multipliers: a.mults(3) })).shares.NVDA.unit, 1, "and a later check leaves it alone");
  });

  it("is the one it is first seen with where an older worker kept none, once and for all, and unread is no number", async () => {
    const a = await agent();
    await a.store({ NVDA: { token: NVDA.address, shares: 0.5 } });
    assert.equal((await a.p.check({ multipliers: new Map() })).shares.NVDA.unit, undefined);
    assert.equal((await a.held())!.unit, undefined, "nothing was guessed");
    assert.equal((await a.p.check({ multipliers: a.mults(1.25) })).shares.NVDA.unit, 1.25, "this check counts with it");
    assert.equal((await a.held())!.unit, 1.25, "and it is kept");
    assert.equal((await a.p.check({ multipliers: a.mults(2.5) })).shares.NVDA.unit, 1.25);
  });
});
