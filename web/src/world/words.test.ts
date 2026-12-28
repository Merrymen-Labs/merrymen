/**
 * NOBODY EVER SEES HALF A PAGE IN THEIR LANGUAGE.
 *
 * An English page is a page somebody cannot read, and the remedy is obvious. A page where four sentences are Spanish and
 * the fifth is English is one where the reader cannot tell whether that fifth sentence is not translated yet or a word they
 * should know, and that reads as their failure rather than ours. So a place speaks one language whole or not at all, and
 * whatever is said on the tour, the way out of it first, comes from words that can be translated.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import React, { createElement as h, isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FIRST } from "./places/first/words";
import { STOPS } from "./places/first/tour";
import { fill, fillWith, sayOf, Speak, spokenIn, useWords, wholly } from "./words";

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

it("a line that is empty in English does not keep a whole place in English", () => {
  const own = wholly({ "tent.a": "Hola" }, "tent", { a: "Hello", b: "" });
  assert.deepEqual(own, { a: "Hola", b: "" });
  assert.deepEqual(wholly({ "tent.b": "x" }, "tent", { a: "Hello", b: "" }), { a: "Hello", b: "" });
});

describe("what the logic says in whole sentences", () => {
  const ES = {
    "said:Nobody has traded yet.": "Todavía no ha operado nadie.", "said:Looking up…": "Buscando…",
    "said:We cannot see coin prices right now. That is our trouble.": "Ahora no podemos ver los precios. Es cosa nuestra.",
    "said:{a} awake, {b} asleep": "Despiertos: {a}, dormidos: {b}", "said:{a} awake": "Despiertos: {a}",
    "said:As it was at {a}.": "Como estaba a las {a}.",
  };
  it("is found by the sentence itself, whole first, then with its holes, the longer shape before the shorter", () => {
    assert.equal(spokenIn(ES, "Nobody has traded yet."), "Todavía no ha operado nadie.");
    assert.equal(spokenIn(ES, "We cannot see coin prices right now. That is our trouble."), "Ahora no podemos ver los precios. Es cosa nuestra.");
    assert.equal(spokenIn(ES, "3 awake, 2 asleep"), "Despiertos: 3, dormidos: 2");
    assert.equal(spokenIn(ES, "3 awake"), "Despiertos: 3");
    assert.equal(spokenIn(ES, "As it was at 09:15."), "Como estaba a las 09:15.");
  });
  it("several sentences in one are put together, and one that nobody translated leaves all of it in English", () => {
    assert.equal(spokenIn(ES, "Nobody has traded yet. As it was at 09:15."), "Todavía no ha operado nadie. Como estaba a las 09:15.");
    assert.equal(spokenIn(ES, "Nobody has traded yet. Something new."), "Nobody has traded yet. Something new.");
    assert.equal(spokenIn(null, "Nobody has traded yet."), "Nobody has traded yet.");
    assert.equal(spokenIn(ES, ""), "");
  });
  it("what a library threw is said plainly first, in either language, also in the middle of a sentence of ours", () => {
    const BOOK = { "said:The network can't be reached just now.": "Ahora mismo no se puede conectar con la red.", "said:The stop was not confirmed: {a}. Try again.": "La parada no se confirmó: {a}. Prueba otra vez." };
    assert.equal(spokenIn(null, "Failed to fetch"), "The network can't be reached just now."); assert.equal(spokenIn(BOOK, "Load failed"), "Ahora mismo no se puede conectar con la red.");
    assert.equal(spokenIn(BOOK, "The stop was not confirmed: Failed to fetch. Try again."), "La parada no se confirmó: Ahora mismo no se puede conectar con la red. Prueba otra vez.");
    assert.equal(spokenIn(BOOK, "The stop was not confirmed: Robin. Try again."), "La parada no se confirmó: Robin. Prueba otra vez.");
  });
  it("no page draws what was thrown as it came: it goes through the shared words first", () => {
    const bare = readdirSync(import.meta.dirname, { recursive: true, encoding: "utf8" }).filter((f) => /^places\/.*\.tsx$/.test(f)).flatMap((f) => [...readFileSync(path.join(import.meta.dirname, f), "utf8").matchAll(/role="alert"[^>]*>\{[\w.]+\.[\w]*[eE]rror\}/g)].map((m) => `${f}: ${m[0]}`));
    assert.deepEqual(bare, []);
  });
  it("every sentence of the list stands in the code, so a changed one is noticed here and not by a reader", () => {
    const files = readdirSync(import.meta.dirname, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\.|stand-in|tongues/.test(f));
    // The logic says some of it with sentences it shares with the server, and the reasons behind a colon are the publisher's.
    const shared = [..."can-buy why-quiet live-trading-words order-state pace-words relay-deposit revoke-client stop-agent telegram-claims".split(" ").map((f) => `../lib/${f}.ts`), ..."recovery-view groupchat order-follow".split(" ").map((f) => `../terminal/${f}.ts`), "../../../worker/src/thesis-policy.ts", "../../../packages/core/src/autonomy.ts"];
    const code = [...files, ...shared].map((f) => readFileSync(path.join(import.meta.dirname, f), "utf8")).join("\n").replace(/\\(["'`])/g, "$1").replace(/\s+/g, " ");
    const list = JSON.parse(readFileSync(path.join(import.meta.dirname, "tongues", "sentences.json"), "utf8")) as string[];
    assert.ok(list.length > 200); assert.equal(new Set(list).size, list.length);
    const gone = list.filter((s) => !s.split(/\{\w\}/).every((p) => p.trim().length < 3 || code.includes(p.trim())));
    assert.deepEqual(gone, []);
  });
});
