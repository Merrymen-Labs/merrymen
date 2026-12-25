import assert from "node:assert/strict";
import { test } from "node:test";
import { act, createElement as h, useState } from "react";
import { testDom } from "@/terminal/test-dom";
import { SLOW_MS } from "./late";
import { Mist, Note, Paper, Tag, Trouble } from "./paper";
import { Receipt } from "./receipt";
import { YesCard } from "./yes-card";
import { Face, FaceWith } from "./face";
import { Said } from "./said";
import { key, nameOf, tap, toldBy, wait } from "./test-hand";

const card = (o: Partial<Parameters<typeof YesCard>[0]> = {}) => h(YesCard, { title: "Buy Pepe?", lines: ["Spend $5."], yes: "Yes, do it", no: "Not now", onYes: () => {}, onNo: () => {}, deafMs: 40, ...o });

test("the yes card is one group with its question as its name, and both answers are deaf at first", async () => {
  const d = testDom(); let y = 0, n = 0; try {
    await d.render(card({ onYes: () => { y++; }, onNo: () => { n++; }, warn: "This coin is three hours old.", deafMs: 400 })); const g = d.container.querySelector('[role="group"]')!; assert.equal(nameOf(g), "Buy Pepe?"); assert.match(g.textContent!, /Spend \$5\..*three hours old/s);
    await d.click("Yes, do it"); await d.click("Not now"); assert.deepEqual([y, n], [0, 0]); await wait(440); await d.click("Yes, do it"); assert.deepEqual([y, n], [1, 0]); await d.click("Not now"); assert.deepEqual([y, n], [1, 1]);
  } finally { await d.close(); }
});

test("a dead card has no answers left, only the way to ask again", async () => {
  const d = testDom(); try { await d.render(card({ dead: "This one is old." })); assert.equal(d.container.querySelectorAll("button").length, 0); assert.match(d.container.textContent!, /This one is old\./); } finally { await d.close(); }
});

test("Escape says no, but not while the order is on its way", async () => {
  const d = testDom(); let n = 0; try { await d.render(card({ onNo: () => { n++; } })); await key(d.dom, d.container.querySelector("button")!, "keydown", "Escape"); assert.equal(n, 1); await d.render(card({ onNo: () => { n++; }, busy: true })); await key(d.dom, d.container.querySelector("button")!, "keydown", "Escape"); await wait(70); await d.click("Not now"); assert.equal(n, 1); } finally { await d.close(); }
});

test("a yes that is off says why", async () => {
  const d = testDom(); let y = 0; try { await d.render(card({ onYes: () => { y++; }, disabled: true, why: "The account refuses more than $5." })); await wait(70); await tap(d.dom, d.container.querySelector("button")!); await wait(160); assert.equal(y, 0); assert.equal(toldBy(d.container.querySelector("button")!), "The account refuses more than $5."); } finally { await d.close(); }
});

test("the receipt is a live log, and never says more than its last line knows", async () => {
  const d = testDom(); try {
    await d.render(h(Receipt, { state: "waiting", lines: [{ t: "11:02", text: "Placed, not bought." }] })); const log = d.container.querySelector('[role="log"]')!; assert.equal(log.getAttribute("aria-live"), "polite"); assert.match(log.textContent!, /On its way/); assert.doesNotMatch(log.textContent!, /done/i);
    await d.render(h(Receipt, { state: "unknown", lines: [{ t: "11:02", text: "Placed, not bought." }, { t: "11:09", text: "I can't tell yet." }] })); assert.match(log.textContent!, /not read yet/); assert.doesNotMatch(log.textContent!, /fail|done/i);
    await d.render(h(Receipt, { state: "back", lines: [{ t: "11:03", text: "Nothing was spent.", href: "https://example.test/tx" }] })); assert.doesNotMatch(d.container.textContent!, /fail/i); assert.equal(d.container.querySelector("a")!.textContent, "Nothing was spent.");
  } finally { await d.close(); }
});

