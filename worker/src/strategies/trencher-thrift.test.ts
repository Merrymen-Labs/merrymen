/** The savings (thrift.ts) inside the Trencher's own tick: what is bought, in which order, and that a sale never asks them. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { NETWORK_WAIT_SEC, THRIFT, ThriftDesk, thriftRules } from "../thrift";
import { publishesIdle, renderWhy } from "./reasons";
import { fastPurchase, makeTrencher, TRENCHER_DEFAULTS, TRENCHER_FAST, type Candidate, type OpenPosition, type TrencherDeps } from "./trencher";
import { takeTick, type Snapshot } from "./types";

const DAY = 86_400;
const USDG = "0x00000000000000000000000000000000000000aa" as const;
const at = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as `0x${string}`;
/** A coin nothing speaks against: eight days old, a deep pool that keeps 0.3 %. */
const coin = (n: number, over: Partial<Candidate> = {}): Candidate => ({
  symbol: `C${n}`, token: at(n), decimals: 18, priceable: true, liquidityUsd: 100_000, fdvUsd: 800_000, ageSec: 8 * DAY, price8: 100_000n, poolFee: 3_000, called: { symbol: `C${n}`, name: `Coin ${n}` }, ...over,
});
const snap = (over: Partial<Snapshot> = {}): Snapshot => ({
  cashUsdg: 1_000_000_000n, vaultUsdg: 0n, holdings: new Map(), prices: new Map(), pausedTokens: new Set<string>(), staleFeeds: new Set<string>(),
  sequencerUp: true, spendHeadroomUsdg: 1_000_000_000n, perTradeCapUsdg: 100_000_000n, ...over,
}) as Snapshot;

/** The fast Trencher, whose Brain says yes to everything at `approves` dollars. */
function trencher(coins: Candidate[], over: Partial<TrencherDeps> & { bought?: number | null; network?: number | null; approves?: number; off?: boolean } = {}) {
  const { bought = 0, network = 20_000, approves = 2.5, off = false, ...deps } = over;
  const notes: string[] = [], asked: string[] = [], day = { bought: bought as number | null, network: network as number | null };
  const s = makeTrencher({
    cfg: TRENCHER_FAST, brainRequired: true, swapRouter: at(0xf0), usdgToken: USDG, candidates: () => coins, open: () => [], liquidityOf: () => null,
    brainOrder: (symbol, _token, _price, held) => { if (held) return null; asked.push(symbol); return { side: "buy", usdgAmount: approves, decisionId: `d-${symbol}` }; },
    onNote: (_level, message) => notes.push(message),
    ...(off ? {} : { thrift: new ThriftDesk(THRIFT, TRENCHER_FAST.perEntryUsdg, { bought: () => day.bought, network: () => day.network }) }),
    ...deps,
  });
  return { tick: async (sn = snap()) => takeTick(await s.tick(sn)), notes, asked, day };
}

test("a coin nothing speaks against is bought, and with the savings off so is one they would leave alone", async () => {
  const fine = trencher([coin(1)]);
  const { intents, idle } = await fine.tick();
  assert.deepEqual(intents.map((i) => [i.kind, "buyToken" in i ? i.buyToken : null, "notionalUsdg" in i ? i.notionalUsdg : null]), [["swap", at(1), 2_500_000n]]);
  assert.equal(idle, undefined);
  const hours = coin(2, { ageSec: 3 * 3_600, poolFee: 10_000 });
  assert.equal((await trencher([hours], { off: true, bought: 40, network: null }).tick()).intents.length, 1);
  assert.equal((await trencher([hours]).tick()).intents.length, 0);
});

test("the day is asked before any coin: no list is read, no Brain is asked, and the owner is told why", async () => {
  for (const [day, no] of [
    [{ bought: 2 }, "day-done"], [{ bought: null }, "day-unread"], [{ network: 60_000 }, "network-dear"], [{ network: null }, "network-unread"],
  ] as const) {
    let lists = 0;
    const t = trencher([], { ...day, candidates: () => { lists++; return [coin(1)]; } });
    const { intents, idle } = await t.tick();
    assert.deepEqual(intents, [], no);
    assert.equal(lists, 0, no);
    assert.deepEqual(t.asked, [], no);
    assert.deepEqual(idle, { code: "trench-saving", no, max: 2 });
  }
});

