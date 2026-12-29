/**
 * WHO GOES BY KEYBOARD OR BY EAR COMES ALONG. The plate they pressed is gone when a question stands in its place, and the
 * question is gone when it was answered: each time the focus is where the change is, never lost at the top of the page.
 * And it is never taken away from something that is still there.
 */
import { open, type Page } from "./stand-in";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { perps } from "./perps/stand-in";
import { DUST, LIVE, ownerDoes, PAPER, solana, type Room } from "./solana/stand-in";

const at = (p: Page) => p.dom.window.document.activeElement as HTMLElement, words = (p: Page) => `${at(p).tagName} ${at(p).className} ${(at(p).textContent ?? "").slice(0, 80)}`;
/** As with Enter: the control has the focus when it is pressed. */
const enter = async (p: Page, what: string | RegExp) => { const e = p.find(what); assert.ok(e, `nothing called ${what}: ${p.text()}`); e.focus(); assert.equal(at(p), e); await p.tap(what); await p.later(60); };
const inside = (p: Page, css: string, why: string) => { const e = p.container.querySelector(css); assert.ok(e, `${css} is not there`); assert.ok(e.contains(at(p)), `${why}: the focus is on ${words(p)}`); };
const run = async (address: string, server: Parameters<typeof open>[1], look: (p: Page) => Promise<void>) => { const p = await open(address, server); try { await look(p); } finally { await p.done(); } };
const sol = (w: Room, look: (p: Page) => Promise<void>, address = "/solana", more = {}) => run(address, { server: solana(w, more) }, look);

describe("the focus comes along", () => {
  it("into the question about closing, and back to where it was asked", () => run("/perps", { server: perps({}) }, async (p) => {
    await enter(p, "Close all & halt entries"); inside(p, "[role=region]", "the question is open"); await enter(p, "Not now"); inside(p, ".hut-stop", "the question is gone"); assert.ok(p.find("Close all & halt entries")); assert.equal(p.asks().length, 0);
    await enter(p, "Close all & halt entries"); await enter(p, "Close all"); inside(p, ".hut-stop", "the order is on its way"); assert.equal(p.asks().length, 1);
  }));
  it("into a price, and back to the amount", () => sol({}, async (p) => { await enter(p, "What do I get?"); inside(p, ".hut-offer", "the price is there"); await enter(p, "Change it"); inside(p, ".hut-trade-sol", "the price is put away"); assert.ok(p.find("What do I get?")); assert.equal(p.asks().length, 1); }));
  it("into the question about writing off, and back to the coin", () => sol({ paper: PAPER({ positions: [{ mint: DUST, amountRaw: "12000000", decimals: 6 }] }) }, async (p) => { await enter(p, "Can it be sold?"); await enter(p, "Write it off"); inside(p, ".hut-lot", "the question is open"); assert.match(at(p).textContent!, /Write off all of it\?.*This can't be undone/); await enter(p, "Keep it"); inside(p, ".hut-others", "the question is gone"); assert.equal(p.asks().length, 1); }, "/solana", { "POST /api/solana/intent": async () => new Response(JSON.stringify({ error: (await import("../../../logic/useSolanaDesk")).SOLANA_TOO_SMALL }), { status: 400, headers: { "content-type": "application/json" } }) }));
  it("into what the wallet would sign, and back to the amount", () => sol({ mode: "live" }, async (p) => { await p.tap("SOL"); await p.write("How much SOL", "0.001"); await enter(p, "Take it out"); inside(p, ".hut-offer", "it is there to be read"); await enter(p, "Throw it away"); inside(p, ".hut-part", "it is thrown away"); assert.equal(p.asks().length, 1); }, "/solana#out", { "POST /api/solana/owner": ({ body }: { body: Record<string, unknown> | null }) => ownerDoes(body) }));
  it("into the permission that was prepared, and it stays on that page", () => sol({ mode: "live", live: LIVE({ ready: false, session: null, blockers: ["Register a trading permission with your wallet before live trading."] }) }, async (p) => { await enter(p, "Prepare the permission"); inside(p, ".hut-head", "it is prepared"); await enter(p, "Throw it away"); inside(p, ".hut-head", "it is thrown away"); }, "/solana#permission"));
});

describe("and nobody is pulled away", () => {
  it("a page that opens takes the focus to none of its parts", async () => { await sol({}, async (p) => { await p.later(100); assert.equal(at(p), p.dom.window.document.body, words(p)); }); await run("/perps", { server: perps({}) }, async (p) => { await p.later(100); assert.equal(at(p), p.dom.window.document.body, words(p)); }); });
  it("who is on something that is still there stays on it", () => sol({}, async (p) => { const e = p.find("Get money out of Solana")!; e.focus(); await p.tap("What do I get?"); await p.later(60); assert.equal(at(p), e, words(p)); await p.tap("Change it"); await p.later(60); assert.equal(at(p), e, words(p)); }));
});
