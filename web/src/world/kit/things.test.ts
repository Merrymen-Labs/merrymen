/** The plank, the pegs, the tick, the fold, the hoops, the stones, the ribbon and the basket. */
import "./test-window";
import assert from "node:assert/strict";
import { test } from "node:test";
import { act, createElement as h, useState } from "react";
import { testDom } from "@/terminal/test-dom";
import { Basket } from "./basket";
import { Flip } from "./flip";
import { Fold } from "./fold";
import { Hoops, type HoopState } from "./hoops";
import { Pegs, type PegOption } from "./pegs";
import { Ribbon } from "./ribbon";
import { Stones } from "./stones";
import { Tick } from "./tick";
import { key, nameOf, toldBy } from "./test-hand";

test("a plank is a switch: it asks for the other side and turns only when the thing has changed", async () => {
  const d = testDom(); const asked: boolean[] = []; try {
    await d.render(h(Flip, { on: false, onFlip: (x: boolean) => asked.push(x), label: "Post on X", hint: "In my own words." })); const b = d.container.querySelector("button")!; assert.equal(b.getAttribute("role"), "switch"); assert.equal(b.getAttribute("aria-checked"), "false"); assert.equal(nameOf(b), "Post on X"); assert.equal(toldBy(b), "In my own words."); await d.click("Post on X"); assert.deepEqual(asked, [true]); assert.equal(b.getAttribute("aria-checked"), "false", "asked is not done"); assert.equal(d.container.querySelector("[data-state]")!.getAttribute("data-state"), "off");
    await d.render(h(Flip, { on: true, onFlip: (x: boolean) => asked.push(x), label: "Post on X" })); assert.equal(d.container.querySelector("button")!.getAttribute("aria-checked"), "true"); await d.click("Post on X"); assert.deepEqual(asked, [true, false]);
  } finally { await d.close(); }
});

test("a plank nobody could read is neither on nor off, and cannot be turned", async () => {
  const d = testDom(); let n = 0; try {
    await d.render(h(Flip, { on: null, onFlip: () => { n++; }, label: "Telegram" })); const b = d.container.querySelector("button")!; assert.equal(b.getAttribute("role"), null); assert.equal(b.hasAttribute("aria-checked"), false); assert.equal(b.getAttribute("aria-disabled"), "true"); assert.equal(toldBy(b), "not read yet"); await d.click("Telegram"); assert.equal(n, 0); assert.doesNotMatch(d.container.textContent!, /\bO(n|ff)\b/); assert.equal(d.container.querySelector("[data-state]")!.getAttribute("data-state"), "unread");
    await d.render(h(Flip, { on: true, onFlip: () => { n++; }, label: "X", disabled: true, why: "First connect X." })); await d.click("X"); assert.equal(n, 0); assert.equal(toldBy(d.container.querySelector("button")!), "First connect X."); await d.render(h(Flip, { on: true, onFlip: () => { n++; }, label: "X", busy: true })); await d.click("X"); assert.equal(n, 0);
  } finally { await d.close(); }
});

const WAYS: PegOption[] = [{ id: "a", label: "Careful" }, { id: "b", label: "Weekend", disabled: true, why: "Only with stocks." }, { id: "c", label: "Bold", hint: "More at a time." }];
test("pegs are radios: arrows pass over what is off, and what is off says why on its own slip", async () => {
  const d = testDom(); const got: string[] = []; const Page = () => { const [v, set] = useState<string | null>("a"); return h(Pegs, { options: WAYS, value: v, onPick: (i: string) => { got.push(i); set(i); }, label: "How bold" }); }; try {
    await d.render(h(Page)); const r = [...d.container.querySelectorAll<HTMLElement>('[role="radio"]')]; assert.equal(nameOf(d.container.querySelector('[role="radiogroup"]')!), "How bold"); assert.deepEqual(r.map((x) => x.tabIndex), [0, -1, -1]); assert.equal(toldBy(r[1]!), "Only with stocks."); assert.equal(toldBy(r[2]!), "More at a time.");
    await d.click("Weekend"); assert.deepEqual(got, []); await key(d.dom, r[0]!, "keydown", "ArrowRight"); assert.deepEqual(got, ["c"]); assert.equal(d.dom.window.document.activeElement, r[2]); assert.deepEqual(r.map((x) => x.getAttribute("aria-checked")), ["false", "false", "true"]); await key(d.dom, r[2]!, "keydown", "ArrowRight"); assert.deepEqual(got, ["c", "a"], "round and round"); await d.click("Careful"); assert.deepEqual(got, ["c", "a"], "the chosen one again is no news");
  } finally { await d.close(); }
});
test("with nothing chosen no slip is marked", async () => { const d = testDom(); try { await d.render(h(Pegs, { options: WAYS, value: null, onPick: () => {}, label: "x", shown: true })); assert.equal(d.container.querySelectorAll('[aria-checked="true"]').length, 0); assert.equal(d.container.querySelector<HTMLElement>('[role="radio"]')!.tabIndex, 0); assert.equal(nameOf(d.container.querySelector('[role="radiogroup"]')!), "x"); } finally { await d.close(); } });