test("a sale never asks them", async () => {
  const held: OpenPosition = { symbol: "C9", token: at(9), entryPrice8: 100_000n, entryLiquidityUsd: 100_000, entrySec: Math.floor(Date.now() / 1000) - 31 * 60, costUsdg: 2_500_000n, qtyRaw: 10n ** 18n };
  const sn = snap({
    holdings: new Map([["C9", { symbol: "C9", token: at(9), rawBalance: 10n ** 18n, valueUsdg: 2_400_000n }]]) as unknown as Snapshot["holdings"],
    prices: new Map([["C9", { price8: 99_000n, stale: false, source: "pool" }]]) as unknown as Snapshot["prices"],
  });
  for (const day of [{ bought: 9 }, { bought: null }, { network: 9_000_000 }, { network: null }]) {
    const { intents, idle, why } = await trencher([coin(1)], { ...day, open: () => [held] }).tick(sn);
    assert.deepEqual(intents.map((i) => "sellToken" in i ? i.sellToken : null), [at(9)], JSON.stringify(day));
    assert.equal(why[0]?.code, "trench-exit");
    assert.equal(idle, undefined, "a sale went out: that is what the tick did");
  }
});

test("the coin that costs least to trade is bought, not the one most talked about", async () => {
  const t = trencher([coin(1, { heat: 9e9, liquidityUsd: 40_000 }), coin(2, { heat: 1, liquidityUsd: 900_000 }), coin(3, { heat: 5e9, poolFee: 10_000, liquidityUsd: 9e6 })]);
  assert.deepEqual((await t.tick()).intents.map((i) => "buyToken" in i ? i.buyToken : null), [at(2)]);
});

test("the deepest pool of all is left alone when what is in it calls itself a dollar or a share", async () => {
  const t = trencher([coin(1, { liquidityUsd: 2e7, called: { symbol: "USDG", name: "Global Dollars" } }), coin(2, { liquidityUsd: 9e6, called: { symbol: "KLAC", name: "KLA Corporation Common Stock" } }), coin(3, { liquidityUsd: 8e6, called: null }), coin(4)]);
  assert.deepEqual((await t.tick()).intents.map((i) => "buyToken" in i ? i.buyToken : null), [at(4)]);
  assert.deepEqual(t.notes.filter((n) => n.includes("passing on")).map((n) => n.replace("trencher: passing on ", "")), [
    "C1 — by its own name it is a dollar, a share or a wrapped coin, and no memecoin",
    "C2 — by its own name it is a dollar, a share or a wrapped coin, and no memecoin",
    "C3 — what it calls itself could not be read",
  ]);
});

test("coins left alone are named once each, and the owner hears it when none fits", async () => {
  const t = trencher([coin(1, { poolFee: 10_000 }), coin(2, { poolFee: 500 }), coin(3, { ageSec: 6 * DAY }), coin(4, { poolFee: null })]);
  const first = await t.tick();
  assert.deepEqual(first.idle, { code: "trench-saving", no: "coins", max: 2 });
  await t.tick();
  assert.equal(t.notes.length, 4, t.notes.join("\n"));
  for (const part of ["more than 0.3%", "0.05% of a trade or less", "younger than seven days", "could not be read"]) assert.ok(t.notes.some((n) => n.startsWith("trencher: passing on C") && n.includes(part)), part);
  assert.deepEqual(t.asked, [], "and nobody is paid to look at them");
});

test("nothing listed is not a coin left alone, and neither is one that failed another check", async () => {
  assert.equal((await trencher([]).tick()).idle, undefined);
  assert.equal((await trencher([coin(1, { liquidityUsd: 900, poolFee: 10_000 })]).tick()).idle, undefined);
  for (const called of [{ symbol: "USDG", name: "Global Dollars" }, null]) assert.equal((await trencher([coin(1, { called })]).tick()).idle, undefined, "nor one that calls itself a dollar, or says nothing");
  assert.equal((await trencher([coin(1, { called: null }), coin(2, { ageSec: 6 * DAY })]).tick()).idle?.code, "trench-saving");
});

test("while a coin fitted a moment ago, none fitting is not said", async () => {
  const list = [coin(1)];
  const t = trencher(list, { approves: 0 });
  assert.equal((await t.tick()).idle, undefined);
  list[0] = coin(2, { poolFee: 10_000 });
  assert.equal((await t.tick()).idle, undefined);
  assert.ok(NETWORK_WAIT_SEC === 1_800);
});

test("a purchase the Brain made smaller is asked again: the network keeps the same of it", async () => {
  assert.equal((await trencher([coin(1)], { approves: 2 }).tick()).intents.length, 1, "four cents of two dollars");
  assert.equal((await trencher([coin(1)], { approves: 1.9 }).tick()).intents.length, 0, "four cents of 1.90 is over 2 %");
});

