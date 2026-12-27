/**
 * The whole way through: real permissions, settings and ledger rows, the real
 * checks, and a market and a chain that never touch a network.
 */
import assert from "node:assert/strict";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, before, beforeEach, test, type TestContext } from "node:test";
import { CASH, GRANT_TRENCHER, MERRYMEN_TOKEN, STOCK_TOKENS, TRADEABLE_SYMBOLS, TRADEABLE_V2, type StoredGrant } from "@merrymen/core";
import { fakeChain } from "@/lib/chain-testing";
import type { MarketData } from "@/lib/market";
import type { DiscoveryRow } from "@/lib/read-discoveries";
import { ACCOUNT_A, ACCOUNT_B, grantOf, insert, insertAgent, openTestInstall, OWNER_A, OWNER_B, OWNER_NONE, type TestInstall } from "@/lib/route-testing";
import { setMarketReadersForTest, type MarketReaders, type PoolsSnapshot } from "@/lib/services/market-intel";
import { getGrantStore } from "../../../../../worker/src/grant-store";
import { getIdentityStore } from "../../../../../worker/src/identity-store";
import { getSettingsStore } from "../../../../../worker/src/settings-store";
import { emptyGeckoBuckets } from "../../../../../worker/src/venues/geckoterminal";
import { GET } from "./route";

type Address = `0x${string}`;
const now = () => Math.floor(Date.now() / 1000);
const stock = (symbol: string) => STOCK_TOKENS.find((t) => t.symbol === symbol)!.address.toLowerCase();
const NVDA = stock("NVDA");
const AAPL = stock("AAPL");
const NO_POOL = STOCK_TOKENS.find((t) => !(TRADEABLE_SYMBOLS as readonly string[]).includes(t.symbol))!.address.toLowerCase();
const PEPE = `0x${"11".repeat(20)}`;
const FAKE_NVDA = `0x${"22".repeat(20)}`;
const CURVE = `0x${"33".repeat(20)}`;
const THIN = `0x${"44".repeat(20)}`;
const DEPTHLESS = `0x${"55".repeat(20)}`;
const UNLISTED = `0x${"66".repeat(20)}`;
const FAKE_DOLLARS = `0x${"7a".repeat(20)}`;

function pool(token: string, name: string, over: Partial<DiscoveryRow> = {}): DiscoveryRow {
  return {
    token, name, venue: "uniswap", priceUsd: 0.01, reserveUsd: 40_000, fdvUsd: 1, volume24hUsd: 80_000, change24hPct: 1, buyers24h: 150, ageDays: 3,
    graduated: false, onCurve: false, verdict: null, buckets: emptyGeckoBuckets(), poolId: `0x${"ab".repeat(20)}`, dex: "uniswap", ...over,
  };
}
const ROWS = [
  pool(PEPE, "PEPE / WETH 1%"),
  pool(FAKE_NVDA, "NVDA / USDG 1%"),
  pool(CURVE, "CRV / USDG 1%", { onCurve: true, reserveUsd: 4_100 }),
  pool(THIN, "THIN / WETH 1%", { reserveUsd: 9_000 }),
  pool(DEPTHLESS, "DEEP / WETH 1%", { reserveUsd: null }),
  pool(FAKE_DOLLARS, "USDG / WETH 1%"),
];
const market = { asked: 0, stocksAsked: 0 };
function readers(over: Partial<MarketReaders> = {}, paused: boolean | null = false): MarketReaders {
  const never = async () => { throw new Error("not for this address"); };
  return {
    pools: async (): Promise<PoolsSnapshot> => { market.asked += 1; return { byToken: new Map(ROWS.map((r) => [r.token, r])), asked: 3, reached: 3, truncated: false, nowSec: now() }; },
    stocks: async (): Promise<MarketData> => {
      market.stocksAsked += 1;
      return {
        fetchedAt: now(),
        tokens: STOCK_TOKENS.map((t) => ({
          symbol: t.symbol, name: t.name, kind: t.kind, address: t.address, logo: "", priceUsd: 1, priceUpdatedAt: now(), paused, uiMultiplier: 1, rialtoLiquid: null, volume24hUsd: null, holders: null,
        })),
      };
    },
    discoveries: never, candles: never, evidence: never, ...over,
  };
}

