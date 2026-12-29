/**
 * THE YARD AS IT IS DRAWN, in the whole app with an answer put together by hand. Where there is none, nothing on the page
 * says that there could be one, and it is not asked for again. Where there is one, a loss is told exactly like a gain.
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { json, open, type Server } from "../../stand-in";
import { forgetYard } from "./useYard";

type Page = Awaited<ReturnType<typeof open>>;
type Bag = Record<string, unknown>;
const HOLDS = { asked: "2026-12-15", may: true, long: { ok: true, days: 111, trades: 118 }, luck: { ok: true, low: 0.004 }, flips: { ok: true, ahead: 995 }, rest: { ok: true, dollars: 12.5 } };
const days = (to: number, flips = true) => ["2026-09-02", "2026-10-20", "2026-12-21"].map((day, i) => ({ day, way: 100 + ((to - 100) * (i + 1)) / 3, low: flips ? 90 - i * 30 : null, mid: flips ? 95 - i * 25 : null, high: flips ? 99 - i * 20 : null }));
const way = (key: string, dollars: number | null, gate: Bag | null = {}, over: Bag = {}) => ({ key, since: "2026-09-01", days: 111, trades: 118, open: 0, stake: 25, dollars, middle: 0.06, ahead: 990, gate: gate && { ...HOLDS, ...(Object.keys(gate).length ? { may: false } : {}), ...gate }, curve: dollars === null ? [] : days(dollars), ...over });
const NOTHING = way("nothing", 100, null, { trades: 0, stake: 0, ahead: null, curve: days(100, false) });
const yard = (...ways: unknown[]) => ({ on: true, at: 1797811200, since: "2026-09-01", start: 100, flippers: 1000, coins: 73, gate: { days: 30, trades: 100, ahead: 990, sure: 99.9, every: 7 }, ways: [...ways, NOTHING] });
const served = (body: unknown, status = 200): Server => ({ answer: (url) => (url.endsWith("/api/proving") ? json(body, status) : null) });
const asked = (p: Page) => p.sent.filter((s) => s.url.endsWith("/api/proving")).length, words = (p: Page) => [...p.container.querySelectorAll(".fhill .mw-words [role=tab]")].map((e) => e.textContent);
const flat = (e: Element | null | undefined) => (e?.textContent ?? "").replace(/\s+/g, " ").trim(), rows = (p: Page) => [...p.container.querySelectorAll<HTMLElement>(".ag-y-list>li")];
/** A land is drawn only where there is room for it. */
const roomy = { before: (win: unknown) => Object.defineProperty((win as { HTMLElement: { prototype: object } }).HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 346 }) };
const look = async (body: unknown, see: (p: Page) => void | Promise<void>, at = "/leaders#yard", status = 200) => { const p = await open(at, served(body, status), roomy as never); try { await see(p); } finally { await p.done(); } };
/** A row is pressed itself: the flag on the field above has the same name. */
const row = (p: Page, key: string) => p.container.querySelector<HTMLElement>(`[data-way="${key}"] [aria-controls]`)!, press = async (p: Page, key: string) => { row(p, key).click(); await p.settle(); };
const typed = async (p: Page, e: Element, key: string) => { e.dispatchEvent(new p.dom.window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); await p.settle(); };
const seen = async (p: Page) => { p.dom.window.document.dispatchEvent(new p.dom.window.Event("visibilitychange")); await p.settle(); }, FIVE = 5 * 60_000 + 1000;
beforeEach(forgetYard);

