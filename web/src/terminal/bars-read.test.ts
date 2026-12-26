/**
 * A CHART WITHOUT PRICES HAS ONE OF TWO REASONS, AND ONLY ONE IS ABOUT THE COIN.
 *
 * Nobody traded in this time, or we could not read who did. The coin's side has
 * told the two apart since the day a pool index refused us and the page said
 * "This pool has no trades yet". A stock's side did not: every way its read can
 * fail came back as an empty list, and an empty list means that nobody traded.
 * So a stock whose prices WE could not reach was called a stock that nobody
 * trades, which is the same lie about the other half of the market.
 */
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { loadBars } from "./bars";
import type { LiveToken } from "./live";

const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });

const STOCK = { id: "0x00000000000000000000000000000000000000aa", symbol: "NVDA", name: "Nvidia", kind: "stock", uiMultiplier: 1 } as unknown as LiveToken;
const COIN = { id: "0x00000000000000000000000000000000000000bb", symbol: "FROG", name: "Frog", kind: "memecoin" } as unknown as LiveToken;

/** What was asked, and how it was answered. */
function answering(body: unknown, status = 200): string[] {
  const asked: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    asked.push(String(input));
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  }) as typeof fetch;
  return asked;
}
const venue = (timestamp: number[], close: (number | null)[]) => ({ chart: { result: [{ timestamp, indicators: { quote: [{ open: close, high: close, low: close, close }] } }] } });

describe("a stock's prices", () => {
  it("could not be read: that is said as our trouble, never as a quiet stock", async () => {
    // As /api/venue answers when the exchange's own side refuses it.
    answering({ error: "venue unavailable", status: 503 }, 502);
    assert.deepEqual(await loadBars(STOCK, "1D"), { bars: [], state: "refused", reason: "unreachable", stale: false });
    // Not JSON, and not even ours.
    answering("<html>bad gateway</html>", 502);
    assert.deepEqual(await loadBars(STOCK, "1D"), { bars: [], state: "refused", reason: "unreachable", stale: false });
    // Nothing came back at all.
    globalThis.fetch = (async () => { throw new TypeError("network down"); }) as typeof fetch;
    assert.deepEqual(await loadBars(STOCK, "1D"), { bars: [], state: "refused", reason: "unreachable", stale: false });
    // A good status around a torn body.
    answering("{\"chart\":");
    assert.equal((await loadBars(STOCK, "1D")).state, "refused");
  });

  it("were asked for too often: that has its own reason, because waiting is what helps", async () => {
    answering({ error: "venue unavailable", status: 429 }, 502);
    assert.deepEqual(await loadBars(STOCK, "5D"), { bars: [], state: "refused", reason: "rate-limited", stale: false });
  });

  it("were read and there are none: only then it is about the stock", async () => {
    answering(venue([], []));
    assert.deepEqual(await loadBars(STOCK, "1H"), { bars: [], state: "none", reason: null, stale: false });
    answering({ chart: { result: [] } });
    assert.equal((await loadBars(STOCK, "1H")).state, "none");
  });

  it("were read: a time without a price stays a hole and is not a zero, and a split is counted in", async () => {
    const asked = answering(venue([1_000, 1_060, 1_120], [10, null, 12]));
    const read = await loadBars({ ...STOCK, uiMultiplier: 2 } as LiveToken, "5D");
    assert.deepEqual([read.state, read.reason, read.bars.map((b) => [b.time, b.close])], ["ok", null, [[1_000, 20], [1_120, 24]]]);
    assert.match(asked[0]!, /^\/api\/venue\?desk=chart&symbol=NVDA&window=5D$/, "through our own route, never the exchange's");
  });
});

describe("a coin's prices", () => {
  it("our own route failing, or finding no coin to read, is not an empty pool", async () => {
    answering({}, 500);
    assert.deepEqual(await loadBars(COIN, "1D"), { bars: [], state: "refused", reason: "unreachable", stale: false });
    answering({ candles: null });
    assert.deepEqual(await loadBars(COIN, "1D"), { bars: [], state: "refused", reason: "unreachable", stale: false });
    globalThis.fetch = (async () => { throw new TypeError("network down"); }) as typeof fetch;
    assert.equal((await loadBars(COIN, "1D")).state, "refused");
  });

  it("the reason and the age of what we have come through as the server gave them", async () => {
    const candles = [{ t: 1_000, o: 1, h: 2, l: 1, c: 2 }];
    answering({ candles: { state: "refused", reason: "rate-limited", stale: true, candles } });
    const old = await loadBars(COIN, "1D");
    assert.deepEqual([old.state, old.reason, old.stale, old.bars.length], ["refused", "rate-limited", true, 1], "an earlier reading is kept and called old");
    answering({ candles: { state: "none", reason: null, stale: false, candles: [] } });
    assert.deepEqual(await loadBars(COIN, "1D"), { bars: [], state: "none", reason: null, stale: false });
  });
});