/** What a coin calls itself comes from its contract. A test names its own coins: what was read once is kept. */
const chain = fakeChain();
let coinsMade = 0;
function coin(symbol?: string, decimals = 18): Address {
  coinsMade += 1;
  const address: Address = `0xc0${coinsMade.toString(16).padStart(38, "0")}`;
  if (symbol !== undefined) chain.coins.set(address, { symbol, decimals });
  return address;
}

let it: TestInstall;
before(async () => { it = await openTestInstall(); });
after(() => { setMarketReadersForTest(null); it.close(); });
beforeEach(() => {
  it.hosted(true);
  Object.assign(market, { asked: 0, stocksAsked: 0 });
  chain.reset();
  setMarketReadersForTest(readers());
});

let people = 0;
/** Somebody new with an agent that works: signed, reporting, trading for real, with money. */
async function somebody(o: { grant?: Partial<StoredGrant>; settings?: Record<string, unknown>; row?: Record<string, string | number | null> } = {}): Promise<Address> {
  people += 1;
  const owner: Address = `0x${String(people).padStart(40, "d")}`;
  const account: Address = `0x${String(people).padStart(40, "e")}`;
  await getGrantStore("spot").put(owner, grantOf(account, { grantFeatures: [TRADEABLE_V2], ...o.grant }));
  await getIdentityStore().ensure(owner, account);
  await getSettingsStore("spot").put(owner, { liveTradingEnabled: true, ...o.settings });
  works(account, o.row);
  return owner;
}
function works(account: string, over: Record<string, string | number | null> = {}): void {
  insertAgent(it.ledger, account, { status: "armed", beat_at: now() - 30, live_blocker: null, sponsor_gas: 0, ...over });
  insert(it.ledger, "equity", { agent_id: account, eth_wei: "5", cash_usdg: 100, vault_usdg: 0, equity_usdg: 100, mode: "live", at: now() - 60 });
}

interface Answer { can: string; code: string; say: string; whose: string; fix: string | null; token?: { symbol: string; decimals: number } | null }
async function ask(as: Address | null, addresses: string | readonly string[], url = "/api/eligible") {
  const res = await GET(it.request(`${url}?addresses=${typeof addresses === "string" ? addresses : addresses.join(",")}`, as));
  return { status: res.status, cache: res.headers.get("cache-control"), retry: res.headers.get("retry-after"), body: (await res.json()) as { asOf: number; coins: Record<string, Answer>; code?: string } };
}
const about = async (as: Address, address: string) => (await ask(as, address)).body.coins[address]!;
const short = ({ can, code, whose, fix }: Answer) => [can, code, whose, fix];
const listed = (symbol: string, address: string) => ({ symbol, address, decimals: 18 });

test("what is not a coin to buy is said first, even to somebody without an agent", async () => {
  const energy = MERRYMEN_TOKEN.address.toLowerCase(), dollars = CASH.USDG.toLowerCase();
  const { body } = await ask(OWNER_NONE, [energy, dollars, PEPE]);
  assert.deepEqual(short(body.coins[energy]!), ["no", "my-energy", "nobody", null]);
  assert.deepEqual(short(body.coins[dollars]!), ["no", "my-dollars", "nobody", null]);
  assert.deepEqual(short(body.coins[PEPE]!), ["no", "never-signed", "owner", "sign"]);
});

test("a stock: ready, not in the basket, never sellable, halted, or newer than the permission", async () => {
  const owner = await somebody();
  assert.deepEqual(short(await about(owner, NVDA)), ["yes", "ready", "nobody", null]);
  assert.deepEqual(short(await about(owner, AAPL)), ["no", "not-in-basket", "owner", "basket"]);
  assert.deepEqual(short(await about(owner, NO_POOL)), ["no", "no-way-out", "nobody", null]);
  const older = await somebody({ grant: { grantFeatures: [] } });
  assert.deepEqual(short(await about(older, NVDA)), ["yes", "ready", "nobody", null], "every permission covers this one");
  assert.deepEqual(short(await about(older, AAPL)), ["no", "old-permission", "owner", "sign"]);
  setMarketReadersForTest(readers({}, true));
  assert.deepEqual(short(await about(owner, NVDA)), ["no", "halted", "nobody", null]);
  setMarketReadersForTest(readers({}, null));
  assert.deepEqual(short(await about(owner, NVDA)), ["unknown", "not-checked", "nobody", null], "whether it is halted was not read");
  setMarketReadersForTest(readers({ stocks: async () => { throw new Error("the chain did not answer"); } }));
  assert.equal((await about(owner, NVDA)).code, "not-checked");
});

