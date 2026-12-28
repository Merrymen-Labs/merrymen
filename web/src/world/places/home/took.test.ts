/** WHAT ITS OWNER TOOK OUT is one sentence at Home, at once, and nobody asks them whether it was them. */
import assert from "node:assert/strict";
import { it } from "node:test";
import { partEngine } from "../../logic/usePart";
import { NOW, open } from "../../stand-in";

const BOX = "0x7a1F2b9C4d5E6f708192A3b4C5d6E7f8091a2B3c";
const home = async (sent: object[], look: (text: string) => void) => { const p = await open("/home", {}, { before: (w) => w.sessionStorage.setItem("merrymen.money.sent", JSON.stringify(sent)) }); try { await p.settle(); look(p.hill()); } finally { await p.done(); } };
const mine = (more: object) => ({ account: BOX.toLowerCase(), usd: 4, atMs: NOW - 60_000, ...more });

it("a part, and everything", async () => { for (const out of ["part", "all"]) await home([mine({ out })], (t) => { assert.match(t, /You took \$4 out at \d/); assert.ok(!t.includes("If that wasn't you"), t); }); });
it("not a payment, and not what another account sent", async () => { for (const s of [mine({}), mine({ out: "part", account: "0x99" })]) await home([s], (t) => assert.ok(!t.includes("You took"), t)); });
it("one that was on its way when its page was closed is told once the chain has it, and read off nothing else", async () => {
  partEngine.became = async (slip) => ({ kind: "arrived", usd6: BigInt(slip.tries[0]!.usd6), to: slip.tries[0]!.to, tx: slip.tries[0]!.hash, atMs: NOW });
  const key = `merrymen.part.sent.${BOX.toLowerCase()}`, p = await open("/home", {}, { before: (w) => w.localStorage.setItem(key, JSON.stringify({ account: BOX, at: "4", block: "1", sentMs: NOW, tries: [{ hash: `0x${"1".repeat(64)}`, usd6: "4000000", to: BOX }] })) });
  try { await p.settle(); assert.match(p.hill(), /You took \$4 out at \d/); assert.equal(p.dom.window.localStorage.getItem(key), null); } finally { await p.done(); }
});