test("a note is thrown away once, and is gone only when it has burnt", async () => {
  const d = testDom(); let n = 0; try {
    await d.render(h(Note, { onAway: () => { n++; }, children: "Hello." })); assert.equal(d.container.querySelector('[role="status"]')!.textContent!.trim(), "Hello."); const b = d.container.querySelector("button")!; assert.equal(nameOf(b), "Put away"); await d.click(""); assert.equal(n, 0); await d.click(""); await wait(520); assert.equal(n, 1);
    await d.render(h(Note, { tone: "warn", children: "Careful." })); assert.ok(d.container.querySelector('[role="alert"]')); assert.equal(d.container.querySelector("button"), null);
  } finally { await d.close(); }
});

test("not read yet and could not be read are two different things, both said aloud", async () => {
  const d = testDom(); let n = 0; try {
    await d.render(h(Mist, null)); assert.equal(d.container.querySelector('[role="status"]')!.textContent, "One moment."); await d.render(h(Trouble, { onRetry: () => { n++; }, children: "I can't read my settings just now." })); assert.ok(d.container.querySelector('[role="alert"]')); await d.click("Try again"); assert.equal(n, 1); await d.render(h(Trouble, { onRetry: () => { n++; }, busy: true, children: "No." })); await d.click("Try again"); assert.equal(n, 1);
    await d.render(h(Said, { words: { wait: "Un momento." }, children: h(Mist, null) })); assert.equal(d.container.textContent, "Un momento.");
  } finally { await d.close(); }
});

test("what is read for a long time says so, once, and starts anew with the next thing that is read", async () => {
  const d = testDom(), realSet = globalThis.setTimeout; let due: (() => void)[] = []; try {
    globalThis.setTimeout = ((f: () => void, ms?: number) => (ms === SLOW_MS ? (due.push(f), 0) : realSet(f, ms))) as typeof setTimeout;
    await d.render(h(Mist, null)); assert.equal(d.container.textContent, "One moment."); assert.equal(due.length, 1);
    await act(async () => { due.splice(0).forEach((f) => f()); }); assert.equal(d.container.textContent, "One moment.This is taking longer than usual."); assert.equal(d.container.querySelectorAll('[role="status"]').length, 1);
    await d.render(h(Mist, { key: "next", children: "Reading the chain." })); assert.equal(d.container.textContent, "Reading the chain.");
  } finally { globalThis.setTimeout = realSet; await d.close(); }
});

test("paper with a title is a group, a tag is only its words, and a face without a name is not read out", async () => {
  const d = testDom(); try {
    await d.render(h(Paper, { title: "Was, will be", children: "x" })); assert.equal(nameOf(d.container.querySelector('[role="group"]')!), "Was, will be"); await d.render(h(Tag, { children: "Practice" })); assert.equal(d.container.textContent, "Practice");
    await d.render(h(Face, { slug: "robin", size: 40 })); assert.equal(d.container.querySelector("[aria-hidden]")!.getAttribute("style"), "width: 40px; height: 40px;"); await d.render(h(FaceWith, { draw: () => h("b", null, "drawn"), children: h(Face, { slug: null, size: 40, label: "Hob" }) })); assert.equal(nameOf(d.container.querySelector('[role="img"]')!), "Hob"); assert.equal(d.container.textContent, "drawn");
  } finally { await d.close(); }
});

test("whoever goes by keyboard is taken to the question when their button is gone, and back when it is answered; a focus that is somewhere stays there", async () => {
  const d = testDom(); try {
    const Row = () => { const [asks, setAsks] = useState(false); return h("div", { className: "row" }, asks ? card({ onNo: () => setAsks(false) }) : h("button", { type: "button", onClick: () => setAsks(true) }, "Stop it")); };
    await d.render(h("div", null, h("input", { "aria-label": "elsewhere" }), h(Row))); const on = () => d.dom.window.document.activeElement as HTMLElement | null, press = () => [...d.container.querySelectorAll("button")].find((b) => b.textContent === "Stop it")!;
    press().focus(); await d.click("Stop it"); await wait(80); assert.ok(on()?.classList.contains("mw-yes"), "the card has the focus"); await d.click("Not now"); await wait(20); assert.equal(on()?.textContent, "Stop it", "and the place it stood in has it again");
    d.container.querySelector("input")!.focus(); await d.click("Stop it"); await wait(80); assert.equal(on()?.getAttribute("aria-label"), "elsewhere");
  } finally { await d.close(); }
});