test("a coin: allowed is both on the list and covered by the signature", async () => {
  const nobody = await somebody();
  assert.deepEqual(short(await about(nobody, PEPE)), ["no", "not-allowed", "owner", "list-and-sign"]);
  const onList = await somebody({ settings: { customTokens: [listed("PEPE", PEPE)] } });
  assert.deepEqual(short(await about(onList, PEPE)), ["no", "not-signed-yet", "owner", "sign"]);
  const covered = await somebody({ grant: { grantFeatures: [TRADEABLE_V2], grantTokens: [PEPE] } });
  assert.deepEqual(short(await about(covered, PEPE)), ["no", "not-on-list", "owner", "list"]);
  const both = await somebody({ settings: { customTokens: [listed("PEPE", PEPE)] }, grant: { grantTokens: [PEPE] } });
  const answer = await about(both, PEPE);
  assert.deepEqual(short(answer), ["yes", "ready", "nobody", null]);
  assert.match(answer.say, /checked again when I try/);
});

test("its own hunt for new coins is not the owner's order", async () => {
  const hunter = await somebody({
    grant: { grantFeatures: [TRADEABLE_V2, GRANT_TRENCHER], trencherVaultAddress: `0x${"77".repeat(20)}` } as Partial<StoredGrant>,
    settings: { strategy: "trencher", trencherFastEnabled: true, trencherLiveEnabled: true },
  });
  assert.deepEqual(short(await about(hunter, PEPE)), ["no", "only-by-myself", "owner", "list-and-sign"]);
});

test("a name that another coin has is never a coin to add", async () => {
  const owner = await somebody({
    settings: { customTokens: [listed("PEPE", PEPE), listed("PEPE", UNLISTED)] },
    grant: { grantTokens: [PEPE, UNLISTED] },
  });
  assert.deepEqual(short(await about(owner, FAKE_NVDA)), ["no", "shared-name", "nobody", null]);
  assert.deepEqual(short(await about(owner, UNLISTED)), ["no", "shared-name", "nobody", null], "the worker drops the second of a name");
  assert.deepEqual(short(await about(owner, FAKE_DOLLARS)), ["no", "shared-name", "nobody", null], "it calls itself the dollars");
  assert.equal((await about(owner, PEPE)).code, "ready");
});

test("a coin that goes on the list comes with what the list needs, from its own contract", async () => {
  const [hats, boots] = [coin("HATS", 9), coin("$BOO TS", 6)];
  setMarketReadersForTest(readers({ pools: async () => ({ byToken: new Map([[hats, pool(hats, "SHOES / WETH 1%")]]), asked: 3, reached: 3, truncated: false, nowSec: now() }) }));
  const { body } = await ask(await somebody(), [hats, boots]);
  assert.deepEqual(body.coins[hats], { can: "no", code: "not-allowed", say: "You haven't allowed me to touch this one.", whose: "owner", fix: "list-and-sign", token: { symbol: "HATS", decimals: 9 } });
  assert.deepEqual(body.coins[boots]!.token, { symbol: "BOOTS", decimals: 6 });
  const covered = await about(await somebody({ grant: { grantTokens: [hats] } }), hats);
  assert.deepEqual([covered.code, covered.fix, covered.token], ["not-on-list", "list", { symbol: "HATS", decimals: 9 }]);
  const hunter = await somebody({
    grant: { grantFeatures: [TRADEABLE_V2, GRANT_TRENCHER], trencherVaultAddress: `0x${"77".repeat(20)}` } as Partial<StoredGrant>,
    settings: { strategy: "trencher", trencherFastEnabled: true, trencherLiveEnabled: true },
  });
  const found = await about(hunter, hats);
  assert.deepEqual([found.code, found.fix, found.token], ["only-by-myself", "list-and-sign", { symbol: "HATS", decimals: 9 }]);
});

