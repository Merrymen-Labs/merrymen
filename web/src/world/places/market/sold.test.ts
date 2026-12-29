/**
 * SOLD, AND THEN GONE FROM THE BOOKS. Whoever sells all of something loses the line it stood on. What became of the sale
 * may not go with it: that is the moment in which they want to read it. Read off the whole app, with the server put
 * together by hand.
 */
import { json, open, type Server } from "../../stand-in";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act } from "react";
import { STOCK_TOKENS } from "@merrymen/core";

const STOCK = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!, AT = STOCK.address.toLowerCase();
const HELD = { symbol: "NVDA", token: STOCK.address, display_symbol: "NVDA", qty: 0.05, price_usd: 120, value_usdg: 6, cost_usdg: 5, price_stale: 0, cost_from_quote: false, price_source: "oracle", stop_floor_bps: null };
const bag = (positions: unknown[], done = false): Server => ({
  feed: { positions },
  answer: (url, init) => {
    const path = url.replace(/^https:\/\/app\.example\.test/, "");
    if (path.startsWith("/api/settings")) return json({ values: { basketSymbols: ["NVDA"], strategy: "steady-basket" }, defaults: { basketSymbols: [], buyPerTickUsdg: 5 } });
    if (path === "/api/orders/ceiling") return json({ ceilingUsdg: 50 });
    if (path === "/api/orders" && init?.method === "POST") return json({ id: "00a1", expiresAt: null, expiresInMs: 90_000 });
    if (path.startsWith("/api/orders?id=")) return json(done ? { id: "00a1", state: "done", result: "sold", receipt: { status: "filled", side: "sell", symbol: "NVDA", token: STOCK.address, usdgActual: 5.98, txHash: `0x${"ab".repeat(32)}`, rejectRule: null } } : { id: "00a1", state: "queued", result: null });
    return null;
  },
});

/** The card listens on the window without naming it. Here the window is not the whole world. */
const EARS = ["addEventListener", "removeEventListener"] as const, world = globalThis as unknown as Record<string, unknown>;

describe("everything was sold", () => {
  it("the receipt stays where the holding stood, and says nothing before the answer came", async () => {
    const p = await open(`/t/${AT}`, bag([HELD]), { before: (w) => { for (const e of EARS) world[e] = w[e].bind(w); } });
    try {
      await p.tap("Sell NVDA"); assert.deepEqual(p.asked(), [], "nothing is sent before the yes"); await p.tap("Yes, do it");
      const sent = p.asked().filter((s) => s.url.includes("/api/orders")); assert.equal(sent.length, 1); assert.equal((sent[0]!.body as { side: string }).side, "sell");
      assert.match(p.hill(), /Placed, not sold\./); assert.doesNotMatch(p.hill(), /Sold \$/);
      // The next look at the books: there is none of it left.
      p.now(bag([])); p.later(60_000); await act(async () => { document.dispatchEvent(new Event("visibilitychange")); }); await p.settle();
      assert.equal(p.container.querySelector(".mk-mine"), null, "the holding is gone"); assert.match(p.hill(), /You asked me to sell/); assert.match(p.hill(), /Placed, not sold\./);
    } finally { await p.done(); for (const e of EARS) delete world[e]; }
  });
});
