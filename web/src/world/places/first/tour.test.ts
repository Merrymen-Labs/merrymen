/**
 * THE SHORT TOUR: only for whoever asks, only about what is on the page, and it can be left at every moment. What it
 * says of each thing is said by their own agent, or by the house to somebody who has none.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, it } from "node:test";
import { act, createElement as h, Fragment } from "react";
import { ME, open, settle, type Standing } from "./stand-in";
import TourCall, { showMeAround } from "./tour-call";
import { STOPS, torn, wordsAt, type StopId } from "./tour";
import { FIRST } from "./words";

const ALL: StopId[] = ["number", "sentence", "talk", "stop", "lantern", "market", "agents", "money"];
/** A Home with the things that are named, and nothing else of it. */
const home = (has: readonly StopId[]) => function Home() { return h(Fragment, null, ...has.map((id) => h("button", { key: id, "data-tour": id, type: "button" }, id)), h(TourCall)); };
let page: Awaited<ReturnType<typeof open>> | null = null, spare: PropertyDescriptor | undefined;
afterEach(async () => { await page?.done(); page = null; });
const PLACE = "merrymen.tour.v4", MINE = `${PLACE}:${ME.toLowerCase()}`;
const visit = async (has: readonly StopId[] = ALL, who: Standing = {}, at = "/home", before?: () => void) => {
  page = await open(at, home(has), who, { before: () => {
    const proto = (globalThis.window as unknown as { Element: { prototype: Element } }).Element.prototype; spare ??= Object.getOwnPropertyDescriptor(proto, "getBoundingClientRect");
    proto.getBoundingClientRect = function (this: Element) { const i = ALL.indexOf(this.getAttribute("data-tour") as StopId), on = i >= 0; return { x: 0, y: 0, left: on ? 20 + i : 0, top: on ? 100 + i * 80 : 0, right: on ? 120 + i : 0, bottom: on ? 150 + i * 80 : 0, width: on ? 100 : 0, height: on ? 50 : 0, toJSON() {} } as DOMRect; };
    before?.();
  } }); return page;
};
const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); }), ask = async () => { await act(async () => { showMeAround(); }); await settle(); await wait(60); };
const sheet = () => page!.container.querySelector<HTMLElement>(".fi-t"), head = () => sheet()?.querySelector("h2")?.textContent?.replace(/\s+/g, " ").trim() ?? null, stars = () => sheet()?.querySelector(".fi-t-stars")?.getAttribute("aria-label");
const key = async (k: string) => { const W = page!.dom.window; await act(async () => { (W.document.activeElement ?? W.document.body).dispatchEvent(new W.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true })); }); await settle(); };
const agent = { name: "Ember", slug: "ember" }, own: Standing = { signedIn: true, status: { exists: true }, shell: { mine: agent } };