test("nothing else carries a name, and the chain is not asked for one", async () => {
  const [ready, unsigned, held] = [coin("READY"), coin("UNSIGNED"), coin("HELD")];
  const owner = await somebody({ settings: { customTokens: [listed("READY", ready), listed("UNSIGNED", unsigned)] }, grant: { grantTokens: [ready] } });
  const { body } = await ask(owner, [ready, unsigned, NVDA, AAPL, NO_POOL, MERRYMEN_TOKEN.address.toLowerCase(), CASH.USDG.toLowerCase()]);
  assert.deepEqual(Object.values(body.coins).map((c) => c.code), ["not-checked", "not-signed-yet", "ready", "not-in-basket", "no-way-out", "my-energy", "my-dollars"]);
  const others = [(await ask(OWNER_NONE, held)).body.coins[held]!, await about(await somebody({ row: { live_blocker: "rollout-hold", mode: "paper" } }), held)];
  assert.deepEqual(others.map((c) => c.code), ["never-signed", "rollout-hold"]);
  for (const answer of [...Object.values(body.coins), ...others]) assert.equal("token" in answer, false, answer.code);
  assert.equal(chain.asked.requests, 0);
});

test("a name that cannot be read is null, never made up, and the other coins keep theirs", async () => {
  const [good, empty, jewel, odd] = [coin("GOOD"), coin(), coin("\u{1f48e}"), coin("ODD", 255)];
  const { status, body } = await ask(await somebody(), [empty, jewel, good, odd, NVDA]);
  assert.equal(status, 200);
  assert.deepEqual([empty, jewel, good, odd].map((a) => body.coins[a]!.token), [null, null, { symbol: "GOOD", decimals: 18 }, null]);
  for (const a of [empty, jewel, good, odd]) assert.deepEqual(short(body.coins[a]!), ["no", "not-allowed", "owner", "list-and-sign"]);
  assert.equal(body.coins[NVDA]!.code, "ready");
});

test("a chain that refuses costs an answer nothing but the names, and the next one who asks gets them", async () => {
  const owner = await somebody();
  const late = coin("LATE");
  for (const trouble of [async () => new Response("slow down", { status: 429 }), async () => { throw new Error("no way out of here"); }]) {
    chain.trouble = trouble;
    const { status, body } = await ask(owner, [late, NVDA]);
    assert.deepEqual([status, body.coins[late]!.code, body.coins[late]!.token, body.coins[NVDA]!.code], [200, "not-allowed", null, "ready"]);
  }
  chain.trouble = null;
  assert.deepEqual((await about(owner, late)).token, { symbol: "LATE", decimals: 18 });
});

/** Lets everything run that waits for no clock. */
const settle = async () => { for (let n = 0; n < 50; n += 1) await new Promise((r) => setImmediate(r)); };
/** For as long as a slow machine needs, and no longer than ten seconds of the real clock. */
const until = async (so: () => boolean) => { const began = performance.now(); while (!so() && performance.now() - began < 10_000) await new Promise((r) => setImmediate(r)); };
/** The clock that no test holds still. */
const really = globalThis.setTimeout;
/** Moves the held clock on by a thousandth at a time, with real time in between, until it is so: a slow machine takes longer to get there, and the clock must not run ahead of it. Half a held second at the most. */
const tickUntil = async (t: TestContext, so: () => boolean) => {
  for (let n = 0; n < 500 && !so(); n += 1) { await new Promise((r) => really(r, 2)); await settle(); if (!so()) t.mock.timers.tick(1); }
};

test("a chain that does not answer is waited for two seconds, and its name comes to the next one who asks", async (t) => {
  const owner = await somebody();
  const slow = coin("SLOW");
  let answerNow = () => {};
  const held = new Promise<void>((r) => { answerNow = r; });
  const answers = globalThis.fetch;
  let begun = false;
  t.mock.method(globalThis, "fetch", async (...args: Parameters<typeof fetch>) => { begun = true; await held; return answers(...args); });
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let done = false;
  const asked = ask(owner, [slow, NVDA]).finally(() => { done = true; });
  await tickUntil(t, () => begun);
  assert.equal(begun, true);
  // Requests wait a fiftieth of a second for each other, so a little less than two seconds are left from here.
  t.mock.timers.tick(1_900);
  await settle();
  assert.equal(done, false);
  t.mock.timers.tick(100);
  await until(() => done);
  assert.equal(done, true);
  const { status, body } = await asked;
  assert.deepEqual([status, body.coins[slow]!.code, body.coins[slow]!.token, body.coins[NVDA]!.code], [200, "not-allowed", null, "ready"]);
  answerNow();
  await settle();
  assert.deepEqual((await about(owner, slow)).token, { symbol: "SLOW", decimals: 18 });
});

