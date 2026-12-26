/**
 * CHOOSING A LANGUAGE, without its drawing.
 *
 * The reader who needs this cannot read the page, so what counts is that the
 * choice is written down at once, in a cookie of this browser, and that the list
 * goes away again by itself.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import React, { act } from "react";
import { testDom } from "@/terminal/test-dom";
import { useLanguagePicker, type LanguagePickerState } from "./useLanguagePicker";

let ui: ReturnType<typeof testDom>, now: LanguagePickerState;
function Bare() { now = useLanguagePicker(); return React.createElement("div", { ref: now.box }, React.createElement("button", null, now.current.endonym)); }
const press = (work: () => void) => act(async () => { work(); await new Promise((resolve) => setImmediate(resolve)); });
beforeEach(() => { ui = testDom(); });
afterEach(async () => { await ui.close(); });

test("it starts in the language the page is in", async () => {
  document.documentElement.lang = "th";
  await ui.remount(React.createElement(Bare));
  assert.deepEqual([now.tag, now.current.endonym, now.open], ["th", "ไทย", false]);
});

test("the list closes on Escape and on a press outside it, and stays open for one inside", async () => {
  await ui.remount(React.createElement(Bare));
  await press(now.toggle);
  await press(now.toggle);
  assert.equal(now.open, false, "its own button closes it again");
  await press(now.toggle);
  assert.equal(now.open, true);
  await press(() => { document.querySelector("button")!.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true })); });
  assert.equal(now.open, true, "a press inside is a choice, not a way out");
  await press(() => { document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" })); });
  assert.equal(now.open, false);
  await press(now.toggle);
  await press(() => { document.body.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true })); });
  assert.equal(now.open, false);
});

test("a choice is written down before anything else", async () => {
  document.documentElement.lang = "ru";
  await ui.remount(React.createElement(Bare));
  await press(now.toggle);
  await press(() => now.choose("ru"));
  assert.match(document.cookie, /mm_locale=ru/);
  assert.deepEqual([now.tag, now.open, document.documentElement.lang], ["ru", false, "ru"]);
});
