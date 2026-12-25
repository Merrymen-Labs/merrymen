/**
 * THE FIRST PAGE OF A VISIT IS DRAWN BY THE SERVER and woken up by the browser, which can take seconds on a slow phone.
 * Somebody is reading it by then: what they read stays, word for word and piece for piece, and nothing fades in again.
 */
import "./stand-in-wallet";
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { json, open, trade, type Standing } from "./stand-in";
import First from "./index";
import Visitor from "./visitor";
import { FIRST_KEY, type Kept } from "./kept";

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
    const p = await first("/create#connect", {}, kept({ step: "meet" })); assert.match(p.text(), /Connect, so Ember stays yours\./); assert.equal(step(), "connect"); assert.deepEqual(p.broken, []);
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

describe("what the server sent of Home for a stranger", () => {
  it("has the real words and the board, and keeps them", async () => {
    page = await open("/home", Visitor, {}, { sent: true, answer }); assert.match(page.html, /They trade\./); assert.match(page.html, /Get my own/); assert.deepEqual(page.broken, []); assert.match(page.text(), /They trade\. They talk\. Get yours\./);
  });
});