describe("where there is no yard", () => {
  it("there is no word for it, its address opens the ranking, and nobody asks a second time", () => look({ on: false }, async (p) => {
    assert.equal(p.at(), "/leaders"); assert.deepEqual(words(p), ["Talk", "Just now", "Ranking"]); assert.doesNotMatch(p.text(), /yard|coin-flip|One moment/i); assert.equal(asked(p), 1);
    p.later(FIVE); await seen(p); await p.tap("Just now"); await p.tap("Talk"); p.later(FIVE); await seen(p); await p.go("/leaders#yard"); assert.equal(asked(p), 1); assert.equal(p.at(), "/leaders");
  }));
  it("an answer that did not come says nothing either, and is asked for again after five minutes", () => look({ error: "unread" }, async (p) => {
    assert.equal(p.at(), "/leaders"); assert.deepEqual(words(p), ["Talk", "Just now", "Ranking"]); await seen(p); await p.tap("Just now"); assert.equal(asked(p), 1, "not before five minutes are over");
    p.now(served(yard(way("learner", 174.21)))); p.later(FIVE); await seen(p); assert.equal(asked(p), 2); assert.deepEqual(words(p), ["Talk", "Just now", "Ranking", "The yard"]);
    // Once it was there, an answer that is missing does not take it away: it says itself how old it is.
    p.now(served({}, 503)); p.later(FIVE); await seen(p); assert.equal(asked(p), 3); assert.equal(words(p).length, 4);
  }, "/leaders#yard", 503));
  it("nobody asks for it from another place", () => look(yard(way("learner", 174.21)), async (p) => { assert.equal(asked(p), 0); await p.go("/groupchat"); assert.equal(asked(p), 1); await p.go("/home"); p.later(FIVE); await seen(p); assert.equal(asked(p), 1); }, "/home"));
});

describe("the ways", () => {
  it("stand in the order of what they have, with buying nothing as the line between them", () => look(yard(way("trencher", 2.36), way("sharp-fall", 138.02), way("learner", 174.21), way("coin-flip", 100)), async (p) => {
    assert.match(p.hill(), /Which way beats a coin\?/); assert.deepEqual(words(p), ["Talk", "Just now", "Ranking", "The yard"]); assert.equal(p.container.querySelector(".mw-words [aria-selected=true]")!.textContent, "The yard");
    assert.deepEqual(rows(p).map((r) => flat(r.querySelector("b,.mw-row-t"))), ["A program that learned", "After a sharp fall", "Buying nothing", "A coin-flip", "The hunt as it was"]); assert.match(flat(rows(p)[2]), /^Buying nothingthe line to beat\$100$/); assert.equal(rows(p)[2]!.querySelector("button,a"), null);
    assert.match(flat(rows(p)[1]), /^After a sharp fallahead of 990 of 1,000\$138\.02/); assert.match(p.hill(), /Last look .*73 coins could be bought then\./);
    for (const k of ["learner", "sharp-fall", "coin-flip", "trencher"]) { await press(p, k); assert.ok(p.container.querySelector(".ag-y-in"), k); assert.equal(p.hill().match(/\bpaper\b/gi)?.length, 1, "that it is all on paper is said once"); }
    assert.doesNotMatch(p.hill(), /profitab|proven|\bwins?\b|winner|should buy|\b(he|she|his|her)\b|—/i);
  }));
  it("a loss is told exactly as a gain is: the same things in the same places, as large and in the same colour", () => look(yard(way("learner", 150, { luck: { ok: false } }), way("trencher", 50, { luck: { ok: false } })), async (p) => {
    const shape = (e: Element): string => `${e.tagName}.${e.getAttribute("class") ?? ""}${e.getAttribute("data-tone") ?? ""}(${[...e.children].filter((c) => c.namespaceURI?.endsWith("xhtml")).map(shape).join()})`, at = (i: number) => rows(p)[i]!;
    assert.equal(shape(at(0)), shape(at(2))); assert.equal(at(0).querySelector(".mw-row-n")!.textContent, "$150.00"); assert.equal(at(2).querySelector(".mw-row-n")!.textContent, "$50.00");
    const opened: string[] = []; for (const k of ["learner", "trencher"]) { await press(p, k); opened.push(shape(p.container.querySelector(".ag-y-in")!)); } assert.equal(opened[0], opened[1]);
    assert.match(flat(p.container.querySelector(".ag-y-stand")), /^No real money: so far it has lost money\.$/);
  }));
});

