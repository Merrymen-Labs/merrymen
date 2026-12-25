/**
 * NOBODY EVER SEES HALF A PAGE IN THEIR LANGUAGE.
 *
 * An English page is a page somebody cannot read, and the remedy is obvious. A page where four sentences are Spanish and
 * the fifth is English is one where the reader cannot tell whether that fifth sentence is not translated yet or a word they
 * should know, and that reads as their failure rather than ours. So a place speaks one language whole or not at all, and
 * whatever is said on the tour, the way out of it first, comes from words that can be translated.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import React, { createElement as h, isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FIRST } from "./places/first/words";
import { STOPS } from "./places/first/tour";
import { fill, fillWith, sayOf, Speak, useWords, wholly } from "./words";

(globalThis as { React?: unknown }).React = React;
const EN = { hello: "Hello, {name}.", stop: "Stop" } as const, ES = { "door.hello": "Hola, {name}.", "door.stop": "Parar" };
const Page = () => { const say = useWords("door", EN); return h("p", null, `${say("hello", { name: "Robin" })} ${say("stop")}`); };
const shown = (tongue: Record<string, string> | null) => renderToStaticMarkup(h(Speak, { tongue, children: h(Page) }));

describe("a place is all one language or all the other", () => {
  it("whole, once every line of it is there", () => assert.equal(shown(ES), "<p>Hola, Robin. Parar</p>"));
  it("one line that is missing, or empty, turns the whole place back to English", () => {
    const { "door.stop": _, ...less } = ES; assert.equal(shown(less), "<p>Hello, Robin. Stop</p>");
    for (const empty of ["", "  "]) assert.equal(shown({ ...ES, "door.stop": empty }), "<p>Hello, Robin. Stop</p>");
  });
  it("a place that is not finished takes nothing from the ones that are", () => { assert.equal(wholly({ ...ES, "money.stop": "Alto" }, "money", EN), EN); assert.equal(shown({ ...ES, "money.hello": "Buenas" }), "<p>Hola, Robin. Parar</p>"); });
  it("no book at all is English, and English itself is never complained about", () => { assert.equal(wholly(null, "door", EN), EN); assert.equal(shown(null), "<p>Hello, Robin. Stop</p>"); });
});

describe("what is filled into a sentence", () => {
  it("goes into its own hole; one that nobody filled stays to be seen, and is never \"undefined\"", () => { assert.equal(fill("{a} of {b}", { a: 0, b: 3 }), "0 of 3"); assert.equal(fill("{a} of {b}", { a: 1 }), "1 of {b}"); assert.equal(sayOf(EN)("hello", { name: "" }), "Hello, ."); });
  it("a word that can be pressed stands where the language wants it, with its full stop beside it", () => {
    const parts = fillWith("Vete a {go}. Ya.", { go: h("a", { href: "/money" }, "dinero") }); assert.ok(parts.some((p) => isValidElement(p)));
    assert.equal(renderToStaticMarkup(h("p", null, ...parts)), '<p>Vete a <span class="mw-glue"><a href="/money">dinero</a>.</span> Ya.</p>');
  });
});

describe("the tour has no English left in it", () => {
  const drawn = (f: string) => readFileSync(new URL(`./places/first/${f}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, ""), files = ["tour.tsx", "tour-call.tsx", "tongues.tsx"];
  it("every stop has a heading and a sentence, for somebody with an agent and for somebody without", () => { assert.equal(STOPS.length, 8); for (const s of STOPS) for (const keys of [s.mine, s.any]) { assert.equal(keys.length, 2); for (const k of keys) assert.ok(FIRST[k]?.trim(), `${s.id}: ${k}`); } });
  it("the way out of it, the way on and the way to another language are words of the place too", () => {
    // Whoever cannot read a stop needs "Skip" in their own language more than they need the stop.
    const code = files.map(drawn).join("\n"); for (const key of ["tSkip", "tSkipLabel", "nNext", "tDone", "vBack", "tTopics", "vTongue"] as const) { assert.ok(FIRST[key]?.trim(), key); assert.match(code, new RegExp(`"${key}"`), key); }
    for (const f of files) {
      const between = [...drawn(f).matchAll(/>\s*([A-Za-z][A-Za-z ,.'’!?-]{2,})\s*</g)].map((m) => m[1]!.trim()).filter((t) => !/\b(return|const|extends)\b/.test(t)); assert.deepEqual(between, [], `${f} has words between tags`);
      for (const m of drawn(f).matchAll(/\b(?:aria-label|label|title|placeholder|alt)="([^"]*[a-z]{3}[^"]*)"/g)) assert.fail(`${f}: ${m[0]}`);
    }
  });
});
