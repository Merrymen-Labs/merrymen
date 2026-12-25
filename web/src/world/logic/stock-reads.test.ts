import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { LiveToken } from "@/terminal/live";
import { showsStocks, stockReads } from "./stock-reads";

const rest = () => new Promise((r) => setTimeout(r, 0));
const made = () => {
  const asked: string[] = [];
  return { asked, r: stockReads({ quotes: async () => { asked.push("quotes"); return new Map([["0x1", { priceUsd: 2, priceUpdatedAt: 1, uiMultiplier: 1 }]]); }, changes: async (t: LiveToken[]) => { asked.push(`changes ${t.length}`); return new Map([["0x1", 0.5]]); } }) };
};

describe("the stocks are read only while somebody can see them", () => {
  it("asks for nothing on Home, and says nothing about a price it did not read", async () => {
    const { asked, r } = made(); r.look(false);
    assert.equal((await r.quotes()).size, 0); let came = false; void r.changes([{} as LiveToken]).then(() => { came = true; }); await rest();
    assert.deepEqual(asked, []); assert.equal(came, false);
  });
  it("answers the clock's one waiting question when the market is opened, and says that the prices are due now", async () => {
    const { asked, r } = made(); r.look(false); const day = r.changes([{}, {}] as LiveToken[]); await rest();
    assert.equal(r.look(true), true); assert.equal((await day).get("0x1"), 0.5); assert.deepEqual(asked, ["changes 2"]);
    assert.equal((await r.quotes()).size, 1); assert.equal(r.look(true), false, "from one such page to the next nothing is due again");
  });
  it("stops with the last such page, and is due again with the next", async () => {
    const { asked, r } = made(); r.look(true); await r.quotes(); r.look(false); await r.quotes(); assert.deepEqual(asked, ["quotes"]); assert.equal(r.look(true), true);
  });
  it("knows the pages with a stock's price on them", () => {
    for (const [place, page] of [["market", ""], ["market", "coin"], ["market", "find"], ["agents", "now"], ["agents", "agent"], ["home", "talk"], ["home", "holdings"], ["home", "trades"]] as const) assert.equal(showsStocks({ place, page }), true, `${place}/${page}`);
    for (const [place, page] of [["home", ""], ["home", "create"], ["home", "play"], ["agents", "talk"], ["agents", "ranking"], ["money", ""], ["settings", ""]] as const) assert.equal(showsStocks({ place, page }), false, `${place}/${page}`);
  });
});