describe("the short tour", () => {
  it("never begins by itself", async () => {
    const p = await visit(); await wait(400); assert.equal(sheet(), null); assert.deepEqual([p.sent, localStorage.getItem(PLACE)], [[], null]);
  });
  it("shows the eight things in their order, one star for each", async () => {
    const p = await visit(ALL, own); await ask(); const seen: (string | null)[] = [head()]; assert.equal(stars(), "1 of 8");
    for (let i = 1; i < 8; i++) { await p.press("Next"); seen.push(head()); assert.equal(stars(), `${i + 1} of 8`); }
    assert.deepEqual(seen, [FIRST.tNumber, FIRST.tSentence, FIRST.tWrite, FIRST.tStop, FIRST.tLantern, FIRST.tMarket, FIRST.tAgents, FIRST.tMoney]);
    assert.equal(p.find("Next"), null); assert.ok(p.find("Done")); await p.press("Done"); await wait(500); assert.equal(sheet(), null);
  });
  it("leaves out what is not on the page, and counts only what is", async () => {
    const p = await visit(["sentence", "market", "agents", "money"]); await ask(); assert.equal(head(), FIRST.tAnySentence); assert.equal(stars(), "1 of 4"); await p.press("Next"); assert.equal(head(), FIRST.tMarket); assert.equal(stars(), "2 of 4"); await p.press("Back"); assert.equal(head(), FIRST.tAnySentence);
  });
  it("can be left at every stop, by a word and by Escape", async () => {
    const p = await visit(ALL, own); await ask(); assert.ok(p.find("Skip the tour")); await p.press("Next"); assert.ok(p.find("Skip the tour")); await p.press("Skip the tour"); await wait(500); assert.equal(sheet(), null);
    await ask(); assert.ok(sheet()); await key("Escape"); await wait(500); assert.equal(sheet(), null);
  });
  it("is turned with the arrow keys, and the page's own keys do nothing under it", async () => {
    const p = await visit(ALL, own); await ask(); const heard: string[] = [], W = p.dom.window; W.addEventListener("keydown", (e) => { heard.push((e as unknown as KeyboardEvent).key); });
    await key("ArrowRight"); assert.equal(head(), FIRST.tSentence); await key("ArrowLeft"); assert.equal(head(), FIRST.tNumber); await key("ArrowLeft"); assert.equal(head(), FIRST.tNumber); await key("2"); await key("t"); await key("w"); assert.deepEqual(heard, []);
    await key("Escape"); await wait(500); await key("2"); assert.deepEqual(heard.filter((k) => k !== "Escape"), ["2"]);
  });
  it("opens the thing that is picked from its topics", async () => {
    const p = await visit(ALL, own); await ask(); await p.press("Topics"); assert.equal(head(), FIRST.tTopicsHead); await p.press(FIRST.tLantern); assert.equal(head(), FIRST.tLantern); assert.equal(stars(), "5 of 8");
  });
  it("offers the language on its first stop, in each language's own name, and goes on where it was", async () => {
    const p = await visit(ALL, own); await ask(); await p.press("Language: English"); assert.equal(head(), FIRST.vTongue); assert.ok(p.find("Español")); assert.ok(p.find("日本語")); assert.equal(p.find("Next"), null); await p.press("Go on"); assert.equal(head(), FIRST.tNumber); await p.press("Next"); assert.equal(p.find("Language: English"), null);
  });
  it("says of a rope that was pulled that it was pulled", async () => {
    const p = await visit(ALL, { signedIn: true, owner: "stopped-stored", stopped: { name: "Ember", slug: "ember" } }); await ask(); for (let i = 0; i < 3; i++) await p.press("Next"); assert.equal(head(), FIRST.tStopped); assert.match(p.text(), /until you start me again/);
  });
  it("keeps the hand of a keyboard inside, also when the pressed word is gone", async () => {
    const p = await visit(ALL, own); await ask(); assert.ok(sheet()!.contains(document.activeElement)); const it = p.find("Topics")!; it.focus(); await p.press("Topics"); assert.ok(sheet()!.contains(document.activeElement)); await key("ArrowRight"); assert.equal(head(), FIRST.tNumber);
  });
  it("goes on where it was left, and from the beginning once it was ended", async () => {
    const p = await visit(ALL, own); await ask(); await p.press("Next"); await p.press("Next"); assert.equal(stars(), "3 of 8"); const saved = Object.entries({ ...localStorage }).filter(([k]) => k.startsWith("merrymen.tour")); await p.done(); page = null;
    const again = await visit(ALL, own, "/home", () => { for (const [k, v] of saved) localStorage.setItem(k, String(v)); }); assert.equal(sheet(), null); await ask(); assert.equal(stars(), "3 of 8"); await again.press("Skip the tour"); await wait(500); await ask(); assert.equal(stars(), "1 of 8");
  });
  it("keeps the place in this browser by the name of the thing, one for each login, and tells no server", async () => {
    const p = await visit(ALL, own), before = p.sent.length; await ask(); await p.press("Next"); await p.press("Next"); assert.deepEqual([localStorage.getItem(MINE), localStorage.getItem(PLACE)], ["talk", null]);
    await key("Escape"); await wait(500); assert.equal(localStorage.getItem(MINE), null); assert.deepEqual(p.sent.slice(before), []); await p.done(); page = null;
    const q = await visit(["sentence", "market"]); await ask(); await q.press("Next"); assert.deepEqual([localStorage.getItem(PLACE), localStorage.getItem(MINE)], ["market", null]); await q.press("Done"); await wait(500); assert.deepEqual([q.sent, localStorage.getItem(PLACE)], [[], null]);
  });
  it("begins at the beginning where the place it kept is no stop of it any more, or another tour's", async () => {
    await visit(ALL, own, "/home", () => { localStorage.setItem(MINE, "essentials"); localStorage.setItem(`merrymen.tour.v3:${ME.toLowerCase()}`, '{"done":true,"step":9,"track":"all"}'); }); await ask(); assert.equal(stars(), "1 of 8");
  });
  it("works where the browser keeps nothing", async () => {
    const p = await visit(ALL, own, "/home", () => { const shut = () => { throw new Error("shut"); }, S = (globalThis.window as unknown as { Storage: { prototype: Storage } }).Storage.prototype; Object.assign(S, { getItem: shut, setItem: shut, removeItem: shut }); });
    await ask(); await p.press("Next"); assert.equal(stars(), "2 of 8"); await p.press("Skip the tour"); await wait(500); assert.equal(sheet(), null);
  });
  it("brings whoever asks somewhere else Home first", async () => {
    const p = await visit(ALL, own, "/settings"); await ask(); assert.equal(p.dom.window.location.pathname, "/home");
  });
  it("lets the ear know what it is and where it stands", async () => {
    await visit(ALL, own); await ask(); assert.equal(sheet()!.getAttribute("role"), "dialog"); assert.equal(sheet()!.getAttribute("aria-modal"), "true"); assert.equal(sheet()!.getAttribute("aria-label"), FIRST.tLabel); assert.equal(sheet()!.querySelector(".fi-t-in")?.getAttribute("aria-live"), "polite");
  });
});

