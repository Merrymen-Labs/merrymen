/** THE FINDER'S LIST AS AN AGENT READS IT: only with the switch, only fresh, only Robinhood Chain, and through the same screen as ever. */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { CHAINS } from "../../packages/core/src/ids";
import { COIN_FILE, finderPools, startCoinFile, type CoinFile, type FiledCoin } from "./coin-file";
import type { Db } from "./db";
import { discoverTrending, PONS_CURVE_DEX, PONS_GRADUATED_DEX } from "./discovery";
import { nullScout } from "./strategist/memecoin-scout";
import { DISCOVERY_SCREEN } from "./venues/geckoterminal";

const home = mkdtempSync(path.join(tmpdir(), "coin-file-")), NOW = 1_800_000_000, env = { MERRYMEN_FINDER: "1", MERRYMEN_FLEET_HOME: home };
/** The writer's own clock keeps nobody awake, so the tests do. */
const awake = setInterval(() => {}, 1_000);
after(() => { clearInterval(awake); rmSync(home, { recursive: true, force: true }); });
const addr = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;
const coin = (n: number, o: Partial<FiledCoin> = {}): FiledCoin => ({ coinId: n, chain: CHAINS.robinhood, address: addr(n), symbol: `C${n}`, name: null, picture: null, class: "meme", launchpad: null, creator: null, price: 0.5, priceAt: NOW, change5m: 0.01, change1h: 0.05, change24h: -0.1, usd5m: 10, usd1h: 5_000, usd24h: 900_000, buys1h: 5, sells1h: 4, buyers1h: 3, sellers1h: 2, buyers24h: 4_000, sizeUsd: 400_000, valueUsd: 9_000_000, madeAt: NOW - 99, holders: null, topTen: null, facts: { sell: "yes", mint: "no", stop: "no", lock: "yes" }, factsAt: null, secondPrice: null, secondAt: null, agree: "unknown", pool: { address: addr(1000 + n), venue: "uniswap-v3", curve: false }, ...o });
const lay = (coins: FiledCoin[], o: Partial<CoinFile> = {}) => writeFileSync(path.join(home, COIN_FILE), JSON.stringify({ v: 1, at: NOW, readTo: { [CHAINS.robinhood]: NOW }, coins, ...o }));

test("without the switch, without the fleet's home, without a file or with an old one there is no list, and the index is asked", () => {
  assert.equal(finderPools(NOW, env), null, "no file"); lay([coin(1)]); assert.equal(finderPools(NOW, env)?.length, 1);
  assert.equal(finderPools(NOW, { MERRYMEN_FLEET_HOME: home }), null); assert.equal(finderPools(NOW, { ...env, MERRYMEN_FINDER: "0" }), null); assert.equal(finderPools(NOW, { MERRYMEN_FINDER: "1" }), null);
  assert.equal(finderPools(NOW + 61, env), null, "the file is old"); lay([coin(1)], { readTo: { [CHAINS.robinhood]: NOW - 61 } }); assert.equal(finderPools(NOW, env), null, "the file is new and the chain in it is old");
  lay([coin(1)], { readTo: { [CHAINS.solana]: NOW } }); assert.equal(finderPools(NOW, env), null); writeFileSync(path.join(home, COIN_FILE), "{half"); assert.equal(finderPools(NOW, env), null); writeFileSync(path.join(home, COIN_FILE), "null"); assert.equal(finderPools(NOW, env), null);
});

test("until the finder has watched a whole day it says nothing: the screen would refuse every coin for figures nobody has", () => { lay([coin(1, { usd24h: null, buyers24h: null })]); assert.equal(finderPools(NOW, env), null); });

test("a coin comes in the shape the search knows, per cent and all, and what is not known stays not known", () => {
  lay([coin(1, { usd5m: null }), coin(2, { launchpad: "pons", pool: { address: `0x${"7".repeat(64)}`, venue: "uniswap-v4", curve: false } }), coin(3, { launchpad: "pons", pool: { address: addr(9), venue: "pons", curve: true } }), coin(4, { chain: CHAINS.solana, address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" }), coin(5, { facts: { sell: "no", mint: "no", stop: "no", lock: "no" } }), coin(6, { agree: "no" }), coin(7, { price: null })]);
  const [a, b, c, ...rest] = finderPools(NOW, env)!; assert.equal(rest.length, 0, "no Solana, none that cannot be sold, none whose price is in doubt or missing");
  assert.deepEqual([a!.tokenAddress, a!.poolAddress, a!.dex, a!.reserveUsd, a!.change24hPct, a!.change1hPct, a!.buys24h, a!.buckets.m5.volumeUsd, a!.buckets.h1.buyers, a!.buckets.h6.volumeUsd], [addr(1), addr(1001), "uniswap-v3-robinhood", 400_000, -10, 5, null, null, 3, null]);
  assert.deepEqual([b!.dex, b!.poolAddress, b!.poolId.length, c!.dex], [PONS_GRADUATED_DEX, null, 66, PONS_CURVE_DEX]);
});

test("the screen is the one there always was: what it refused of the index it refuses of this list", async () => {
  lay([coin(1), coin(2, { sizeUsd: DISCOVERY_SCREEN.minReserveUsd - 1 }), coin(3, { usd24h: null }), coin(4, { buyers24h: null })]);
  const found = finderPools(NOW, env)!, res = await discoverTrending({ client: null as never, seen: new Set(), known: [], fetchPools: async (feed) => (feed === "trending_pools" ? found : []), scout: nullScout, limits: DISCOVERY_SCREEN, nowSec: NOW });
  assert.deepEqual([res.scanned, res.screened], [4, 1]);
});

test("the orchestrator writes nothing without the switch, says once why it cannot, and goes on", async () => {
  const said: string[] = []; let asked = 0; assert.equal(startCoinFile({ env: {}, home, db: async () => { asked++; throw new Error("no"); }, log: (l) => said.push(l) }), null); assert.equal(asked, 0);
  await new Promise<void>((ok) => { const stop = startCoinFile({ env, home, everyMs: 1, log: (l) => said.push(l), db: async () => { if (++asked === 4) { stop!(); ok(); } throw new Error("the database is away"); } }); });
  assert.deepEqual(said, ["coin list for the agents: not written: the database is away"]);
});

test("nobody can write to the file, and the next one takes its place all the same", async () => {
  // A finder that is there and has seen nothing yet.
  const db = { prepare: (sql: string) => ({ get: async () => ({ t: "coin_now" }), all: async () => (/finder_mark/.test(sql) ? [{ source: CHAINS.robinhood, at: NOW }] : []) }) } as unknown as Db, said: string[] = []; let n = 0;
  await new Promise<void>((ok) => { const stop = startCoinFile({ env, home, everyMs: 1, log: (l) => said.push(l), db: async () => { if (++n === 3) { stop!(); ok(); } return db; } }); });
  assert.deepEqual(said, ["coin list for the agents: written"]); assert.equal(statSync(path.join(home, COIN_FILE)).mode & 0o777, 0o444);
});