test("a name is asked for while the market is still silent: the two take no longer than one", async (t) => {
  const owner = await somebody();
  const quick = coin("QUICK");
  setMarketReadersForTest(readers({ pools: () => new Promise<PoolsSnapshot>(() => {}) }));
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let done = false;
  const asked = about(owner, quick).finally(() => { done = true; });
  // One after the other, nothing would be asked before the market's four seconds are over.
  await tickUntil(t, () => chain.asked.requests > 0);
  assert.deepEqual([chain.asked.requests, done], [1, false]);
  t.mock.timers.tick(4_000);
  await until(() => done);
  assert.equal(done, true);
  assert.deepEqual((await asked).token, { symbol: "QUICK", decimals: 18 });
});

test("a name that its own contract borrowed is no coin to add, though the index knows nothing of it", async () => {
  const borrowed = [coin("NVDA"), coin("usdg"), coin("$HAT"), coin("W-ETH")];
  const settings = { customTokens: [listed("HAT", coin("HAT"))] };
  for (const owner of [await somebody({ settings }), await somebody({ settings, grant: { grantTokens: borrowed } })]) {
    const { body } = await ask(owner, borrowed);
    for (const a of borrowed) {
      assert.deepEqual(short(body.coins[a]!), ["no", "shared-name", "nobody", null], chain.coins.get(a)!.symbol);
      assert.equal("token" in body.coins[a]!, false);
    }
  }
  // Somebody else's list takes no name from this owner.
  assert.deepEqual((await about(await somebody(), borrowed[2]!)).token, { symbol: "HAT", decimals: 18 });
});

test("the names of twenty coins are two requests to the chain, and none when they are asked for again", async () => {
  const twenty = Array.from({ length: 20 }, (_, n) => coin(`TWENTY${n}`));
  const { body } = await ask(await somebody(), twenty);
  assert.deepEqual(twenty.map((a) => body.coins[a]!.token?.symbol), twenty.map((_, n) => `TWENTY${n}`));
  assert.deepEqual([chain.asked.requests, chain.asked.coins.length], [2, 40]);
  assert.equal((await about(await somebody(), twenty[3]!)).token?.symbol, "TWENTY3");
  assert.equal(chain.asked.requests, 2);
});

test("forty coins that nobody asked about before, in a minute, and one owner's asking does not cost another", async () => {
  const [one, other] = [await somebody(), await somebody()];
  const many = Array.from({ length: 41 }, (_, n) => coin(`MANY${n}`));
  await ask(one, many.slice(0, 20));
  // Asked for again, they are not new.
  await ask(one, many.slice(0, 20));
  const { coins } = (await ask(one, many.slice(20, 40))).body;
  assert.equal(coins[many[39]!]!.token?.symbol, "MANY39");
  const { requests } = chain.asked;
  const last = await about(one, many[40]!);
  assert.deepEqual([last.code, last.token], ["not-allowed", null]);
  assert.equal(chain.asked.requests, requests);
  assert.equal((await about(one, many[0]!)).token?.symbol, "MANY0", "what is known still comes");
  assert.equal((await about(other, many[40]!)).token?.symbol, "MANY40");
  assert.equal((await about(one, many[40]!)).token?.symbol, "MANY40", "and now nobody has to read it");
});

test("stocks only and coins only are the owner's own word", async () => {
  const settings = { customTokens: [listed("PEPE", PEPE)] };
  const stocks = await somebody({ settings: { ...settings, assetMode: "stocks" }, grant: { grantTokens: [PEPE] } });
  assert.deepEqual(short(await about(stocks, PEPE)), ["no", "told-stocks-only", "owner", "asset-mode"]);
  assert.equal((await about(stocks, NVDA)).code, "ready");
  const coins = await somebody({ settings: { ...settings, assetMode: "crypto" }, grant: { grantTokens: [PEPE] } });
  assert.deepEqual(short(await about(coins, NVDA)), ["no", "told-coins-only", "owner", "asset-mode"]);
  assert.equal((await about(coins, PEPE)).code, "ready");
});