test("an owner's limit too small for the network's fee is told before a review is paid, and a higher one is asked afresh", async () => {
  let most = 1_000_000n;
  const thrift = new ThriftDesk(THRIFT, TRENCHER_FAST.perEntryUsdg, { bought: () => 0, network: () => 16_100, most: () => most });
  const t = trencher([coin(1)], { approves: 1, thrift });
  const { intents, idle } = await t.tick();
  assert.equal(intents.length, 0);
  assert.deepEqual(idle, { code: "trench-saving", no: "network-dear", max: 2 });
  assert.deepEqual(t.asked, [], "nobody was paid to look");
  // The half hour the desk waits is for a purchase of that size and smaller ones.
  most = 900_000n;
  assert.equal((await thrift.day()).no, "network-dear");
  most = 50_000_000n;
  assert.equal((await thrift.day()).no, null);
  assert.equal((await trencher([coin(1)], { thrift }).tick()).intents.length, 1);
});

test("a size the Brain itself made too small is said, and its decision is reported as not used", async () => {
  const unused: string[] = [];
  const t = trencher([coin(1)], { approves: 1, network: 16_100, brainUnused: (_s, _t, id) => { unused.push(id); } });
  assert.equal((await t.tick()).intents.length, 0);
  assert.deepEqual(unused, ["d-C1"]);
  assert.match(t.notes.join("\n"), /passing on C1 — the network takes too much/);
});

test("the slow way can buy nothing while the savings are on, and does not say that it keeps looking", async () => {
  const size = TRENCHER_DEFAULTS.perEntryUsdg;
  for (const ageSec of [DAY / 4, DAY - 60]) {
    const { intents, idle } = await trencher([coin(1, { ageSec })], { cfg: TRENCHER_DEFAULTS, brainRequired: false, thrift: new ThriftDesk(thriftRules({}, size)!, size, { bought: () => 0, network: () => 16_000 }) }).tick();
    assert.equal(intents.length, 0);
    assert.match(renderWhy(idle!), /until they are turned on$/);
    assert.doesNotMatch(renderWhy(idle!), /keep looking/);
  }
  assert.match(renderWhy((await trencher([coin(1, { ageSec: DAY })]).tick()).idle!), /keep looking$/);
});

test("the size of a purchase: $2.50, what the house wrote, never over the vault's $5", () => {
  for (const [wrote, want] of [[undefined, 2_500_000n], ["", 2_500_000n], ["a lot", 2_500_000n], ["0", 2_500_000n], ["-3", 2_500_000n], ["5", 5_000_000n], ["3.5", 3_500_000n], ["1", 1_000_000n], ["50", 5_000_000n], ["Infinity", 2_500_000n]] as const) {
    assert.equal(fastPurchase({ MERRYMEN_TRENCHER_BUY_USDG: wrote }), want, String(wrote));
  }
  assert.equal(TRENCHER_FAST.perEntryUsdg, 2_500_000n);
});

test("what the owner reads", () => {
  const said = (["day-done", "day-unread", "network-dear", "network-unread", "coins"] as const).map((no) => renderWhy({ code: "trench-saving", no, max: 2 }));
  assert.equal(new Set(said).size, 5);
  for (const line of said) {
    assert.ok(line.startsWith("nothing bought — ") && line.length < 220, line);
    assert.doesNotMatch(line, /profit|\$|undefined/);
  }
  assert.match(renderWhy({ code: "trench-saving", no: "day-done", max: 1 }), /at most one coin in 24 hours/);
  assert.equal(publishesIdle({ code: "trench-saving", no: "network-dear", max: 2 }), false);
});

test("a day with no room for one purchase is told before a review is paid", async () => {
  const t = trencher([coin(1)]), { intents, idle } = await t.tick(snap({ spendHeadroomUsdg: 1_500_000n }));
  assert.equal(intents.length, 0); assert.deepEqual(t.asked, [], "nobody was paid to look");
  assert.deepEqual(idle, { code: "budget-spent", capRaw: 2_500_000n, hunt: true, waits: true });
  const said = renderWhy(idle!);
  assert.match(said, /^nothing bought — too little of today's buying budget is left for another order.*one buy takes 2\.50 USDG/);
  assert.doesNotMatch(said, /One buy/, "the hunt's size is not that setting");
  assert.deepEqual((await trencher([coin(1)]).tick(snap({ spendHeadroomUsdg: 0n }))).idle, { code: "budget-spent", capRaw: 2_500_000n, hunt: true });
  assert.equal((await trencher([coin(1)]).tick(snap({ spendHeadroomUsdg: 2_500_000n }))).intents.length, 1);
});
