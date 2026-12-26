/** The chart page: it shows the prices, says where it would go long and short, and never without how often that was right. A sentence opens it, an order never does. */
import { json, open } from "../../stand-in";
import assert from "node:assert/strict";
import { it } from "node:test";
import { together } from "./chart";

const H4 = 4 * 3_600_000, bars = Array.from({ length: 180 }, (_, i) => { const c = 50_000 + 2_000 * Math.sin(i / 6), o = 50_000 + 2_000 * Math.sin((i - 1) / 6); return { timeMs: 1_790_000_000_000 + i * H4, open: o, close: c, high: Math.max(o, c) + 90, low: Math.min(o, c) - 90 }; });
const server = (status = 200) => (url: string) => url.startsWith("/api/chart") ? json(status === 200 ? { market: "BTC", stale: false, bars } : { error: "x" }, status) : null;

it("the chart is shown first, and where it would go long or short only when that is asked", async () => {
  const p = await open("/home#chart-btc", { answer: server() });
  try {
    assert.match(p.text(), /Bitcoin is at \$/); assert.doesNotMatch(p.text(), /I'd lean|I'd wait|Below|Above/); assert.match(p.container.querySelector("[role=img][aria-label*='Bitcoin']")!.getAttribute("aria-label")!, /^Bitcoin, the last 30 days\. Lowest \$47,9\d\d(\.\d\d)?, highest \$52,0\d\d(\.\d\d)?\.$/);
    await p.go("/home#sides-btc"); assert.match(p.text(), /I'd (lean long on|lean short on|wait with) Bitcoin\./); assert.match(p.text(), /Long from \$[\d,.]+ to \$[\d,.]+\. Below \$[\d,.]+ I was wrong\./); assert.match(p.text(), /Short from \$[\d,.]+ to \$[\d,.]+\. Above \$[\d,.]+ I was wrong\./);
    assert.match(p.text(), /was right on \d+ of \d+ days\./, "never without its record"); assert.match(p.text(), /Nothing is bought or sold here\./);
    assert.ok(p.sent.every((s) => s.method === "GET"), "looking at a chart sends nothing");
  } finally { await p.done(); }
});
it("what is not there and what can't be read are two different things", async () => {
  for (const [status, words] of [[404, "I have no chart of that."], [503, "I can't read the prices right now."]] as const) { const p = await open("/home#chart-nope", { answer: server(status) }); try { assert.ok(p.text().includes(words), p.text()); } finally { await p.done(); } }
});
it("candles that would be too thin to see become fewer, and lose nothing", () => {
  const few = together(bars, 60); assert.equal(few.length, 60); assert.equal(few.at(-1)!.close, bars.at(-1)!.close); assert.equal(few[0]!.open, bars[0]!.open);
  assert.equal(Math.max(...few.map((b) => b.high)), Math.max(...bars.map((b) => b.high))); assert.equal(together(bars, 500).length, 180);
});