test("a price is trusted by the owner's own floor, and a curve's never without their allowance", async () => {
  const coins = [listed("PEPE", PEPE), listed("CRV", CURVE), listed("THIN", THIN), listed("DEEP", DEPTHLESS), listed("LOST", UNLISTED)];
  const grant = { grantTokens: coins.map((c) => c.address) };
  const says = async (settings: Record<string, unknown>) => {
    const { coins: answers } = (await ask(await somebody({ grant, settings: { customTokens: coins, ...settings } }), coins.map((c) => c.address))).body;
    return Object.fromEntries(coins.map((c) => [c.symbol, answers[c.address]!.code]));
  };
  assert.deepEqual(await says({}), { PEPE: "ready", CRV: "no-trusted-price", THIN: "no-trusted-price", DEEP: "not-checked", LOST: "not-checked" });
  assert.deepEqual(await says({ minPoolLiquidityUsdg: 5_000 }), { PEPE: "ready", CRV: "no-trusted-price", THIN: "ready", DEEP: "not-checked", LOST: "not-checked" });
  assert.equal((await says({ minPoolLiquidityUsdg: 1_000 })).CRV, "no-trusted-price", "however small a pool the owner accepts");
  assert.deepEqual(await says({ minPoolLiquidityUsdg: 50_000 }), { PEPE: "no-trusted-price", CRV: "no-trusted-price", THIN: "no-trusted-price", DEEP: "not-checked", LOST: "not-checked" });
  assert.deepEqual(await says({ scoutEnabled: true, scoutBudgetUsdg: 20 }), { PEPE: "ready", CRV: "ready", THIN: "ready", DEEP: "ready", LOST: "ready" });
  setMarketReadersForTest(readers({ pools: async () => ({ byToken: new Map(), asked: 3, reached: 0, truncated: false, nowSec: now() }) }));
  assert.equal((await says({})).PEPE, "not-checked", "an index that refuses says nothing about a coin");
});

test("what Merrymen holds back comes before the coin, and is nothing for the owner to press", async () => {
  for (const rule of ["rollout-hold", "real-trading-not-open", "sells-only", "no-executor"]) {
    const owner = await somebody({ row: { live_blocker: rule, mode: rule === "sells-only" ? "live" : "paper" } });
    assert.deepEqual(short(await about(owner, PEPE)), ["no", rule, "merrymen", null]);
    assert.deepEqual(short(await about(owner, NVDA)), ["no", rule, "merrymen", null]);
  }
});

test("money, switches and today's limits come after what is wrong with the coin", async () => {
  const broke = await somebody({ row: { live_blocker: "no-cash" } });
  assert.deepEqual(short(await about(broke, NVDA)), ["no", "no-cash", "owner", "money"]);
  assert.equal((await about(broke, PEPE)).code, "not-allowed");
  const off = await somebody({ settings: { liveTradingEnabled: false, paperTradingEnabled: true }, row: { mode: "paper", live_blocker: "live-not-enabled" } });
  assert.deepEqual(short(await about(off, NVDA)), ["no", "live-not-enabled", "owner", "real-trading"]);
  // Known to be refused beats not known at all.
  setMarketReadersForTest(readers({}, null));
  assert.equal((await about(broke, NVDA)).code, "no-cash");
});

test("why it is quiet by itself never hides what refuses an order", async () => {
  // It looks for new coins, and its owner said stocks only: that explains the quiet and refuses no stock.
  const hunts = { strategy: "trencher", assetMode: "stocks" };
  assert.equal((await about(await somebody({ settings: hunts }), NVDA)).code, "ready");
  const off = await somebody({ settings: { ...hunts, liveTradingEnabled: false, paperTradingEnabled: true }, row: { mode: "paper", live_blocker: "live-not-enabled" } });
  assert.deepEqual(short(await about(off, NVDA)), ["no", "live-not-enabled", "owner", "real-trading"]);
  const broke = await somebody({ settings: hunts, row: { live_blocker: "no-cash" } });
  assert.deepEqual(short(await about(broke, NVDA)), ["no", "no-cash", "owner", "money"]);
  const refused = await somebody({ settings: hunts, row: { live_blocker: "dead-policy" } });
  assert.deepEqual(short(await about(refused, NVDA)), ["no", "dead-policy", "owner", "sign"]);
});

