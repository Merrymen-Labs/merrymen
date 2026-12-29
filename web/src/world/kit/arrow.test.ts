/** The arrow measures money. These hold it to one rule: it says what was chosen, and never makes an amount up. */
import "./test-window";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h, useState } from "react";
import { testDom } from "@/terminal/test-dom";
import { Arrow, along, type ArrowProps } from "./arrow";
import { key, nameOf, pointer, toldBy, typed } from "./test-hand";

const usd = (n: number) => `$${n}`, STOPS = [5, 10, 25, 50];
/** Holds the amount as a page would, and remembers everything the arrow said. */
function rig(first: number | null, o: Partial<ArrowProps> = {}) { const said: (number | null)[] = []; const Page = () => { const [v, set] = useState(first); return h(Arrow, { label: "Most on one buy", stops: STOPS, format: usd, value: v, onChange: (x: number | null) => { said.push(x); set(x); }, ...o }); }; return { said, page: h(Page) }; }
const radios = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('[role="radio"]')], checked = (c: HTMLElement) => radios(c).filter((r) => r.getAttribute("aria-checked") === "true").map((r) => r.textContent);

test("nothing chosen is nothing chosen: no notch is marked, no gold on the shaft, and the page is told nothing", async () => {
  const d = testDom(), { said, page } = rig(null); try {
    await d.render(page); const g = d.container.querySelector('[role="radiogroup"]')!; assert.equal(nameOf(g), "Most on one buy"); assert.deepEqual(radios(d.container).map((r) => r.textContent), ["$5", "$10", "$25", "$50"]); assert.deepEqual(checked(d.container), []); assert.deepEqual(said, []);
    assert.equal([...d.container.querySelectorAll<SVGGElement>("g[style]")].every((x) => x.style.opacity === "0"), true); assert.equal(radios(d.container)[0]!.tabIndex, 0, "and it can still be reached");
  } finally { await d.close(); }
});

test("a touch chooses that amount and no other", async () => { const d = testDom(), { said, page } = rig(null); try { await d.render(page); await d.click("$25"); assert.deepEqual(said, [25]); assert.deepEqual(checked(d.container), ["$25"]); } finally { await d.close(); } });

test("arrow keys go a notch at a time and stop at the ends; Home and End go there", async () => {
  const d = testDom(), { said, page } = rig(10); try {
    await d.render(page); const r = radios(d.container); assert.deepEqual(r.map((x) => x.tabIndex), [-1, 0, -1, -1]); await key(d.dom, r[1]!, "keydown", "ArrowRight"); assert.equal(d.dom.window.document.activeElement, r[2]); await key(d.dom, r[2]!, "keydown", "End"); const e = await key(d.dom, r[3]!, "keydown", "ArrowUp"); assert.equal(e.defaultPrevented, true); await key(d.dom, r[3]!, "keydown", "Home"); await key(d.dom, r[0]!, "keydown", "ArrowLeft"); assert.deepEqual(said, [25, 50, 5]);
  } finally { await d.close(); }
});

test("out of reach is out of reach: by finger, by key, and it says how far it goes", async () => {
  const d = testDom(), { said, page } = rig(10, { max: 25 }); try {
    await d.render(page); const r = radios(d.container); assert.equal(r[3]!.getAttribute("aria-disabled"), "true"); await d.click("$50"); await key(d.dom, r[2]!, "keydown", "End"); assert.deepEqual(said, [25]); await key(d.dom, r[2]!, "keydown", "ArrowRight"); assert.deepEqual(said, [25]); assert.match(d.container.textContent!, /\$25 at most\./);
  } finally { await d.close(); }
});

test("off, nothing moves it, and it says why", async () => {
  const d = testDom(), { said, page } = rig(10, { disabled: true, why: "I hunt new coins now.", other: true }); try {
    await d.render(page); await d.click("$25"); await key(d.dom, radios(d.container)[1]!, "keydown", "ArrowRight"); await key(d.dom, radios(d.container)[1]!, "keydown", "7"); assert.deepEqual(said, []); assert.equal(toldBy(d.container.querySelector('[role="radiogroup"]')!), "I hunt new coins now."); assert.equal(d.container.querySelector("input")!.readOnly, true);
  } finally { await d.close(); }
});