describe("an opened row", () => {
  const stand = async (gate: Bag | null, dollars = 138.02) => { forgetYard(); let words = ""; await look(yard(way("sharp-fall", dollars, gate)), async (p) => { await press(p, "sharp-fall"); words = flat(p.container.querySelector(".ag-y-stand")); }); return words; };
  it("says for each of the four questions alone what is in the way of real money", async () => {
    assert.equal(await stand({ long: { ok: false, days: 111, trades: 93 } }), "No real money yet: it has made 93 of the 100 trades it needs."); assert.equal(await stand({ long: { ok: false, days: 12, trades: 118 } }), "No real money yet: it has traded for 12 of the 30 days it needs.");
    assert.equal(await stand({ luck: { ok: false } }), "No real money yet: its gain could be luck."); assert.equal(await stand({ flips: { ok: false, ahead: 931 } }), "No real money yet: it is ahead of 931 of 1,000 coin-flippers and needs 990."); assert.equal(await stand({ rest: { ok: false, dollars: -1.16 } }), "No real money yet: without its three best trades it would have lost $1.16.");
    assert.equal(await stand({}), "It came through all four. It may ask for real money now, and only an owner can say yes."); assert.equal(await stand(null), "No real money yet: the four questions are asked every 7 days.");
    forgetYard(); await look({ ...yard(way("sharp-fall", 138.02, null)), gate: null }, async (p) => { await press(p, "sharp-fall"); assert.equal(flat(p.container.querySelector(".ag-y-stand")), "No real money yet.", "how often it is asked was not told"); });
  });
  it("has four hoops that say whether they hold, and one sentence for its days", () => look(yard(way("sharp-fall", 138.02, { luck: { ok: false }, rest: { ok: false, dollars: -1.16 } })), async (p) => {
    const it = row(p, "sharp-fall"); assert.equal(it.getAttribute("aria-expanded"), "false"); await press(p, "sharp-fall"); assert.equal(it.getAttribute("aria-expanded"), "true"); assert.ok(p.container.querySelector(`[id="${it.getAttribute("aria-controls")}"]`)); assert.match(flat(it), /2 of 4 hoops$/);
    assert.deepEqual([...p.container.querySelectorAll(".ag-y-hoops li")].map(flat), ["Long enough, 118 trades, 111 days, through", "Not just luck, not sure yet, not through yet", "Ahead of the coins, 995 of 1,000, through", "Without its best three, −$1.16, not through yet"]);
    const land = p.container.querySelector<HTMLElement>("[role=slider]")!, told = p.container.querySelector(`[id="${land.getAttribute("aria-describedby")}"]`); assert.equal(flat(told), "From $100 on 1 Sept to $138.02 on 21 Dec. Nine in ten coin-flippers ended between $30 and $59, the one in the middle at $45.");
    assert.equal(land.getAttribute("aria-valuetext"), "$138.02 on 21 Dec. Nine in ten coin-flippers between $30 and $59."); await typed(p, land, "ArrowLeft"); assert.match(land.getAttribute("aria-valuetext")!, /^\$125\.35 on 20 Oct\. .* \$60 and \$79\.$/); await typed(p, land, "Home"); assert.match(land.getAttribute("aria-valuetext")!, /^\$100 on 1 Sept\./);
    await press(p, "sharp-fall"); assert.equal(p.container.querySelector(".ag-y-in"), null);
    // Its flag on the field opens it too, and leaves it open.
    for (let i = 0; i < 2; i++) { await p.tap(/^After a sharp fall: \$138\.02$/); assert.equal(it.getAttribute("aria-expanded"), "true"); }
  }));
  it("never makes a nought out of what nobody told", () => look({ ...yard(way("learner", null, { long: { ok: null, days: null, trades: null }, luck: {}, flips: { ok: null, ahead: null }, rest: { ok: null, dollars: null } }, { days: null, trades: null, open: null, stake: null, ahead: null }), way("sharp-fall", 101, null, { ahead: null, days: null, trades: null, stake: null, open: null, curve: days(101, false) })), flippers: null, coins: null, at: null }, async (p) => {
    await press(p, "sharp-fall"); const one = p.hill(); await press(p, "learner"); const other = p.hill(); assert.match(one, /not compared yet/); assert.match(other, /What it has now could not be read\./); assert.match(other, /There is no day to draw yet\./); assert.equal(rows(p).at(-1)!.dataset.way, "learner", "without a figure it stands at the end");
    for (const t of [one, other]) { assert.doesNotMatch(t, /\$0|\b0 (of|trades|days|coins)|NaN|undefined|null|\{|Infinity|—/); assert.doesNotMatch(t, /Last look|nine in ten/i); }
  }));
});
