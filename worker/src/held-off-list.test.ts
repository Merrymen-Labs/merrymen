/**
 * WHAT IS HELD IS WATCHED UNTIL IT IS SOLD, on practice money and on real
 * money, whether its owner still has it on their list or not. It is sold like
 * anything else and never bought, and it holds nothing up.
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { CASH, MERRYMEN_TOKEN, STOCK_TOKENS, type StockToken } from "../../packages/core/src/index";
import { HeldOffList, SILENT_MS } from "./held-off-list";
import { checkPolicy, type AgentLimits, type AgentState, type TradeIntent } from "./policy";

const HOME = mkdtempSync(path.join(os.tmpdir(), "merrymen-held-off-list-"));
process.env.MERRYMEN_HOME = HOME;
const { addTrade, closeStoreForTest, ensureAgent, getPaperBook, heldTokens, initStore, setBasis, setPaperBook, setPositions } = await import("./store");

after(() => {
  closeStoreForTest();
  rmSync(HOME, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

const stock = (symbol: string): StockToken => STOCK_TOKENS.find((t) => t.symbol === symbol)!;
const AAPL = stock("AAPL"), TSLA = stock("TSLA");
const COIN = "0x00000000000000000000000000000000000c0123" as const;
const OTHER = "0x00000000000000000000000000000000000c0456" as const;
const coin = (symbol: string, address: `0x${string}`): StockToken => ({ symbol, name: symbol, address, chainlinkFeed: null, kind: "memecoin", decimals: 9 });
const names = (tokens: readonly StockToken[]) => tokens.map((t) => t.symbol);
const asks = () => {
  const asked: string[] = [];
  let answer: (token: string) => number = () => 9;
  return { asked, says: (f: typeof answer) => (answer = f), read: async (t: string) => (asked.push(t), answer(t)) };
};

describe("what is watched beside the list", () => {
  it("a stock and a coin that leave the list while held stay, as they were, are told once, and go when they are sold", async () => {
    const chain = asks(), beside = new HeldOffList(STOCK_TOKENS, chain.read);
    const held = [{ symbol: TSLA.symbol, token: TSLA.address }, { symbol: "PEPE", token: COIN }];
    assert.deepEqual(await beside.look([AAPL, TSLA, coin("PEPE", COIN)], held), { left: [], letGo: [] });
    assert.deepEqual(names(beside.tokens), []);

    const { left } = await beside.look([AAPL], held);
    assert.deepEqual(names(left), [TSLA.symbol, "PEPE"]);
    assert.deepEqual(beside.tokens, [TSLA, coin("PEPE", COIN)], "with its feed, its kind and its decimals");
    assert.deepEqual(chain.asked, [], "nothing had to be asked for that");

    assert.deepEqual((await beside.look([AAPL], held)).left, [], "told once");
    await beside.look([AAPL], held.slice(1));
    assert.deepEqual(names(beside.tokens), ["PEPE"], "sold, so it is gone");
    await beside.look([AAPL, coin("PEPE", COIN)], held.slice(1));
    assert.deepEqual(names(beside.tokens), [], "back on the list");
  });

  it("after a restart a coin nobody knows is asked for its decimals, once, and again when it did not answer", async () => {
    const chain = asks(), beside = new HeldOffList(STOCK_TOKENS, chain.read);
    const held = [{ symbol: "PEPE", token: COIN }];
    chain.says(() => { throw new Error("no answer"); });
    await beside.look([AAPL], held);
    assert.deepEqual(names(beside.tokens), [], "18 is not assumed");
    chain.says(() => 9);
    assert.deepEqual((await beside.look([AAPL], held)).left, [], "it did not leave the list now");
    assert.deepEqual(beside.tokens, [coin("PEPE", COIN)]);
    await beside.look([AAPL], held);
    assert.equal(chain.asked.length, 2);
  });

  it("never the cash, never the energy reserve, nothing without an address, and no name that belongs to another", async () => {
    const chain = asks(), beside = new HeldOffList(STOCK_TOKENS, chain.read);
    await beside.look([AAPL, coin("WIF", OTHER)], [
      { symbol: "USDG", token: CASH.USDG },
      { symbol: "MERRYMEN", token: MERRYMEN_TOKEN.address },
      { symbol: "GONE", token: null },
      { symbol: "ODD", token: "0x12" },
      { symbol: "RENAMED", token: AAPL.address },
      { symbol: TSLA.symbol.toLowerCase(), token: COIN },
      { symbol: "wif", token: COIN },
    ]);
    assert.deepEqual(names(beside.tokens), []);
  });

  it("when the book does not say what it holds, what was watched stays", async () => {
    const beside = new HeldOffList(STOCK_TOKENS, asks().read);
    await beside.look([AAPL], [{ symbol: TSLA.symbol, token: TSLA.address }, { symbol: "PEPE", token: COIN }]);
    await beside.look([AAPL, TSLA], null);
    assert.deepEqual(names(beside.tokens), ["PEPE"]);
  });

  it("a contract that has not answered for its balance for a day is let go of, and nobody else's silence counts", async () => {
    let now = 1_000;
    const beside = new HeldOffList(STOCK_TOKENS, asks().read, () => now);
    const held = [{ symbol: "PEPE", token: COIN }], look = () => beside.look([AAPL], held);
    await look();
    const all = [AAPL, ...beside.tokens];
    // The whole reading came back empty: that says nothing about one coin.
    beside.heard(all, [AAPL.symbol, "PEPE"]);
    now += SILENT_MS * 2;
    assert.deepEqual((await look()).letGo, []);
    // Silent, heard again, and silent for a day.
    beside.heard(all, ["PEPE"]);
    now += SILENT_MS;
    beside.heard(all, []);
    now += 1;
    beside.heard(all, ["PEPE"]);
    now += SILENT_MS;
    beside.heard(all, ["PEPE"]);
    assert.deepEqual((await look()).letGo, [], "a day, not less");
    now += 1;
    assert.deepEqual(names((await look()).letGo), ["PEPE"]);
    assert.deepEqual(names(beside.tokens), []);
    assert.deepEqual(await look(), { left: [], letGo: [] }, "told once");
    // Its owner puts it back on the list, and takes it off again.
    await beside.look([AAPL, coin("PEPE", COIN)], held);
    await look();
    assert.deepEqual(names(beside.tokens), ["PEPE"]);
  });

  it("only what is on the list and has a feed is worth waiting for a price", async () => {
    const beside = new HeldOffList(STOCK_TOKENS, asks().read);
    const list = [AAPL, coin("PEPE", COIN)];
    assert.equal(beside.waitsForPrice(AAPL.address.toLowerCase(), list), true);
    assert.equal(beside.waitsForPrice(COIN, list), false, "never had one");
    assert.equal(beside.waitsForPrice(TSLA.address, list), false, "nobody looked at it");
    await beside.look([], [{ symbol: AAPL.symbol, token: AAPL.address }]);
    assert.equal(beside.waitsForPrice(AAPL.address, [AAPL]), false, "watched only because it is held");
  });
});

describe("what the book holds", () => {
  const A = "0x8e93ba0000000000000000000000000000000001";
  const buy = (over: object) => ({
    agent_id: A, kind: "swap", target: COIN, sell_token: CASH.USDG, buy_token: COIN, amount_usdg: 5, status: "landed" as const,
    fill_side: "buy" as const, fill_symbol: "PEPE", ...over,
  });

  it("practice money: every share, at the address it was bought at", async () => {
    await initStore();
    assert.deepEqual(await heldTokens(A, "paper"), []);
    await ensureAgent({ smartAccount: A, owner: A, sessionKeyAddress: A, serialized: "test", caps: {}, grantedAt: 1, expiresAt: 2_000_000_000, chainId: 4663 } as never);
    await setPaperBook(A, { ...(await getPaperBook(A, 1_000)), shares: { TSLA: { token: TSLA.address, shares: 0.5 }, SOLD: { token: OTHER, shares: 0 } } });
    assert.deepEqual(await heldTokens(A, "paper"), [{ symbol: "TSLA", token: TSLA.address }]);
    assert.deepEqual(await heldTokens(A, "live"), [], "one book is not the other");
  });

  it("real money: every cost still open, down to a cent, at the address of its position, or of the last buy under that name", async () => {
    await setBasis(A, "live", "TSLA", { qtyRaw: 10n ** 18n, costUsdg: 5_000_000n });
    await setBasis(A, "live", "PEPE", { qtyRaw: 10n ** 18n, costUsdg: 10_000n });
    await setBasis(A, "live", "DUST", { qtyRaw: 3n, costUsdg: 9_999n });
    await setBasis(A, "live", "WHERE", { qtyRaw: 10n ** 18n, costUsdg: 5_000_000n });
    await setPositions(A, [{ symbol: "TSLA", token: TSLA.address, rawBalance: 10n ** 18n, uiMultiplier: 10n ** 18n, priceUsd: 5, priceStale: false, priceSource: "chainlink", valueUsdg: 5 }]);
    await addTrade(buy({ buy_token: OTHER, tx_hash: "0x01", created_at: 1 }) as never);
    await addTrade(buy({ tx_hash: "0x02" }) as never);
    await addTrade(buy({ buy_token: OTHER, tx_hash: "0x03", status: "rejected" }) as never);
    const held = (await heldTokens(A, "live")).sort((a, b) => a.symbol.localeCompare(b.symbol));
    assert.deepEqual(held, [
      { symbol: "PEPE", token: COIN },
      { symbol: "TSLA", token: TSLA.address },
      { symbol: "WHERE", token: null },
    ]);
  });
});

describe("what is only held is only sold", () => {
  const NOW = 1_800_000_000, ROUTER = "0x1111111111111111111111111111111111111111" as const;
  const limits: AgentLimits = {
    perTradeUsdg: 1_000_000_000n, dailyUsdg: 10_000_000_000n, allowedTargets: [ROUTER], allowedAssets: [CASH.USDG as `0x${string}`, TSLA.address, AAPL.address],
    sellableAssets: [CASH.USDG, TSLA.address, AAPL.address], quoteAssets: [CASH.USDG], cashToken: CASH.USDG, exitOnly: [TSLA.address],
    maxDrawdownBps: 1_000, expiresAt: NOW + 86_400, maxOpsPerDay: 1_000,
    trencherVault: ROUTER, knownTrencherAssets: [TSLA.address],
  } as AgentLimits;
  const state: AgentState = { spentTodayUsdg: 0n, opsToday: 0, highWaterMarkUsdg: 0n, equityUsdg: 0n, nowSec: NOW };
  const swap = (sellToken: string, buyToken: string, over: object = {}) =>
    ({ kind: "swap", target: ROUTER, sellToken, buyToken, sellAmountRaw: 5_000_000n, notionalUsdg: 5_000_000n, ...over }) as TradeIntent;

  it("no more of it is bought, by whichever way, and the sale goes through", () => {
    const refused = checkPolicy(swap(CASH.USDG, TSLA.address.toLowerCase()), limits, state);
    assert.equal(!refused.ok && refused.rule, "asset-allowlist");
    assert.match(!refused.ok ? refused.detail : "", /no longer on your list/);
    const byVault = checkPolicy(swap(CASH.USDG, TSLA.address, { custody: "trencher" }), limits, state);
    assert.equal(!byVault.ok && byVault.rule, "asset-allowlist");
    assert.deepEqual(checkPolicy(swap(TSLA.address, CASH.USDG), limits, state), { ok: true });
    assert.deepEqual(checkPolicy(swap(CASH.USDG, AAPL.address), limits, state), { ok: true }, "what is on the list is bought as ever");
  });
});

describe("the tick", () => {
  const SRC = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
  const between = (from: string, to: string) => {
    const a = SRC.indexOf(from), b = SRC.indexOf(to, a);
    assert.ok(a >= 0 && b > a, `${from} … ${to}`);
    return SRC.slice(a, b);
  };

  it("looks at what is held before it reads a price, on either route, and again when the settings change", () => {
    const tick = between("const discovered = autoTrench.tokens.filter", "const market = await readMarketSafety();");
    assert.match(tick, /await watchList\(base, discovered\);/);
    assert.match(tick, /await watchList\(watchTokensFor\(cfg\.basketSymbols,cfg\.customTokens,officialCoins\(\)\)\);/);
    assert.match(between("if (nextStrat !== stratKey) {", "stratKey = nextStrat;"), /await watchList\(watchTokens\);/);
  });

  it("the limits say what is only held wherever they are made, and never take in what the route for new coins found", () => {
    const made = between("async function watchList(", "// ── paper trading plumbing");
    assert.match(made, /limitsFromGrant\(a\.grant, \[\.\.\.list, \.\.\.beside\.tokens\], /);
    assert.match(made, /a\.limits = \{ \.\.\.limits, [^\n]*\.\.\.only \};/);
    assert.match(between("      limits: {\n        ...limitsFromGrant(", "deadPolicy,"), /\.\.\.onlySold\(\),/);
  });

  it("what waits for no price is carried at what was paid, on practice money and on real money", () => {
    assert.match(SRC, /if \(beside\.waitsForPrice\(p\.token, watchTokens\)\) missingPrice\.push\(p\.symbol\);\s*else unpricedByDesign\.push\(p\.symbol\);/);
    const real = between("const waits = (symbol: string) =>", "unreadHeldOf({");
    assert.match(real, /unpricedByDesign\.push\(\.\.\.missingPrice\.filter\(\(s\) => !waits\(s\)\)\);\s*missingPrice = missingPrice\.filter\(waits\);/);
    assert.match(real, /if \(!posRead\.readFailed\) beside\.heard\(watchTokens, unreadPositions\);/);
  });

  it("an open cost is never closed on the word of an address that was looked up", () => {
    assert.match(SRC, /watched: watchTokens\.map\(\(t\) => t\.symbol\)\.filter\(\(s\) => !beside\.tokens\.some\(\(t\) => t\.symbol === s\)\),/);
  });
});
