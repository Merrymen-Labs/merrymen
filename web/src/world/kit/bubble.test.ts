/** What somebody says: whole at once for whoever has it read aloud, word by word for the eye, and never in anybody's way. */
import "./test-window";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { testDom } from "@/terminal/test-dom";
import { bubbleShape, pieces } from "./bubble";
import * as kit from "./index";
import { still, tap, wait } from "./test-hand";

type Dom = ReturnType<typeof testDom>;
const seen = (d: Dom) => d.container.querySelectorAll(".mw-bubble-on").length;
test("what he says: read aloud it is whole at once, on the page it comes word by word, and a touch does not wait for it", async () => {
  const d = testDom(); let ends = 0, gone = 0; const heard: number[] = []; try {
    const words = "I bought PEPE this morning. Shall I tell you why?"; await d.render(h(kit.Bubble, { seed: "wren", onEnd: () => { ends++; }, onAway: () => { gone++; }, onSyllable: (at) => heard.push(at), children: words }));
    assert.equal(d.container.querySelector("[role=status]")!.textContent, words); assert.ok(seen(d) < 3, "not all of it yet"); await wait(420); const some = seen(d); assert.ok(some > 0 && some < 10, `${some} of 10`); assert.ok(heard.length > 1);
    const box = d.container.querySelector(".mw-bubble")!; await tap(d.dom, box); assert.equal(seen(d), 10); assert.equal(ends, 1); assert.equal(gone, 0); const n = heard.length; await wait(260); assert.equal(heard.length, n, "and it is quiet"); await tap(d.dom, box); assert.equal(gone, 1);
    await d.render(h(kit.Bubble, { seed: "wren", onEnd: () => { ends++; }, children: "Yes." })); await wait(400); assert.equal(seen(d), 1); assert.equal(ends, 2, "to its end by itself");
  } finally { await d.close(); }
});

test("what he says, with less motion or said a while ago: all of it at once", async () => {
  const d = testDom(); try {
    await d.render(h(kit.Bubble, { quiet: true, children: "I bought it at nine." })); assert.equal(seen(d), 5);
    still(d.dom); await d.render(h(kit.Bubble, { key: "calm", children: "I sold it at ten." })); assert.equal(seen(d), 5);
  } finally { await d.close(); }
});

test("where people write without a space between words, it still comes a word at a time, and not a letter is lost", () => {
  for (const words of ["\u4eca\u671dPEPE\u3092\u8cb7\u3044\u307e\u3057\u305f\u3002\u7406\u7531\u3092\u8a71\u3057\u307e\u3057\u3087\u3046\u304b\uff1f", "\u6211\u4eca\u5929\u65e9\u4e0a\u4e70\u4e86PEPE\u3002", "\u0e09\u0e31\u0e19\u0e0b\u0e37\u0e49\u0e2d\u0e41\u0e25\u0e49\u0e27 PEPE \u0e40\u0e21\u0e37\u0e48\u0e2d\u0e40\u0e0a\u0e49\u0e32"]) {
    const all = pieces(words); assert.ok(all.length > 3, `${all.length} pieces`); assert.equal(all.map((x) => x.word + (x.gap ? " " : "")).join(""), words); assert.ok(all.some((x) => x.tight));
  }
  const all = pieces("I bought  PEPE\nthis morning."); assert.deepEqual(all.map((x) => x.word), ["I", "bought", "PEPE", "this", "morning."]); assert.ok(all.every((x) => !x.tight)); assert.deepEqual(all.map((x) => x.gap), [true, true, true, true, false]);
});

test("the paper is always drawn at places that are numbers, whichever side the tail is on", () => {
  for (const side of ["left", "right", "down", "none"] as const) for (const [w, tall] of [[40, 44], [290, 180]] as const) assert.doesNotMatch(bubbleShape(w, tall, side, 26), /NaN|undefined|Infinity/);
});
