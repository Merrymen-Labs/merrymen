/**
 * THE FIRST PAGE OF A VISIT IS DRAWN BY THE SERVER and woken up by the browser, which can take seconds on a slow phone.
 * Somebody is reading it by then: what they read stays, word for word and piece for piece, and nothing fades in again.
 */
import "./stand-in-wallet";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, describe, it } from "node:test";
import { json, open, trade, type Standing } from "./stand-in";
import { edgeAbove } from "./front";
import First from "./index";
import Visitor from "./visitor";
import { FIRST_KEY, type Kept } from "./kept";
import { FIRST } from "./words";

let page: Awaited<ReturnType<typeof open>> | null = null; afterEach(async () => { await page?.done(); page = null; });
const answer = (url: string) => (url.includes("/api/opening") ? json({ level: "observe", asOf: 0, why: "held" }) : url.includes("/api/theses") ? json({ source: "sqlite", theses: [trade()] }) : null);
const kept = (o: Partial<Kept>) => () => { localStorage.setItem(FIRST_KEY, JSON.stringify({ name: "Ember", step: "connect", number: null, day: null, list: null, made: null, ...o })); localStorage.setItem("merryman.look.v1:draft", JSON.stringify({ body: "robin", hair: "#e8e4ef", iris: "#c04a3a", skin: "#f2cdb2", cloth: "green", hat: "none", seed: 7 })); };
const now = () => page!.container.querySelector(".fi-page")!, step = () => (JSON.parse(localStorage.getItem(FIRST_KEY)!) as Kept).step;
const first = async (at: string, who: Standing = {}, before?: () => void) => { page = await open(at, First, who, { sent: true, answer, before }); return page; };

describe("what the server sent of the first visit", () => {
  it("already is the page where a stranger meets theirs, and not a sentence that asks them to wait", async () => {
    const p = await first("/create"); assert.match(p.html, /Here is yours\./); assert.match(p.html, /Keep this one/); assert.match(p.html, /I have one already/); assert.doesNotMatch(p.html, /One moment/);
  });
  it("stays where it is when the scripts wake up: the same piece of the page, and it does not come in a second time", async () => {
    const p = await first("/create"); assert.deepEqual(p.broken, []); assert.ok(p.page0); assert.equal(now(), p.page0); assert.equal(now().className, "fi-page"); assert.match(p.text(), /Here is yours\./);
  });
  it("gives way to the page where somebody was the last time, and what they had done is not forgotten by it", async () => {
    const p = await first("/create", {}, kept({ step: "connect" })); assert.match(p.html, /Here is yours\./); assert.match(p.text(), /Connect, so Ember stays yours\./); assert.deepEqual(p.broken, []); assert.equal(now().className, "fi-page is-next"); assert.equal(step(), "connect");
  });
  it("gives way to the page that the address names", async () => {
    const p = await first("/create#connect", {}, kept({ step: "number" })); assert.match(p.text(), /Connect, so Ember stays yours\./); assert.equal(step(), "connect"); assert.deepEqual(p.broken, []); await p.done();
    // They only looked at Ember and kept nobody: no name is put into their mouth.
    const q = await first("/create#connect", {}, kept({ step: "meet" })); assert.ok(q.text().includes(FIRST.cHeadAny)); assert.doesNotMatch(q.text(), /Ember/); assert.equal(step(), "connect"); assert.deepEqual(q.broken, []);
  });
  it("says one moment to whoever has a login, until it is known what they have, and the page that follows just stands there", async () => {
    const p = await first("/create", { reading: true }, kept({ step: "number" })); assert.match(p.html, /One moment\./); assert.doesNotMatch(p.html, /Here is yours/); assert.equal(now().className, "fi-page"); assert.equal(step(), "number"); assert.deepEqual(p.broken, []);
  });
  it("is the same on a wide window", async () => {
    page = await open("/create", First, {}, { sent: true, wide: true, answer }); assert.match(page.html, /Here is yours\./); assert.deepEqual(page.broken, []); assert.equal(now().className, "fi-page");
  });
  it("comes in like a page only when a step follows another", async () => {
    page = await open("/create", First, {}, { answer }); assert.equal(now().className, "fi-page"); await page.press("I have one already"); assert.match(page.text(), /Welcome back\./); assert.equal(now().className, "fi-page is-next");
  });
});

describe("whoever comes from another page of the app", () => {
  it("finds the page where they were at once, without the first one in between", async () => {
    page = await open("/create", First, {}, { answer, before: kept({ step: "connect" }) }); assert.match(page.text(), /Connect, so Ember stays yours\./); assert.equal(now().className, "fi-page"); assert.equal(step(), "connect");
  });
});

