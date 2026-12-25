/** Somebody touched the quill on another page. A phone opens its keyboard only inside that touch, and the line to write on comes a moment later. */
import assert from "node:assert/strict";
import { afterEach, beforeEach, it, mock } from "node:test";
import { testDom } from "@/terminal/test-dom";
import { LINE, focusLine, onWriting, readyToWrite } from "./arrive";

let ui: ReturnType<typeof testDom>, off: (() => void) | null = null;
const phone = (yes: boolean) => { (ui.dom.window as unknown as { matchMedia: unknown }).matchMedia = () => ({ matches: yes }); };
const line = (value = "") => { const el = document.createElement("textarea"); el.id = LINE; el.value = value; document.body.append(el); return el; };
const lent = () => document.querySelector("input");
beforeEach(() => { ui = testDom(); phone(true); }); afterEach(async () => { off?.(); off = null; mock.timers.reset(); await ui.close(); });

it("on a phone something nobody sees holds the caret until the line is there, and then the line has it, behind what stands there", () => {
  readyToWrite(); const f = lent(); assert.ok(f); assert.equal(document.activeElement, f, "inside the touch itself"); assert.equal(f.getAttribute("aria-hidden"), "true"); assert.equal(f.tabIndex, -1);
  const el = line("half a thought"); off = onWriting(); assert.equal(document.activeElement, el); assert.equal(el.selectionStart, "half a thought".length); assert.equal(lent(), null, "nothing of it stays");
});
it("where the line stands already it has the caret at once", () => { const el = line(); off = onWriting(); assert.notEqual(document.activeElement, el, "nobody asked for it"); readyToWrite(); assert.equal(document.activeElement, el); assert.equal(lent(), null); });
it("a page that opens for another reason takes no caret", () => { const el = line(); off = onWriting(); assert.notEqual(document.activeElement, el); });
it("with a mouse nothing is lent, and the line has the caret all the same when it comes", () => { phone(false); readyToWrite(); assert.equal(lent(), null); const el = line(); off = onWriting(); assert.equal(document.activeElement, el); });
it("a line that never comes is not waited for", () => {
  mock.timers.enable({ apis: ["setTimeout"] }); readyToWrite(); assert.ok(lent()); mock.timers.tick(4001); assert.equal(lent(), null); const el = line(); off = onWriting(); assert.notEqual(document.activeElement, el, "that was long ago");
});
it("without a line there is nowhere to go", () => { assert.equal(focusLine(), false); });