test("dragging chooses the notch under the finger, and the touch that ends a drag chooses nothing more", async () => {
  const d = testDom(), { said, page } = rig(5); try {
    await d.render(page); const box = d.container.querySelector<HTMLElement>('[role="radiogroup"]')!; Object.defineProperty(box, "getBoundingClientRect", { value: () => ({ left: 0, top: 0, width: 354, height: 86 }) });
    await pointer(d.dom, box, "pointerdown", { x: 80 }); await pointer(d.dom, box, "pointermove", { x: 84 }); assert.deepEqual(said, [], "a shaky finger is not a drag"); await pointer(d.dom, box, "pointermove", { x: 220 }); await pointer(d.dom, box, "pointermove", { x: 222 }); await pointer(d.dom, box, "pointermove", { x: 900 }); await pointer(d.dom, box, "pointerup", { x: 900 }); assert.deepEqual(said, [25, 50]);
    await d.click("$5"); assert.deepEqual(said, [25, 50], "the click the browser sends after a drag");
  } finally { await d.close(); }
});

test("a typed amount is read by the same reader as everywhere: exact, or not at all", async () => {
  const d = testDom(), { said, page } = rig(null, { other: true, min: 1, max: 500 }); try {
    await d.render(page); const f = d.container.querySelector("input")!; assert.equal(nameOf(d.container.querySelector("label")!), "Another amount");
    await typed(d.dom, f, "60"); assert.equal(said.at(-1), 60); assert.deepEqual(checked(d.container), []); assert.equal(d.container.querySelector('[role="alert"]'), null);
    await typed(d.dom, f, "60x"); assert.equal(said.at(-1), null); assert.match(d.container.querySelector('[role="alert"]')!.textContent!, /can't read that/); assert.equal(f.value, "60x", "what was typed stays as typed");
    await typed(d.dom, f, "900"); assert.equal(said.at(-1), null); assert.match(d.container.querySelector('[role="alert"]')!.textContent!, /\$500 at most/); await typed(d.dom, f, "0"); assert.equal(said.at(-1), null); assert.match(d.container.querySelector('[role="alert"]')!.textContent!, /\$1 at least/);
    await typed(d.dom, f, ""); assert.equal(said.at(-1), null); assert.equal(d.container.querySelector('[role="alert"]'), null, "empty is not a mistake"); await typed(d.dom, f, "25"); assert.deepEqual(checked(d.container), ["$25"]);
    await d.click("$10"); assert.equal(said.at(-1), 10); assert.equal(f.value, "", "a notch takes the place of what was typed");
  } finally { await d.close(); }
});

test("what reads two ways is asked about, and nothing is chosen until it is answered", async () => {
  const d = testDom(), { said, page } = rig(10, { other: true, min: 0.5, max: 5000, decimals: 4 }); try {
    await d.render(page); const f = d.container.querySelector("input")!; await typed(d.dom, f, "1,500"); assert.equal(said.at(-1), null); assert.match(d.container.querySelector('[role="alert"]')!.textContent!, /Which one do you mean/); const answers = [...d.container.querySelectorAll(".mw-arrow-which button")].map((b) => b.textContent); assert.deepEqual(answers.sort(), ["$1.5", "$1500"]);
    await d.click("$1500"); assert.equal(said.at(-1), 1500); assert.equal(d.container.querySelector('[role="alert"]'), null);
  } finally { await d.close(); }
});

test("typing a number at the notches writes it in the field, or goes to the notch that says exactly this", async () => {
  const d = testDom(), one = rig(null), two = rig(null, { other: true }); try {
    await d.render(one.page); const r = radios(d.container); await key(d.dom, r[0]!, "keydown", "2"); assert.deepEqual(one.said, []); await key(d.dom, r[0]!, "keydown", "5"); assert.deepEqual(one.said, [25]);
  } finally { await d.close(); } const e = testDom(); try { await e.render(two.page); await key(e.dom, radios(e.container)[0]!, "keydown", "7"); assert.deepEqual(two.said, [7]); assert.equal(e.container.querySelector("input")!.value, "7"); assert.equal(e.dom.window.document.activeElement, e.container.querySelector("input")); } finally { await e.close(); }
});

test("an amount that is no notch is shown in the field and lies between its neighbours on the shaft", async () => {
  const d = testDom(), { page } = rig(60, { other: true }); try { await d.render(page); assert.equal(d.container.querySelector("input")!.value, "60"); } finally { await d.close(); }
  assert.equal(along(null, STOPS), 0); assert.equal(along(0, STOPS), 0); assert.equal(along(Number.NaN, STOPS), 0); assert.equal(along(5, STOPS), 1); assert.equal(along(50, STOPS), 4); const x = along(17.5, STOPS); assert.ok(x > 2 && x < 3); assert.ok(along(2, STOPS) < 1); assert.ok(along(9000, STOPS) > 4 && along(9000, STOPS) < 5); assert.equal(along(5, []), 0);
});