test("the tick is never put there by us, only asked for", async () => {
  const d = testDom(); const said: boolean[] = []; try {
    await d.render(h(Tick, { checked: false, onChange: (x: boolean) => said.push(x), children: "I have read this." })); const i = d.container.querySelector("input")!; assert.equal(i.type, "checkbox"); assert.equal(i.checked, false); await act(async () => { d.container.querySelector("label")!.click(); }); assert.deepEqual(said, [true]); assert.equal(i.checked, false, "until the page says so"); await d.render(h(Tick, { checked: true, onChange: (x: boolean) => said.push(x), children: "I have read this." })); assert.equal(i.checked, true);
    await d.render(h(Tick, { checked: false, onChange: (x: boolean) => said.push(x), disabled: true, why: "Read it first.", children: "I have read this." })); await act(async () => { i.click(); }); assert.deepEqual(said, [true]); assert.equal(i.checked, false); assert.equal(toldBy(i), "Read it first.");
  } finally { await d.close(); }
});

test("a fold keeps what was typed in it, and follows the page when the page opens it", async () => {
  const d = testDom(); const heard: boolean[] = []; const draw = (open?: boolean) => d.render(h(Fold, { label: "For experts", open, onToggle: (o: boolean) => heard.push(o), children: h("input", { defaultValue: "" }) })); try {
    await draw(false); const b = d.container.querySelector("button")!; assert.equal(b.getAttribute("aria-expanded"), "false"); assert.equal(d.container.querySelector("input"), null); await d.click("For experts"); const i = d.container.querySelector("input")!; i.value = "typed"; assert.equal(b.getAttribute("aria-expanded"), "true"); assert.equal(b.getAttribute("aria-controls"), i.parentElement!.id); await d.click("For experts"); assert.equal(i.parentElement!.hidden, true); await draw(true); assert.equal(i.parentElement!.hidden, false); assert.equal(i.value, "typed"); assert.deepEqual(heard, [true, false]);
  } finally { await d.close(); }
});

test("hoops are a list that says aloud where it is, and never says done for a step that is not", async () => {
  const d = testDom(); const draw = (...s: HoopState[]) => d.render(h(Hoops, { label: "Starting", steps: s.map((state, i) => ({ label: ["You say yes", "Your wallet signs", "I look"][i]!, state, note: state === "failed" ? "The wallet said no." : undefined })) })); const live = () => d.container.querySelector('[aria-live="polite"]')!.textContent; try {
    await draw("todo", "todo", "todo"); assert.equal(live(), ""); assert.ok(d.container.querySelector(".mw-hoop-a[data-hidden]"), "no arrow flies before anything has begun"); await draw("done", "now", "todo"); assert.equal(live(), "Your wallet signs: now"); assert.equal(d.container.querySelector('[aria-current="step"]')!.textContent, "Your wallet signs, now"); assert.deepEqual([...d.container.querySelectorAll("ol>li")].map((l) => l.textContent), ["You say yes, done", "Your wallet signs, now", "I look, not yet"]);
    await draw("done", "failed", "todo"); assert.equal(live(), "Your wallet signs: did not work. The wallet said no."); assert.doesNotMatch(d.container.querySelectorAll("li")[1]!.textContent!, /done/); await draw("done", "done", "done"); assert.equal(live(), "I look: done"); assert.ok(d.container.querySelector("[data-over]"));
  } finally { await d.close(); }
});

