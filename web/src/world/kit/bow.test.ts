/** The bow signs, spends and starts. These hold it to firing once, when it is let go, and only for somebody who meant it. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { testDom } from "@/terminal/test-dom";
import { Bow } from "./bow";
import { key, nameOf, pointer, still, tap, touch, toldBy, wait } from "./test-hand";

const one = (c: HTMLElement) => c.querySelector("button")!;

test("it is one ordinary button, named by its own words and nothing else", async () => {
  const d = testDom(); try {
    await d.render(h(Bow, { onDraw: () => {}, children: "Buy $5" })); assert.equal(d.container.querySelectorAll("button").length, 1); assert.equal(nameOf(one(d.container)), "Buy $5"); assert.equal(one(d.container).textContent, "Buy $5"); assert.equal(one(d.container).type, "button");
  } finally { await d.close(); }
});

test("it hears nothing until it is strung, and then fires once for one press", async () => {
  const d = testDom(); let n = 0; try {
    await d.render(h(Bow, { onDraw: () => { n++; }, deafMs: 300, children: "Yes" }));
    await tap(d.dom, one(d.container)); assert.equal(n, 0, "a tap that came too early"); await d.click("Yes"); assert.equal(n, 0, "a screen reader's press that came too early");
    await wait(340); await tap(d.dom, one(d.container)); assert.equal(n, 1); await wait(200); assert.equal(n, 1, "the click after the release is the same press");
  } finally { await d.close(); }
});

test("a finger that came down before it was ready did not mean it, however late it is lifted", async () => {
  const d = testDom(); let n = 0; try {
    await d.render(h(Bow, { onDraw: () => { n++; }, deafMs: 300, children: "Yes" })); await pointer(d.dom, one(d.container), "pointerdown"); await wait(340); await pointer(d.dom, one(d.container), "pointerup"); await pointer(d.dom, one(d.container), "click"); await wait(180); assert.equal(n, 0);
  } finally { await d.close(); }
});

test("new words make it deaf again", async () => {
  const d = testDom(); let n = 0; const draw = (t: string) => d.render(h(Bow, { onDraw: () => { n++; }, deafMs: 300, children: t })); try {
    await draw("Buy $5"); await wait(340); await draw("Buy $50"); await d.click("Buy $50"); assert.equal(n, 0); await wait(340); await d.click("Buy $50"); assert.equal(n, 1);
  } finally { await d.close(); }
});

test("words that change under the finger are not what the finger said yes to", async () => {
  const d = testDom(); let n = 0; const draw = (t: string) => d.render(h(Bow, { onDraw: () => { n++; }, deafMs: 60, children: t })); try {
    await draw("Buy $5"); await wait(90); await pointer(d.dom, one(d.container), "pointerdown"); await draw("Buy $50"); await pointer(d.dom, one(d.container), "pointerup"); await pointer(d.dom, one(d.container), "click"); await wait(180); assert.equal(n, 0);
    await pointer(d.dom, one(d.container), "pointerdown"); await draw("Buy $500"); await wait(90); await pointer(d.dom, one(d.container), "pointerup"); await pointer(d.dom, one(d.container), "click"); await wait(180); assert.equal(n, 0, "however long it stays down");
    await key(d.dom, one(d.container), "keydown", "Enter"); await draw("Buy $5000"); await wait(90); await key(d.dom, one(d.container), "keyup", "Enter"); assert.equal(n, 0, "nor a key that is held"); await key(d.dom, one(d.container), "keydown", "Enter"); await key(d.dom, one(d.container), "keyup", "Enter"); assert.equal(n, 1, "and the next press is meant");
  } finally { await d.close(); }
});

test("a finger that slides away lets go of it without a shot", async () => {
  const d = testDom(); let n = 0; try {
    await d.render(h(Bow, { onDraw: () => { n++; }, deafMs: 0, children: "Yes" })); const b = one(d.container);
    await pointer(d.dom, b, "pointerdown", { kind: "touch" }); await pointer(d.dom, b, "pointermove", { x: 300, y: 4, kind: "touch" }); await pointer(d.dom, b, "pointerup", { x: 300, kind: "touch" }); await wait(180); assert.equal(n, 0);
    await pointer(d.dom, b, "pointerdown", { kind: "touch" }); await pointer(d.dom, b, "pointercancel", { kind: "touch" }); await wait(180); assert.equal(n, 0, "the page took the finger for scrolling");
    await tap(d.dom, b, "touch"); assert.equal(n, 1, "and the next real press still counts");
  } finally { await d.close(); }
});

test("a long pull on a phone sends no click, and fires all the same, once", async () => {
  const d = testDom(); let n = 0; try {
    await d.render(h(Bow, { onDraw: () => { n++; }, deafMs: 0, children: "Yes" })); const b = one(d.container);
    await pointer(d.dom, b, "pointerdown", { kind: "touch" }); await pointer(d.dom, b, "pointermove", { y: 44, kind: "touch" }); await pointer(d.dom, b, "pointerup", { y: 44, kind: "touch" }); assert.equal(n, 1); await wait(180); assert.equal(n, 1);
  } finally { await d.close(); }
});

test("a pull is the string's where nothing else would move, and where something would only after the finger lay still", async () => {
  const d = testDom(); try {
    await d.render(h("div", { className: "page" }, h(Bow, { onDraw: () => {}, deafMs: 0, children: "Yes" }))); const b = one(d.container), page = d.container.querySelector<HTMLElement>(".page")!;
    const pull = async (rest: number, x = 4, y = 30) => { await pointer(d.dom, b, "pointerdown", { kind: "touch" }); await touch(d.dom, b, "touchstart", 4, 4); if (rest) await wait(rest); const kept = await touch(d.dom, b, "touchmove", x, y); await pointer(d.dom, b, "pointercancel", { kind: "touch" }); return kept; };
    assert.equal(await pull(0), true, "nothing here can move"); assert.equal(await pull(0, 40, 6), false, "sideways is no pull"); assert.equal(await pull(200, 4, -30), false, "nor is upwards");
    page.scrollTop = 80; assert.equal(await pull(0), false, "the page is on its way"); assert.equal(await pull(200), true, "it lay still first");
    page.scrollTop = 0; page.setAttribute("data-pulls", ""); assert.equal(await pull(0), false, "this page closes when it is pulled"); assert.equal(await pull(200), true);
  } finally { await d.close(); }
});

test("Enter and Space draw it, letting go fires it; a key that was already held never does", async () => {
  const d = testDom(); let n = 0; try {
    await d.render(h(Bow, { onDraw: () => { n++; }, deafMs: 0, children: "Yes" })); const b = one(d.container);
    await key(d.dom, b, "keydown", "Enter", true); await key(d.dom, b, "keyup", "Enter"); assert.equal(n, 0, "held since before it came");
    const e = await key(d.dom, b, "keydown", "Enter"); assert.equal(e.defaultPrevented, true); assert.equal(n, 0, "not yet let go"); await key(d.dom, b, "keydown", "Enter", true); assert.equal(n, 0); await key(d.dom, b, "keyup", "Enter"); assert.equal(n, 1);
  } finally { await d.close(); }
  const f = testDom(); n = 0; try {
    await f.render(h(Bow, { onDraw: () => { n++; }, deafMs: 0, children: "Yes" })); const b = one(f.container); await key(f.dom, b, "keydown", " "); await key(f.dom, b, "keyup", " "); assert.equal(n, 1);
    await wait(760); await key(f.dom, b, "keydown", "Enter"); await key(f.dom, b, "keydown", "Escape"); await key(f.dom, b, "keyup", "Enter"); assert.equal(n, 1, "Escape lays it down");
  } finally { await f.close(); }
});

test("off, it never fires, can still be reached, and says why", async () => {
  const d = testDom(); let n = 0; try {
    await d.render(h(Bow, { onDraw: () => { n++; }, deafMs: 0, disabled: true, why: "My lantern is out.", children: "Yes" })); const b = one(d.container);
    await tap(d.dom, b); await key(d.dom, b, "keydown", "Enter"); await key(d.dom, b, "keyup", "Enter"); await d.click("Yes"); await wait(180); assert.equal(n, 0); assert.equal(b.getAttribute("aria-disabled"), "true"); assert.equal(b.hasAttribute("disabled"), false); assert.equal(toldBy(b), "My lantern is out.");
    await d.render(h(Bow, { onDraw: () => { n++; }, deafMs: 0, busy: true, children: "Yes" })); await tap(d.dom, one(d.container)); await d.click("Yes"); await wait(180); assert.equal(n, 0); assert.equal(one(d.container).getAttribute("aria-busy"), "true");
  } finally { await d.close(); }
});

test("while the first shot is still in the air a second press does nothing", async () => {
  const d = testDom(); let n = 0, done!: () => void; try {
    await d.render(h(Bow, { onDraw: () => { n++; return new Promise<void>((r) => { done = r; }); }, deafMs: 0, children: "Yes" })); await d.click("Yes"); await d.click("Yes"); await wait(800); await tap(d.dom, one(d.container)); assert.equal(n, 1); done(); await wait(20); await d.click("Yes"); assert.equal(n, 2);
  } finally { await d.close(); }
});

test("calm, it fires just the same and no arrow flies", async () => {
  const d = testDom(); let n = 0; still(d.dom); try {
    await d.render(h(Bow, { onDraw: () => { n++; }, deafMs: 0, children: "Yes" })); await pointer(d.dom, one(d.container), "pointerdown"); await wait(60);
    assert.equal(d.dom.window.document.documentElement.hasAttribute("data-calm"), true, "the stylesheet is told"); assert.ok(one(d.container).hasAttribute("data-down"), "it fills instead"); await pointer(d.dom, one(d.container), "pointerup"); await pointer(d.dom, one(d.container), "click"); assert.equal(n, 1);
    const arrow = [...d.container.querySelectorAll("g")].find((g) => g.querySelector('path[d^="M0 -102"]'))!; await wait(60); assert.equal(arrow.style.opacity, "0");
  } finally { await d.close(); }
});