describe("what it points at", () => {
  const read = (f: string) => readFileSync(fileURLToPath(new URL(`../../${f}`, import.meta.url)), "utf8"), all = ["frame/row.tsx", "frame/corners.tsx", "places/home/front.tsx", "places/home/talk/Middle.tsx", "places/first/visitor.tsx", "kit/say.tsx"].map(read).join("\n");
  it("exists on the page, by one of the names it is looked for under", () => {
    for (const s of STOPS) assert.ok(s.on.some((sel) => { const name = /data-tour="(\w+)"/.exec(sel)?.[1]; return name ? all.includes(`data-tour="${name}"`) || all.includes(`tour="${name}"`) : [...sel.matchAll(/\.([\w-]+)/g)].every((m) => new RegExp(`["'\`\\s]${m[1]}["'\`\\s]`).test(all)); }), `nothing on the page is called ${s.on.join(" or ")}`);
  });
  it("is told by nobody's agent to somebody who has none", () => { for (const s of STOPS.filter((x) => !["number", "stop", "lantern"].includes(x.id))) for (const k of s.any) assert.doesNotMatch(FIRST[k], /\b(I|I'm|me|my)\b/i, k); });
  it("never promises that talking trades, that stopping sells, or that a stop is there at once", () => {
    assert.match(FIRST.tTalkWhy, /Words alone never buy or sell/); assert.match(FIRST.tWriteWhy, /Words alone never buy or sell/); assert.match(FIRST.tStopWhy, /From my next check on I buy nothing and sell nothing/);
  });
});

describe("where the words stand", () => {
  const phone = { w: 390, h: 844 }, words = { w: 362, h: 220 };
  it("beside the thing, never over it, where there is room", () => {
    for (const hole of [{ x: 195, y: 170, w: 380, h: 110 }, { x: 60, y: 60, w: 130, h: 130 }, { x: 195, y: 580, w: 380, h: 150 }, { x: 60, y: 790, w: 100, h: 100 }]) { const at = wordsAt(hole, words, phone), top = hole.y - hole.h / 2, bottom = hole.y + hole.h / 2; assert.ok(at.y >= 14 && at.y + words.h <= phone.h - 14, `${at.y}`); assert.ok(at.y + words.h <= top || at.y >= bottom, `${JSON.stringify(hole)} is covered`); assert.equal(at.from, at.y < top ? "over" : "under"); }
  });
  it("beside it on a phone lying on its side, where there is no room over it and none under it", () => {
    const side = { w: 844, h: 390 }, few = { w: 430, h: 190 };
    for (const [hole, from] of [[{ x: 747, y: 188, w: 168, h: 76 }, "left"], [{ x: 170, y: 190, w: 300, h: 110 }, "right"]] as const) { const at = wordsAt(hole, few, side); assert.equal(at.from, from); assert.ok(at.y >= 14 && at.y + few.h <= side.h - 14); assert.ok(from === "left" ? at.x >= 14 && at.x + few.w + 40 <= hole.x - hole.w / 2 : at.x >= hole.x + hole.w / 2 + 40 && at.x + few.w <= side.w - 14, `${JSON.stringify(hole)} is covered`); }
    assert.equal(wordsAt({ x: 425, y: 320, w: 190, h: 130 }, few, side).from, "over"); const all = wordsAt({ x: 422, y: 200, w: 800, h: 130 }, few, side); assert.ok(all.y >= 14 && all.y + few.h <= side.h - 14, "what goes across the whole window is told inside it all the same");
  });
  it("in the middle when there is nothing to point at, and always inside the window", () => { const at = wordsAt(null, words, phone); assert.equal(at.from, null); assert.equal(at.x, 14); assert.ok(Math.abs(at.y - (844 - 220) / 2) <= 1); const wide = wordsAt({ x: 1400, y: 60, w: 100, h: 100 }, { w: 520, h: 220 }, { w: 1440, h: 900 }); assert.equal(wide.x, 1440 - 14 - 520); });
  it("draws the same hole every time, closed and round the thing", () => { const d = torn(100, 100, 120, 60); assert.equal(d, torn(100, 100, 120, 60)); assert.match(d, /^M[\d.-]+ [\d.-]+C.*Z$/); const xs = [...d.matchAll(/([\d.-]+) ([\d.-]+)/g)].map((m) => Number(m[1])); assert.ok(Math.min(...xs) > 30 && Math.max(...xs) < 170); });
});