test("stones say what is there, what is missing and what could not be read; only some can be stepped on", async () => {
  const d = testDom(); let n = 0; try {
    await d.render(h(Stones, { at: "money", items: [{ id: "face", label: "Face", state: "done", onPress: () => { n++; } }, { id: "money", label: "Money in", state: "missing" }, { id: "tg", label: "Telegram", state: "unknown" }] })); assert.deepEqual([...d.container.querySelectorAll("li")].map((l) => l.textContent), ["Face, done", "Money in, still missing", "Telegram, not read yet"]); await d.click("Face"); assert.equal(n, 1); assert.equal(d.container.querySelectorAll("button").length, 1); assert.equal(d.container.querySelector('[aria-current="step"]')!.textContent, "Money in");
  } finally { await d.close(); }
});

test("the ribbon says kept only when it is kept, and while it is saving both answers wait", async () => {
  const d = testDom(); let k = 0, u = 0; const draw = (state: "open" | "saving" | "kept" | "failed", count = 2, note?: string) => d.render(h(Ribbon, { count, state, note, onKeep: () => { k++; }, onUndo: () => { u++; } })); const said = () => d.container.querySelector('[role="status"]')!.textContent!; try {
    await draw("open"); assert.equal(said(), "2 changes"); await d.click("Keep"); await d.click("Undo"); assert.deepEqual([k, u], [1, 1]); await draw("open", 1); assert.equal(said(), "1 change"); await draw("saving"); assert.equal(said(), "Saving…"); await d.click("Keep"); await d.click("Undo"); assert.deepEqual([k, u], [1, 1]); assert.doesNotMatch(d.container.textContent!, /Kept/);
    await draw("failed", 2, "The server did not answer."); assert.match(said(), /^Not kept\./); await d.click("Keep"); assert.equal(k, 2); await draw("kept", 2, "I follow it from my next look."); assert.match(said(), /^Kept\./); assert.equal(d.container.querySelectorAll("button").length, 0);
  } finally { await d.close(); }
});

test("a tag comes out with a touch, Enter, Delete or Backspace, and the keys do not fall off the page", async () => {
  const d = testDom(); const out: string[] = []; const Page = () => { const [l, set] = useState(["Nvidia", "Tesla", "PEPE"]); return h(Basket, { label: "What I may buy", max: 3, empty: "My basket is empty.", items: l.map((x) => ({ id: x, label: x })), onTake: (i: string) => { out.push(i); set((o) => o.filter((x) => x !== i)); }, onAdd: () => {} }); }; const tags = () => [...d.container.querySelectorAll<HTMLElement>("li button")], here = () => d.dom.window.document.activeElement?.textContent; try {
    await d.render(h(Page)); assert.equal(nameOf(tags()[0]!), "Take out Nvidia"); assert.match(d.container.textContent!, /3 of 3\. That is all it holds\./); assert.equal(d.container.querySelector(".mw-basket-add"), null, "nothing more goes in"); tags()[1]!.focus(); await key(d.dom, tags()[1]!, "keydown", "Delete"); assert.deepEqual(out, ["Tesla"]); assert.equal(here(), "PEPE"); assert.match(d.container.textContent!, /2 of 3/); await key(d.dom, tags()[1]!, "keydown", "Backspace"); assert.equal(here(), "Nvidia"); await act(async () => { tags()[0]!.focus(); tags()[0]!.click(); }); assert.deepEqual(out, ["Tesla", "PEPE", "Nvidia"]); assert.equal(here(), "Add one"); assert.match(d.container.textContent!, /My basket is empty\./);
  } finally { await d.close(); }
});
test("a basket nobody may take from has no buttons", async () => { const d = testDom(); try { await d.render(h(Basket, { items: [{ id: "a", label: "Nvidia", note: "not signed yet" }], empty: "" })); assert.equal(d.container.querySelectorAll("button").length, 0); assert.match(d.container.textContent!, /Nvidia.*not signed yet/); } finally { await d.close(); } });