test("an ended permission and a stopped agent", async () => {
  const ended = await somebody({ grant: { expiresAt: now() - 60 } });
  assert.deepEqual(short(await about(ended, NVDA)), ["no", "permission-ended", "owner", "sign"]);
  const stopped = await somebody();
  await getGrantStore("spot").remove(stopped);
  assert.deepEqual(short(await about(stopped, NVDA)), ["no", "stopped", "owner", "sign"]);
});

test("an owner hears about their own agent only, whatever the request names", async () => {
  it.ledger.exec("DELETE FROM agents");
  await getGrantStore("spot").put(OWNER_A, grantOf(ACCOUNT_A, { grantTokens: [PEPE] }));
  await getSettingsStore("spot").put(OWNER_A, { liveTradingEnabled: true, customTokens: [listed("PEPE", PEPE)] });
  await getSettingsStore("spot").put(OWNER_B, { liveTradingEnabled: true });
  works(ACCOUNT_A);
  works(ACCOUNT_B);
  assert.equal((await about(OWNER_A, PEPE)).code, "ready");
  assert.equal((await about(OWNER_B, PEPE)).code, "not-allowed");
  const { body } = await ask(OWNER_B, `${PEPE}&owner=${OWNER_A}&account=${ACCOUNT_A}&slug=${it.slugA}`);
  assert.equal(body.coins[PEPE]!.code, "not-allowed");
  // One sentence and no figure, setting or address of anybody.
  assert.deepEqual(Object.keys(body.coins[PEPE]!).sort(), ["can", "code", "fix", "say", "token", "whose"]);
});

test("signed out, the Perps wallet, and requests that name no coin", async () => {
  const out = await ask(null, PEPE);
  assert.deepEqual([out.status, out.body.code], [401, "signed-out"]);
  assert.match(out.cache ?? "", /no-store/);
  const perps = await GET(it.request(`/api/eligible?wallet=perps&addresses=${PEPE}`, OWNER_A));
  assert.equal(perps.status, 400);
  assert.equal(((await perps.json()) as { code: string }).code, "wallet-not-supported");
  const many = Array.from({ length: 21 }, (_, i) => `0x${i.toString(16).padStart(40, "0")}`);
  for (const bad of ["", "PEPE", `${PEPE},`, `${PEPE},0x12`, many.join(",")]) {
    const { status, body } = await ask(OWNER_A, bad);
    assert.deepEqual([status, body.code], [400, "addresses-not-right"], bad.slice(0, 60));
  }
  assert.equal(market.asked, 0, "nothing was read for them");
});

test("twenty coins cost one read of the market, and the same coin twice is one", async () => {
  const owner = await somebody();
  const twenty = [NVDA, AAPL, ...Array.from({ length: 18 }, (_, i) => `0x${(i + 1).toString(16).padStart(40, "a")}`)];
  const { status, body, cache } = await ask(owner, twenty);
  assert.equal(status, 200);
  assert.deepEqual(Object.keys(body.coins).sort(), [...twenty].sort());
  assert.deepEqual([market.asked, market.stocksAsked], [1, 1]);
  assert.match(cache ?? "", /no-store/);
  assert.ok(Math.abs(body.asOf - now()) < 5);
  // However it is written, and it takes one of the twenty.
  const again = [twenty[19]!.toUpperCase().replace("0X", "0x"), ` ${twenty[19]}`];
  assert.deepEqual(Object.keys((await ask(owner, [...twenty.slice(2), ...again, PEPE])).body.coins).sort(), [...twenty.slice(2), PEPE].sort());
  assert.equal(market.stocksAsked, 1, "a coin needs nothing from the stock market");
});

