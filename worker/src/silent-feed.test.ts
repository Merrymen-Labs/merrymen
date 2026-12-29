/**
 * A STOCK WHOSE PRICE FEED GIVES NO ANSWER holds nobody up: what is held of it
 * keeps the price the feed last gave, as an old price, and every other holding
 * is judged and sold as on any day.
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { PublicClient } from "viem";
import { STOCK_TOKENS, type PriceQuote, type StockToken } from "../../packages/core/src/index";
import { readPositions } from "./positions";
import { silentFeedNotice, withLastSaid } from "./silent-feed";

const HOME = mkdtempSync(path.join(os.tmpdir(), "merrymen-silent-feed-"));
process.env.MERRYMEN_HOME = HOME;
const { closeStoreForTest, ensureAgent, initStore, lastFeedPrices, setPositions } = await import("./store");

after(() => {
  closeStoreForTest();
  rmSync(HOME, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

const ONE = 10n ** 18n;
const ACCT = "0x000000000000000000000000000000000000dEaD" as const;
const stock = (symbol: string): StockToken => STOCK_TOKENS.find((t) => t.symbol === symbol)!;
const AAPL = stock("AAPL"), TSLA = stock("TSLA");
const COIN: StockToken = { symbol: "PEPE", name: "PEPE", address: "0x00000000000000000000000000000000000c0123", chainlinkFeed: null, kind: "memecoin", decimals: 18 };
const usd = (v: number) => BigInt(Math.round(v * 1e8));
const fresh = (v: number, source: PriceQuote["source"] = "chainlink"): PriceQuote => ({ price8: usd(v), stale: false, source });
const ok = (result: unknown) => ({ status: "success" as const, result });
/** Two AAPL, three TSLA and a coin: balance and multiplier of each stock, the balance of the coin. */
const chain = { multicall: async () => [ok(2n * ONE), ok(ONE), ok(3n * ONE), ok(ONE), ok(5n * ONE)] } as unknown as PublicClient;
const WATCHED = [AAPL, TSLA, COIN];

describe("a price feed that gives no answer", () => {
  it("what is held of that stock counts at the price it last gave, as an old one, and the look is whole", async () => {
    const prices = new Map([["AAPL", fresh(200)], ["PEPE", fresh(2, "pool")]]);
    const { worth, silent } = await withLastSaid(prices, WATCHED, async () => new Map([["TSLA", usd(250)], ["AAPL", usd(150)]]));
    assert.deepEqual(silent, ["TSLA"]);
    const read = await readPositions(chain, ACCT, WATCHED, worth);
    assert.deepEqual([read.missingPrice, read.unpricedByDesign], [[], []], "nothing holds the check up");
    assert.deepEqual(read.positions.map((p) => [p.symbol, p.valueUsdg, p.priceStale]), [
      ["AAPL", 400_000_000n, false],
      ["TSLA", 750_000_000n, true],
      ["PEPE", 10_000_000n, false],
    ]);
    assert.equal(prices.has("TSLA"), false, "a desk that asks for a price of it to buy at finds none");
  });

  it("with nothing on record the check waits for the feed, as it did", async () => {
    const prices = new Map([["AAPL", fresh(200)], ["PEPE", fresh(2, "pool")]]);
    for (const said of [async () => new Map<string, bigint>(), async () => new Map([["TSLA", 0n]]), async () => { throw new Error("the books do not answer"); }]) {
      const { worth, silent } = await withLastSaid(prices, WATCHED, said);
      assert.deepEqual(silent, []);
      assert.deepEqual((await readPositions(chain, ACCT, WATCHED, worth)).missingPrice, ["TSLA"]);
    }
  });

  it("the books are asked for it only while a feed is silent, and never for a coin, which has none", async () => {
    let asked = 0;
    const said = async () => { asked++; return new Map([["PEPE", usd(1)]]); };
    const prices = new Map([["AAPL", fresh(200)], ["TSLA", fresh(250)]]);
    const { worth, silent } = await withLastSaid(prices, WATCHED, said);
    assert.deepEqual([asked, silent, worth === prices], [0, [], true]);
  });

  it("the owner is told of it in one sentence", () => {
    assert.match(silentFeedNotice(["TSLA"]), /^The price feed of TSLA gives no answer\./);
    assert.match(silentFeedNotice(["TSLA", "AAPL"]), /^The price feeds of TSLA and AAPL give no answer\./);
  });
});

describe("the price a feed last gave, from the books", () => {
  it("is the one of the last check that was written down, of feeds only, and stays while they are silent", async () => {
    await initStore();
    await ensureAgent({ smartAccount: ACCT, owner: ACCT, sessionKeyAddress: ACCT, serialized: "test", caps: {}, grantedAt: 1, expiresAt: 2_000_000_000, chainId: 4663 } as never);
    const row = (symbol: string, priceUsd: number, priceSource: string, priceStale = false) =>
      ({ symbol, token: ACCT, rawBalance: ONE, uiMultiplier: ONE, priceUsd, priceStale, priceSource, valueUsdg: priceUsd });
    await setPositions(ACCT, [row("AAPL", 200.5, "chainlink"), row("TSLA", 250, "chainlink"), row("PEPE", 2, "pool")]);
    assert.deepEqual(await lastFeedPrices(ACCT), new Map([["AAPL", usd(200.5)], ["TSLA", usd(250)]]));
    await setPositions(ACCT, [row("AAPL", 201, "chainlink"), row("TSLA", 250, "chainlink", true)]);
    assert.deepEqual(await lastFeedPrices(ACCT), new Map([["AAPL", usd(201)], ["TSLA", usd(250)]]));
    assert.deepEqual(await lastFeedPrices("0x0000000000000000000000000000000000000001"), new Map());
  });
});

describe("in the worker's check", () => {
  const INDEX = readFileSync(new URL("./index.ts", import.meta.url), "utf8");

  it("what is held is priced with it on every book, and a desk that only looks at prices sees none", () => {
    assert.match(INDEX, /const \{ worth, silent \} = await withLastSaid\(market\.prices, watchTokens, \(\) => lastFeedPrices\(agentId\)\);/);
    assert.match(INDEX, /readPositions\(client, grant\.smartAccount, watchTokens, worth\)/);
    assert.match(INDEX, /readPositions\(client,vault,watchTokens,worth\)/);
    assert.match(INDEX, /const px = paperPriceOf\(p\.token, worth\);/);
    assert.match(INDEX, /\n      prices: market\.prices,\n      pausedTokens/);
  });

  it("for a desk that holds it the feed is an old one: nothing is weighed against it, nothing is sold because it seems to be open", () => {
    assert.match(INDEX, /const silentHeld = positions\.filter\(\(p\) => silent\.includes\(p\.symbol\)\)\.map\(\(p\) => p\.symbol\);/);
    assert.match(INDEX, /staleFeeds: silentHeld\.length > 0 \? new Set\(\[\.\.\.market\.staleFeeds, \.\.\.silentHeld\]\) : market\.staleFeeds,/);
  });
});
