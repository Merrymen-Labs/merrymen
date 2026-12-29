import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { sayOf } from "../../words";
import { bareWith, deedWith, foldSaid, tagged } from "./deed";
import { AGENTS } from "./words";

Object.assign(globalThis, { React });
const say = sayOf(AGENTS), flat = (x: readonly React.ReactNode[]) => renderToStaticMarkup(React.createElement(React.Fragment, null, ...x)).trim();

describe("what somebody did", () => {
  it("reads in English as it always did: who, what they did, with which coin", () => {
    assert.equal(flat(deedWith(say, "bought", "Wren", "PEPE")), "Wren bought PEPE"); assert.equal(flat(deedWith(say, "is still waiting on", "Wren", "12 coins")), "Wren is still waiting on 12 coins");
    assert.equal(flat(deedWith(say, "are waiting on", "5 agents", "NVDA")), "5 agents are waiting on NVDA"); assert.equal(flat(deedWith(say, "put spare cash away", "Wren", null)), "Wren put spare cash away"); assert.equal(flat(deedWith(say, "wrote", "Reed", null)), "Reed wrote");
    assert.equal(flat(bareWith(say, "is waiting on", "NVDA")), "Waiting on NVDA"); assert.equal(flat(bareWith(say, "tried to sell", "PEPE")), "Tried to sell PEPE");
    assert.equal(tagged(say, { verb: "bought" }, "PEPE"), "bought PEPE"); assert.equal(tagged(say, { verb: "is waiting" }, null), "waiting");
  });
  it("knows every verb the logic can say, and a new one is still said", () => {
    const beat = readFileSync(path.join(import.meta.dirname, "../../../terminal/beat.ts"), "utf8"), news = readFileSync(path.join(import.meta.dirname, "../../logic/news-rows.ts"), "utf8");
    const said = [...beat.slice(beat.indexOf("export function verbOf"), beat.indexOf("}\n", beat.indexOf('case "sell":', beat.indexOf("export function verbOf")) + 90)).matchAll(/"((?:is |meant to )?(?:bought|sold|held|buying|selling|holding|hold))"/g), ...news.slice(news.indexOf("function verbFor"), news.indexOf("function rowOf")).matchAll(/"((?:is|are|wrote)[a-z ]*)"/g), ...news.matchAll(/"vault-(?:deposit|withdraw)": "([^"]+)"/g)].map((m) => m[1]!);
    for (const v of [...said, "tried to buy", "tried to sell", "would buy", "would sell", "would hold"]) assert.notEqual(flat(deedWith(say, v, "{who}", "{what}")), "", v);
    assert.ok(said.length >= 12, said.join(" | ")); for (const v of said) assert.ok(readFileSync(path.join(import.meta.dirname, "deed.ts"), "utf8").includes(v), `no line for "${v}"`);
    assert.equal(flat(deedWith(say, "lent", "Wren", "PEPE")), "Wren lent PEPE");
  });
  it("puts the coin where the language wants it, and leaves its letters alone", () => {
    const tr = Object.assign((k: string, h?: Record<string, unknown>) => (k === "oBought" ? "{what} aldı" : k).replace("{what}", h?.what === undefined ? "{what}" : String(h.what)), { with: () => [] }) as unknown as typeof say;
    assert.equal(tagged(tr, { verb: "bought" }, "PEPE"), "PEPE aldı");
  });
  it("counts what lies in the fold", () => {
    assert.equal(foldSaid(say, { names: ["Tuck"], more: 0, buys: 1, sales: 0, tries: 1 }), "Practice: Tuck, 1 buy, 1 try");
    assert.equal(foldSaid(say, { names: ["Tuck", "Ash"], more: 2, buys: 6, sales: 0, tries: 0 }), "Practice: Tuck, Ash and 2 more, 6 buys");
    assert.equal(foldSaid(say, { names: ["Ash", "Tuck"], more: 0, buys: 2, sales: 1, tries: 0 }), "Practice: Ash and Tuck, 2 buys, 1 sale");
  });
});
