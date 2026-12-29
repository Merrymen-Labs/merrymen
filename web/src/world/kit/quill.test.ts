import "./test-window";
import assert from "node:assert/strict";
import { test } from "node:test";
import { act, createElement as h, useState } from "react";
import { testDom } from "@/terminal/test-dom";
import { Quill, type QuillProps } from "./quill";
import { key, nameOf, still, toldBy, typed } from "./test-hand";

const field = (c: HTMLElement) => c.querySelector<HTMLInputElement | HTMLTextAreaElement>("input,textarea")!;
function rig(first = "", o: Partial<QuillProps> = {}, keep: (t: string) => string = (t) => t) { const said: string[] = []; const Page = () => { const [v, set] = useState(first); return h(Quill, { label: "My name", value: v, onChange: (t: string) => { said.push(t); set(keep(t)); }, ...o }); }; return { said, page: h(Page) }; }

test("a field with its label: an input for a line, a textarea for more", async () => {
  const d = testDom(); try {
    await d.render(rig("Hob").page); const l = d.container.querySelector("label")!; assert.equal(l.textContent, "My name"); assert.equal(l.htmlFor, field(d.container).id); assert.equal(field(d.container).value, "Hob"); assert.equal(d.container.textContent, "My name", "the unseen twin says nothing to anybody");
    await d.render(h(Quill, { label: "Say it", value: "x", onChange: () => {}, lines: 4, quiet: true })); assert.equal(field(d.container).tagName, "TEXTAREA"); assert.equal(nameOf(field(d.container)), "Say it"); assert.equal(d.container.querySelector("label"), null);
  } finally { await d.close(); }
});

test("the caret stays where the hand left it when the page changes the words", async () => {
  const d = testDom(), { page } = rig("robin hood", {}, (t) => t.toUpperCase()); try {
    await d.render(page); const f = field(d.container) as HTMLInputElement; f.focus(); const put = Object.getOwnPropertyDescriptor(d.dom.window.HTMLInputElement.prototype, "value")!.set!;
    await act(async () => { put.call(f, "robxin hood"); f.setSelectionRange(4, 4); f.dispatchEvent(new d.dom.window.Event("input", { bubbles: true })); }); assert.equal(f.value, "ROBXIN HOOD"); assert.equal(f.selectionStart, 4); assert.equal(f.selectionEnd, 4);
  } finally { await d.close(); }
});

test("Enter sends, Shift and Enter does not, and neither does the Enter that ends a Japanese word", async () => {
  const d = testDom(); let sent = 0; const { page } = rig("Buy", { onSend: () => { sent++; }, lines: 4 }); try {
    await d.render(page); const f = field(d.container); let e = await key(d.dom, f, "keydown", "Enter"); assert.equal(sent, 1); assert.equal(e.defaultPrevented, true); const s = new d.dom.window.KeyboardEvent("keydown", { key: "Enter", shiftKey: true, bubbles: true, cancelable: true }); await act(async () => { f.dispatchEvent(s); }); assert.equal(sent, 1); assert.equal(s.defaultPrevented, false);
    const c = new d.dom.window.KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true }); await act(async () => { f.dispatchEvent(c); }); assert.equal(sent, 1); const b = d.container.querySelector("button")!; assert.equal(nameOf(b), "Send"); await act(async () => { b.click(); }); assert.equal(sent, 2);
  } finally { await d.close(); } const n = testDom(); try { const { page: p } = rig("   ", { onSend: () => { sent++; } }); await n.render(p); await key(n.dom, field(n.container), "keydown", "Enter"); await act(async () => { n.container.querySelector("button")!.click(); }); assert.equal(sent, 2, "nothing but spaces is nothing to send"); } finally { await n.close(); }
});

test("a line that sends nowhere leaves Enter to the page", async () => { const d = testDom(); try { await d.render(rig("x").page); const e = await key(d.dom, field(d.container), "keydown", "Enter"); assert.equal(e.defaultPrevented, false); assert.equal(d.container.querySelector("button"), null); } finally { await d.close(); } });

test("a secret goes in and is never written in the page again", async () => {
  const d = testDom(), { said, page } = rig("sk-already-here", { secret: true, label: "Key", max: 12 }); try {
    await d.render(page); const f = field(d.container) as HTMLInputElement; assert.equal(f.type, "password"); assert.equal(f.value, "", "what is already known is not shown"); assert.doesNotMatch(d.container.innerHTML, /already-here/);
    await typed(d.dom, f, "sk-new-key9"); assert.deepEqual(said, ["sk-new-key9"]); assert.doesNotMatch(d.container.innerHTML, /sk-new/); assert.equal(f.getAttribute("value") ?? "", ""); assert.match(d.container.textContent!, /1 left/); assert.equal(f.autocomplete, "off"); assert.equal(d.container.querySelector("[data-text]"), null);
    await d.render(h(Quill, { label: "Key", value: "", onChange: () => {}, secret: true })); assert.equal(field(d.container).value, "", "and is gone from the field when it is cleared");
  } finally { await d.close(); }
});

test("how many letters are left is said only near the end", async () => {
  const d = testDom(), { page } = rig("12345678", { max: 10 }); try { await d.render(page); assert.doesNotMatch(d.container.textContent!, /left/); await typed(d.dom, field(d.container), "123456789"); assert.match(d.container.textContent!, /1 left/); assert.equal(field(d.container).maxLength, 10); } finally { await d.close(); }
});

test("a mistake is told to the field; off, it can be read and not changed, and says why", async () => {
  const d = testDom(); let n = 0; const onChange = () => { n++; }; try {
    await d.render(h(Quill, { label: "Amount", value: "1,5", onChange, error: "Which one do you mean?" })); assert.equal(field(d.container).getAttribute("aria-invalid"), "true"); assert.equal(toldBy(field(d.container)), "Which one do you mean?"); assert.ok(d.container.querySelector('[role="alert"]'));
    await d.render(h(Quill, { label: "Amount", value: "5", onChange, onSend: onChange, disabled: true, why: "I am being saved." })); assert.equal(field(d.container).readOnly, true); assert.equal(toldBy(field(d.container)), "I am being saved."); await typed(d.dom, field(d.container), "6"); await key(d.dom, field(d.container), "keydown", "Enter"); assert.equal(n, 0);
  } finally { await d.close(); }
});

test("calm, the pen is where it should be and does not travel", async () => { const d = testDom(); still(d.dom); try { await d.render(rig("Hob").page); await act(async () => { field(d.container).focus(); }); assert.match(d.container.querySelector<HTMLElement>(".mw-pen")!.style.transform, /rotate\(0deg\)/); } finally { await d.close(); } });
