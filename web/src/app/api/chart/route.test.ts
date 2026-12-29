import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { perpMarketById, perpMarketByKey } from "@merrymen/core";
import { chartQuery } from "@/lib/perps-chart-data";
import { readPerpsMarketSpec } from "@/lib/perps-market-data";
import { GET } from "./route";

const H4 = 4 * 3_600_000;
const ask = (q: string) => GET(new Request("https://local.example.test/api/chart?market=" + q));
const json = (x: unknown) => Response.json(x);
type Quote = { id: number; symbol: string; price: number };

test("public mark charts keep the venue unit and stay outside the owner catalog", async (t) => {
  const home = mkdtempSync(join(tmpdir(), "chart-test-"));
  const previous = process.env.MERRYMEN_HOME;
  process.env.MERRYMEN_HOME = home;
  t.after(() => {
    if (previous === undefined) delete process.env.MERRYMEN_HOME;
    else process.env.MERRYMEN_HOME = previous;
    rmSync(home, { recursive: true, force: true });
  });
  const quotes: Record<string, Quote> = {
    DOGE: { id: 4121, symbol: "DOGE", price: 0.131415 },
    PEPE: { id: 4120, symbol: "1000PEPE", price: 0.007501 },
  };
  let at = Date.UTC(2026, 11, 26, 16);
  let fault = "";
  const calls: { url: URL; method?: string; headers: Headers; body: unknown }[] = [];
  t.mock.method(Date, "now", () => at);
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const u = new URL(url);
    calls.push({ url: u, method: init.method, headers: new Headers(init.headers), body: init.body });
    const q = Object.values(quotes).find(x => x.id === Number(u.searchParams.get("market_id")));
    if (!q) return json(null);
    if (u.pathname === "/api/v1/orderBookDetails") {
      const row = {
        market_id: fault === "id" ? 1234 : q.id, symbol: fault === "name" ? "PEPE" : q.symbol,
        market_type: fault === "spot" ? "spot" : "perp", size_decimals: 0,
        status: fault === "inactive" ? "inactive" : fault === "noStatus" ? undefined : "active",
        price_decimals: fault === "precision" ? -1 : 6,
      };
      return json({ code: 200, order_book_details: fault === "duplicate" ? [row, row] :
        fault === "anotherId" ? [row, { ...row, market_id: 20999 }] : [row] });
    }
    if (u.pathname !== "/api/v1/markPriceCandles") return json(null);
    if (fault === "offline") throw new Error("offline");
    const bar = (i: number, p: number) => ({ t: at + i * H4, o: p, c: p, h: p, l: p });
    const past = ({ gap: [-9, -8, -6, -5, -4, -3, -2, -1], ended: [-8], late: [-2], missing: [] } as Record<string, number[]>)[fault] ?? [-2, -1];
    return json({ code: 200, r: fault === "resolution" ? "1m" : "4h", c: [...past.map(i => bar(i, fault === "bad" && i === -1 ? -1 : q.price)), bar(0, 999)] });
  });

  const owner = (market: string) => chartQuery("https://local.example.test/api/perps/chart?wallet=perps&market=" + market + "-PERP&book=paper&window=30d");
  assert.equal(owner("BTC")?.market, "BTC-PERP");
  for (const [key, q] of Object.entries(quotes)) {
    assert.equal(perpMarketById(q.id), null);
    for (const symbol of [key, q.symbol]) {
      assert.equal(perpMarketByKey(symbol + "-PERP"), null);
      assert.equal(await readPerpsMarketSpec(symbol + "-PERP", at), null);
      assert.equal(owner(symbol), null);
    }
    assert.equal(calls.length, 0);
    const responses = await Promise.all([ask(key.toLowerCase()), ask(key + "&window=30d")]);
    for (const response of responses) {
      assert.equal(response.status, 200, key);
      const body = await response.json();
      assert.equal(body.market, key);
      assert.equal(body.venueSymbol, q.symbol);
      assert.equal(body.window, "30d");
      assert.equal(body.stale, false);
      assert.equal(body.asOfMs, at);
      assert.deepEqual(body.bars, [-2, -1].map(i => ({ timeMs: at + i * H4, open: q.price, high: q.price, low: q.price, close: q.price })));
      assert.deepEqual(Object.keys(body).sort(), ["asOfMs", "bars", "market", "stale", "venueSymbol", "window"]);
    }
    assert.deepEqual(calls.map(c => c.url.pathname), ["/api/v1/orderBookDetails", "/api/v1/markPriceCandles"]);
    for (const call of calls) {
      assert.equal(call.method, "GET");
      assert.equal(call.body, undefined);
      assert.equal(call.headers.has("authorization"), false);
      assert.equal(call.url.searchParams.get("market_id"), String(q.id));
    }
    assert.equal(calls[1]!.url.searchParams.get("resolution"), "4h");
    assert.equal(calls[1]!.url.searchParams.get("end_timestamp"), String(at / 1000));
    calls.length = 0;
  }
  for (const key of ["", "PEPER", "1000PEPE", "DOGE-PERP", "4120", "PEPE&market=DOGE",
    "DOGE&window=1d", "DOGE&window=7d&window=24h", "DOGE&book=paper", "PEPE&account=0"]) {
    assert.equal((await ask(key)).status, 404, key);
  }
  assert.equal(calls.length, 0);
  const malformed = ["name", "id", "spot", "precision", "duplicate", "inactive", "noStatus", "anotherId"];
  for (fault of [...malformed, "resolution", "bad", "missing", "ended", "offline"]) {
    at += H4;
    const response = await ask("PEPE");
    assert.equal(response.status, 503, fault);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).bars, undefined);
    assert.equal(calls.length, malformed.includes(fault) ? 1 : 2);
    calls.length = 0;
  }
  fault = "gap";
  at += H4;
  const holed = await (await ask("PEPE")).json();
  assert.deepEqual(holed.bars.map((b: { timeMs: number }) => (b.timeMs - at) / H4), [-6, -5, -4, -3, -2, -1], "what lies before a hole is left out, the rest is shown");
  assert.equal(holed.stale, false);
  calls.length = 0;
  for (const q of ["PEPE&wallet=perps", "BTC&wallet=" + "0x" + "1".repeat(40)]) assert.equal((await ask(q)).status, 400, q);
  assert.equal(calls.length, 0, "a wallet is refused before anything is read");
  fault = "late";
  at += H4;
  const response = await ask("DOGE");
  assert.equal(response.status, 200);
  const late = await response.json();
  assert.equal(late.stale, true);
  assert.equal(late.asOfMs, at - H4);
  assert.equal(response.headers.get("cache-control"), "no-store");
});
