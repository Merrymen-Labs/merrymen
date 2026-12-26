/**
 * A FIGURE MOVES ON SCREEN WHEN IT MOVED IN THE WORLD, AND ONLY THEN.
 *
 * The first one of these replayed its movement whenever its text changed, the first time anything was drawn included: put
 * round every price as it stood, a whole list would have turned over at every load, as if every price had just moved. And
 * driven by the raw value it turned over digits that had not changed, because the middle of a quote moves in the fourth
 * decimal and the page prints two. So here only digits turn that stood there before and are others now. (That it is off
 * until it is asked for, and that nothing turns after its time, is in say.test.ts.)
 */
import "./test-window";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { testDom } from "@/terminal/test-dom";
import { Big } from "./say";

async function figure(look: (say: (text: string) => Promise<string[]>, shown: () => string) => Promise<void>) {
  const d = testDom(), turned = () => [...d.container.querySelectorAll("[data-was]")].map((e) => `${e.getAttribute("data-was")}>${e.textContent}`);
  try { await look(async (text) => { await d.render(h(Big, { label: text, roll: true, children: text })); return turned(); }, () => d.container.querySelector("[aria-hidden]")!.textContent!); } finally { await d.close(); }
}

test("the first time it is drawn nothing has moved, and what was not known did not move either", () => figure(async (say, shown) => {
  assert.deepEqual(await say("–"), []); assert.deepEqual(await say("$21.40"), [], "not read, and then read, is a first reading");
  assert.deepEqual(await say("–"), [], "a number that became unknown did not fall"); assert.equal(shown(), "–");
  assert.deepEqual(await say("$20.90"), [], "and what comes after a gap is not held against what stood there before it");
}));

test("a move that the digits do not show is not played", () => figure(async (say) => {
  await say("$250.12"); assert.deepEqual(await say("$250.12"), []);
  assert.deepEqual(await say("$250.52"), ["1>5"], "and one that they show is, up"); assert.deepEqual(await say("$250.12"), ["5>1"], "or down");
}));

test("units are held against units when a digit comes or goes", () => figure(async (say) => { await say("$9.50"); assert.deepEqual(await say("$10.50"), ["9>0"]); assert.deepEqual(await say("$9.50"), ["0>9"]); }));