describe("whoever comes in by the board with Connect on it", () => {
  const HAS: Standing = { signedIn: true, status: { exists: true }, owner: "found" }, where = () => window.location.pathname + window.location.hash;
  it("finds the way in at once, for those who were here before and for those who were not", async () => {
    page = await open("/create#connect", First, {}, { answer }); assert.ok(page.text().includes(FIRST.cHeadAny)); assert.ok(page.find(FIRST.cEmail) ?? page.find(FIRST.cWallet), "the way in itself"); assert.doesNotMatch(page.text(), /Welcome back|stays yours|Here is yours/); await page.press(FIRST.cMeet); assert.match(page.text(), /Here is yours\./);
  });
  it("is brought home when one is there already, and is not told that they have one", async () => {
    page = await open("/create#connect", First, {}, { answer }); await page.become({ reading: true }); assert.match(page.text(), /One moment\./); await page.become(HAS); assert.equal(where(), "/home"); assert.doesNotMatch(page.text(), /You already have/);
  });
  it("is told so when they had met another one here: it is not theirs, and nothing is lost", async () => {
    page = await open("/create#connect", First, {}, { answer, before: kept({ step: "connect" }) }); await page.become(HAS); assert.match(page.text(), /You already have one\./); assert.equal(window.location.pathname, "/create");
  });
  it("is told so as well at the address of the first visit, when they were signed in before", async () => {
    page = await open("/create", First, HAS, { answer }); assert.match(page.text(), /You already have one\./); assert.equal(window.location.pathname, "/create");
  });
});

describe("what the server sent of Home for a stranger", () => {
  it("has the real words and the board, and keeps them", async () => {
    page = await open("/home", Visitor, {}, { sent: true, answer }); assert.match(page.html, /They trade\./); assert.match(page.html, /Get my own/); assert.deepEqual(page.broken, []); assert.match(page.text(), /They trade\. They talk\. Get yours\./);
  });
});

describe("how high the hill of a page stands that a server sent for no window in particular", () => {
  // The stylesheet's own rules, read as a browser reads them: later ones win where their condition holds.
  const css = readFileSync(new URL("./first.css", import.meta.url), "utf8"), from = css.indexOf("before the first script has run"), rules = css.slice(from, css.indexOf("the short tour:", from));
  const holds = (whens: string, w: number, h: number) => whens.split(",").some((when) => [...when.matchAll(/\((max|min)-(width|height): (\d+)px\)/g)].every(([, side, what, px]) => { const now = what === "width" ? w : h; return side === "max" ? now <= +px! : now >= +px!; }));
  const need = (page: "home" | "meet", w: number, h: number) => { let last = ""; for (const part of rules.split("@media ").slice(1)) { const at = part.indexOf("{"); if (!holds(part.slice(0, at), w, h)) continue; const it = new RegExp(`fi-sent-${page}\\) \\{ --fi-need: ([^;]+);`).exec(part.slice(at)); if (it) last = it[1]!; } return [...last.matchAll(/([\d.]+)(px|vw)/g)].reduce((sum, [, n, unit]) => sum + (unit === "px" ? +n! : (+n! * w) / 100), 0); };
  const brow = (page: "home" | "meet", w: number, h: number) => Math.max(Math.min(0.597 * h, h - need(page, w, h)), Math.min(0.597 * h, 190, Math.max(160, 0.285 * h)));
  it("is where front.ts puts it as soon as the window is known, so nothing moves under a finger", () => {
    // The height of the words and the board as they were measured on these phones, still reading.
    for (const [w, h, front] of [[390, 664, 217], [390, 844, 225], [375, 667, 215], [375, 553, 215], [360, 640, 213], [360, 740, 213], [412, 915, 229], [430, 932, 232], [430, 740, 224], [320, 568, 229]] as const) assert.ok(Math.abs(brow("home", w, h) - edgeAbove(front, h, 44, 128)) <= 8, `Home on ${w}x${h}: ${brow("home", w, h)} and ${edgeAbove(front, h, 44, 128)}`);
    for (const [w, h, front] of [[390, 664, 208], [390, 844, 208], [375, 667, 207], [375, 553, 239], [360, 640, 206], [360, 740, 206], [430, 740, 212], [430, 932, 212], [320, 568, 236]] as const) assert.ok(Math.abs(brow("meet", w, h) - edgeAbove(front, h)) <= 8, `the meeting on ${w}x${h}: ${brow("meet", w, h)} and ${edgeAbove(front, h)}`);
  });
  it("is said by the page itself until it is awake, and only by the two pages that a stranger is sent", async () => {
    page = await open("/home", Visitor, {}, { sent: true, answer }); assert.match(page.markup, /fi-sent fi-sent-home/); assert.equal(page.container.querySelector(".fi-sent"), null); await page.done();
    page = await open("/create", First, {}, { sent: true, answer }); assert.match(page.markup, /fi-sent fi-sent-meet/); assert.equal(page.container.querySelector(".fi-sent"), null); await page.done();
    page = await open("/create", First, { reading: true }, { sent: true, answer }); assert.doesNotMatch(page.markup, /fi-sent/);
  });
});