test("a market that does not answer is waited for four seconds, and is then unread", async (t) => {
  const owner = await somebody({ settings: { customTokens: [listed("PEPE", PEPE)] }, grant: { grantTokens: [PEPE] } });
  let begun = false;
  setMarketReadersForTest(readers({ pools: () => { begun = true; return new Promise<PoolsSnapshot>(() => {}); } }));
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let done = false;
  const asked = about(owner, PEPE).finally(() => { done = true; });
  await until(() => begun);
  await settle();
  t.mock.timers.tick(3_999);
  await settle();
  assert.deepEqual([begun, done], [true, false]);
  t.mock.timers.tick(1);
  await until(() => done);
  assert.equal(done, true);
  assert.equal((await asked).code, "not-checked");
});

test("a permission, settings or ledger that cannot be read is an error, never 'you haven't allowed me'", async () => {
  const owner = await somebody();
  process.env.DATABASE_URL = "postgres://nobody@127.0.0.1:1/nothing";
  try {
    it.hosted(true);
    const { status, body } = await ask(owner, PEPE);
    assert.deepEqual([status, body.code], [503, "eligible-unread"]);
  } finally {
    delete process.env.DATABASE_URL;
    it.hosted(true);
  }
  const store = getSettingsStore("spot");
  const get = store.get;
  store.get = async () => { throw new Error("the settings are away"); };
  try {
    assert.equal((await ask(owner, PEPE)).status, 503);
  } finally {
    store.get = get;
  }
  it.ledger.exec("ALTER TABLE events RENAME TO events_away");
  try {
    assert.equal((await ask(owner, PEPE)).status, 503);
  } finally {
    it.ledger.exec("ALTER TABLE events_away RENAME TO events");
  }
  assert.equal((await ask(owner, PEPE)).status, 200);
});

test("on an owner's own machine nobody signs in, and it is about the agent there", async () => {
  it.ledger.exec("DELETE FROM agents");
  works(ACCOUNT_A);
  it.hosted(false);
  const grant = path.join(it.home, "grant.json"), settings = path.join(it.home, "settings.json");
  writeFileSync(grant, JSON.stringify(grantOf(ACCOUNT_A, { grantFeatures: [TRADEABLE_V2], grantTokens: [PEPE] })));
  writeFileSync(settings, JSON.stringify({ liveTradingEnabled: true, customTokens: [listed("PEPE", PEPE)] }));
  const { status, body } = await ask(null, [NVDA, PEPE]);
  assert.equal(status, 200);
  assert.deepEqual([body.coins[NVDA]!.code, body.coins[PEPE]!.code], ["ready", "ready"]);
  const mine = coin("MINE");
  assert.deepEqual((await ask(null, mine)).body.coins[mine]!.token, { symbol: "MINE", decimals: 18 });
  writeFileSync(grant, "{ half a");
  assert.equal((await ask(null, PEPE)).status, 503);
  rmSync(grant);
  assert.equal((await ask(null, PEPE)).body.coins[PEPE]!.code, "stopped");
  writeFileSync(grant, JSON.stringify(grantOf(ACCOUNT_A)));
  rmSync(settings);
});

test("an agent on another network is not judged by this market", async () => {
  const elsewhere = await somebody({ grant: { chainId: 46630, grantTokens: [PEPE] }, settings: { customTokens: [listed("PEPE", PEPE)] }, row: { chain_id: 46630 } });
  assert.deepEqual(short(await about(elsewhere, PEPE)), ["unknown", "not-checked", "nobody", null]);
  // And a coin's name is not read from this chain either: at the same address there it may be another coin.
  const here = coin("HERE");
  const answer = await about(elsewhere, here);
  assert.deepEqual([answer.fix, answer.token], ["list-and-sign", null]);
  assert.deepEqual([market.asked, chain.asked.requests], [0, 0]);
});

test("twenty times a minute each, and one owner's asking does not cost another", async () => {
  const [one, other] = [await somebody(), await somebody()];
  for (let n = 0; n < 20; n += 1) assert.equal((await ask(one, PEPE)).status, 200);
  const { status, body, retry } = await ask(one, PEPE);
  assert.deepEqual([status, body.code], [429, "eligible-too-often"]);
  assert.ok(Number(retry) >= 1 && Number(retry) <= 60);
  assert.equal((await ask(other, PEPE)).status, 200);
});
