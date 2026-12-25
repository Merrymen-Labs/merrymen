/**
 * The whole way through: real permissions, settings and ledger rows, the real
 * checks, and a market that never touches a network.
 */
import assert from "node:assert/strict";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { CASH, GRANT_TRENCHER, MERRYMEN_TOKEN, STOCK_TOKENS, TRADEABLE_SYMBOLS, TRADEABLE_V2, type StoredGrant } from "@merrymen/core";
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

let it: TestInstall;
before(async () => { it = await openTestInstall(); });
after(() => { setMarketReadersForTest(null); it.close(); });
beforeEach(() => {
  it.hosted(true);
  Object.assign(market, { asked: 0, stocksAsked: 0 });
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

interface Answer { can: string; code: string; say: string; whose: string; fix: string | null }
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
  assert.deepEqual(Object.keys(body.coins[PEPE]!).sort(), ["can", "code", "fix", "say", "whose"]);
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
  setMarketReadersForTest(readers({ pools: () => new Promise<PoolsSnapshot>(() => {}) }));
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let done = false;
  const asked = about(owner, PEPE).finally(() => { done = true; });
  for (let n = 0; n < 50; n += 1) await new Promise((r) => setImmediate(r));
  t.mock.timers.tick(3_999);
  for (let n = 0; n < 50; n += 1) await new Promise((r) => setImmediate(r));
  assert.equal(done, false);
  t.mock.timers.tick(1);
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
  assert.equal(market.asked, 0);
});

test("twenty times a minute each, and one owner's asking does not cost another", async () => {
  const [one, other] = [await somebody(), await somebody()];
  for (let n = 0; n < 20; n += 1) assert.equal((await ask(one, PEPE)).status, 200);
  const { status, body, retry } = await ask(one, PEPE);
  assert.deepEqual([status, body.code], [429, "eligible-too-often"]);
  assert.ok(Number(retry) >= 1 && Number(retry) <= 60);
  assert.equal((await ask(other, PEPE)).status, 200);
});
