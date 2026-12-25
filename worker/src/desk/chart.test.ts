import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emptyGeckoBuckets, type GeckoFetch, type GeckoPool } from "../venues/geckoterminal";
import { coinChartSvg, marketChartSvg } from "./chart";
import { C, textSvg, textWidth } from "./evening";
import { measureCoin, type CoinMeasure, type DeskReads, type MarketMeasure } from "./evidence";

const NOW = 1_791_028_800_000;
const HOUR = 3600;

/** A coin whose price goes by `drift` an hour, with a wave in it, so that it has levels to name. */
async function coin(name: string, drift: number): Promise<CoinMeasure> {
  const bars: Awaited<ReturnType<DeskReads["hourly"]>>["bars"] = [];
  let p = 0.0098;
  for (let i = 0; i < 168; i++) {
    const open = p;
    p *= 1 + drift + Math.sin(i / 6) * 0.02;
    bars.push({ time: NOW / 1000 - (168 - i) * HOUR, open, high: Math.max(open, p) * 1.01, low: Math.min(open, p) * 0.99, close: p, volume: 1000 + (i % 7) * 500 });
  }
  const buckets = emptyGeckoBuckets();
  buckets.h24 = { changePct: drift * 2400, volumeUsd: 90_000, buys: 500, sells: 400, buyers: 200, sellers: 150 };
  const pool: GeckoPool = {
    poolId: "0x1", poolAddress: `0x${"1".repeat(40)}`, tokenAddress: `0x${"a".repeat(40)}`, name: `${name} / WETH 0.3%`, dex: "uniswap-v3-robinhood", priceUsd: p,
    reserveUsd: 200_000, fdvUsd: 2_000_000, volume24hUsd: 90_000, change24hPct: drift * 2400, change1hPct: 1, buys24h: 500, sells24h: 400, buyers24h: 200, buckets, createdAt: NOW / 1000 - 30 * 86_400,
  };
  const found = async (): Promise<GeckoFetch> => ({ pools: [pool], failed: false, observedAt: NOW });
  const reads: DeskReads = { search: found, tokenPools: found, feed: found, now: () => NOW, hourly: async () => ({ failed: false, observedAt: NOW, bars, symbol: name, name, quoteSymbol: "WETH" }) };
  const read = await measureCoin({ kind: "coin", query: name }, reads);
  assert.ok(read.ok);
  return read.coin;
}

const market: MarketMeasure = {
  coins: [38.2, -12.4, 143.7, 0.4].map((change24h, i) => ({ symbol: `COIN${i}`, change24h, change1h: 1, volume24h: 90_000 - i, liquidity: 50_000, buys24h: 9, sells24h: 9, createdAt: null })),
  eth: null, launches24h: null, observedAtMs: NOW, nowMs: NOW,
};

const letters = (svg: string) => [...svg.matchAll(/translate\(([-\d.]+) ([-\d.]+)\) scale/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));

describe("the desk's chart pictures", () => {
  it("are shapes and letter outlines only: no font, no text, nothing from elsewhere", async () => {
    for (const svg of [coinChartSvg(await coin("CASHCAT", 0.004)), marketChartSvg(market)]) {
      assert.ok(svg && letters(svg).length > 40);
      assert.doesNotMatch(svg, /<text|font-family|<image|href=|url\(/);
      for (const m of svg.matchAll(/ d="([^"]*)"/g)) assert.ok(m[1]!.length < 20_000, "librsvg drops a very long outline");
    }
  });

  it("keep every word inside the picture, however long the name and however small the price", async () => {
    for (const drift of [0.004, -0.02]) {
      const svg = coinChartSvg(await coin("VERYLONGCOINNAME", drift));
      assert.ok(svg);
      for (const { x, y } of letters(svg)) assert.ok(x >= 0 && x < 1185 && y > 0 && y < 675, `a letter stands at ${x} ${y}`);
    }
  });

  it("write a rise in green and a fall in rose", async () => {
    const [up, down] = [coinChartSvg(await coin("UP", 0.004)), coinChartSvg(await coin("DOWN", -0.004))];
    assert.ok(up?.includes(`fill="${C.more}"`) && !up.includes(`fill="${C.less}"`));
    assert.ok(down?.includes(`fill="${C.less}"`) && !down.includes(`fill="${C.more}"`));
  });

  it("leave out a letter the face does not have, and give it no room", () => {
    assert.equal(textSvg("猫", 0, 0, 20, C.ink), "");
    assert.equal(textWidth("a猫", 20), textWidth("a", 20));
  });

  it("are not drawn from too little: a market of two coins has no picture", () => {
    assert.equal(marketChartSvg({ ...market, coins: market.coins.slice(0, 2) }), null);
  });
});
