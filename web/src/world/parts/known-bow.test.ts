/** WHERE MONEY LEAVES OR A PERMISSION IS SIGNED, OUR PHONE APP ASKS FIRST. Every bow of the app is one that asks or is named here with the reason why not. */
import "../kit/test-window";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { act, createElement as h } from "react";
import { testDom } from "@/terminal/test-dom";
import { KNOWN } from "../logic/known-words";
import { KnownBow } from "./known-bow";

const WORLD = fileURLToPath(new URL("..", import.meta.url));
const WHY_NOT: Record<string, string> = {
  "kit/yes-card.tsx": "a trade: the money stays in the account", "places/market/ask.tsx": "asks for a trade, which has a yes of its own", "places/money/huts/solana/trade.tsx": "a trade",
  "places/first/signing.tsx": "tries once more to bring over what was signed", "places/home/start-hand.tsx": "the same", "places/outside/setup-steps.tsx": "the same, beside two that ask",
  "places/home/front.tsx": "leads to the page where it is signed", "places/home/hills/standing.tsx": "the same", "places/home/hills/wants.tsx": "the same",
  "places/money/end.tsx": "ends a permission, and stopping never waits for a face", "places/money/holder.tsx": "shows which coins somebody holds", "places/money/huts/solana/setup.tsx": "makes an empty account",
  "places/money/price.tsx": "the plan, which is not sold in the phone apps", "places/settings/field.tsx": "a setting inside what was signed", "places/settings/things/gate.tsx": "the same", "places/settings/things/hunt.tsx": "the same", "places/settings/things/x.tsx": "posts, and no money",
  "parts/known-bow.tsx": "this is the one that asks",
};

test("every bow asks, or says why not", () => {
  const files = readdirSync(WORLD, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx") && !f.includes(".test.")), plain = files.filter((f) => /<Bow\b/.test(readFileSync(join(WORLD, f), "utf8"))).map((f) => relative(WORLD, join(WORLD, f)).replaceAll("\\", "/"));
  assert.deepEqual(plain.filter((f) => !(f in WHY_NOT)), [], "a new bow: does it send money out or sign a permission?"); assert.deepEqual(Object.keys(WHY_NOT).filter((f) => !plain.includes(f)), [], "named here and not there any more");
  const asks = files.filter((f) => /<KnownBow\b/.test(readFileSync(join(WORLD, f), "utf8"))); assert.equal(asks.length, 13);
  // What takes everything home, and what takes a part, on every chain there is.
  for (const f of ["money/out-part.tsx", "money/out-say.tsx", "money/gloam-out.tsx", "money/huts/solana/out-sign.tsx"]) assert.match(readFileSync(join(WORLD, "places", f), "utf8"), /<KnownBow what="out"/, f);
});

test("in a browser it is the bow as it is; in our app a no stops it and says so, and a yes goes on", async () => {
  const page = testDom(), w = page.dom.window as unknown as Window & Record<string, unknown>; let went = 0; const draw = async () => { await new Promise((r) => setTimeout(r, 30)); await act(async () => { page.container.querySelector("button")!.click(); await new Promise((r) => setTimeout(r, 750)); }); };
  try {
    await page.render(h(KnownBow, { what: "out", onDraw: () => { went++; }, deafMs: 0, children: "Send" })); await draw(); assert.equal(went, 1); assert.equal(page.container.querySelector("[role=alert]"), null);
    let ok = false; const asked: string[] = [];
    Object.defineProperty(w.navigator, "userAgent", { configurable: true, value: "x MerrymenShell/1 (ios; 1.0.0)" }); w.webkit = { messageHandlers: { merrymenShell: { postMessage: async (t: string) => { const q = JSON.parse(t) as { id: number; ask: string; why?: string }; if (q.ask === "face") asked.push(q.why!); return JSON.stringify({ id: q.id, ok: q.ask === "face" ? ok : true, ...(q.ask === "face" && !ok ? { why: "no" } : {}) }); } } } };
    await draw(); assert.equal(went, 1); assert.deepEqual(asked, [KNOWN.out]); assert.equal(page.container.querySelector("[role=alert]")!.textContent, KNOWN.no);
    ok = true; await draw(); assert.equal(went, 2); assert.equal(page.container.querySelector("[role=alert]"), null);
  } finally { await page.close(); }
});
