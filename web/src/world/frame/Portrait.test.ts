/** A row's face: the cut-out until the portrait is there, never somebody else's face, and the cut-out for good where nothing can be drawn. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { act } from "react";
import { testDom } from "@/terminal/test-dom";
import { Face, FaceWith } from "../kit/face";
import { lookFrom, type Look } from "../look";
import { drawWith, Portrait, type Brush } from "./Portrait";

const row = (o: Partial<Parameters<typeof Face>[0]>) => h(FaceWith, { draw: Portrait, children: h(Face, { slug: "0xabc", size: 40, look: lookFrom(3), ...o }) });
const settle = () => act(async () => { for (let i = 0; i < 6; i++) await new Promise((ok) => setTimeout(ok, 1)); });

test("the cut-out stands there until the portrait has been drawn, in the same box", async () => {
  const d = testDom(); let done: (u: string) => void = () => {}; try {
    const brush: Brush = () => new Promise((ok) => { done = ok; }); drawWith(brush); await d.render(row({ label: "Shogun" })); await settle(); const box = d.container.querySelector("[role=img]")!; assert.equal(box.getAttribute("aria-label"), "Shogun"); assert.equal(box.getAttribute("style"), "width: 40px; height: 40px;"); assert.ok(d.container.querySelector("svg")); assert.equal(d.container.querySelector("img"), null);
    done("blob:one"); await settle(); assert.equal(d.container.querySelector("img")!.getAttribute("src"), "blob:one"); assert.equal(d.container.querySelector("svg"), null); assert.equal(d.container.querySelector("img")!.getAttribute("alt"), "");
  } finally { drawWith(null); await d.close(); }
});

test("a row handed to somebody else never shows the face of the one before", async () => {
  const d = testDom(), waiting: ((u: string) => void)[] = []; try {
    drawWith(() => new Promise((ok) => { waiting.push(ok); })); await d.render(row({ slug: "0xone", look: lookFrom(101) })); await settle(); waiting.shift()!("blob:first"); await settle(); assert.ok(d.container.querySelector("img"));
    await d.render(row({ slug: "0xtwo", look: lookFrom(102) })); await settle(); assert.equal(d.container.querySelector("img"), null); assert.ok(d.container.querySelector("svg")); waiting.shift()!("blob:second"); await settle(); assert.equal(d.container.querySelector("img")!.getAttribute("src"), "blob:second");
  } finally { drawWith(null); await d.close(); }
});

test("a change of mood keeps the old picture until the new one is there", async () => {
  const d = testDom(), asked: string[] = [], waiting: ((u: string) => void)[] = []; try {
    drawWith((_l: Look, _s, mood) => new Promise((ok) => { asked.push(mood ?? "calm"); waiting.push(ok); })); await d.render(row({ look: lookFrom(201) })); await settle(); waiting.shift()!("blob:calm"); await settle(); await d.render(row({ look: lookFrom(201), mood: "asleep" })); await settle(); assert.equal(d.container.querySelector("img")!.getAttribute("src"), "blob:calm"); waiting.shift()!("blob:asleep"); await settle(); assert.equal(d.container.querySelector("img")!.getAttribute("src"), "blob:asleep"); assert.deepEqual(asked, ["calm", "asleep"]);
  } finally { drawWith(null); await d.close(); }
});

test("a large face also gets a blink, a sleeping or a small one does not", async () => {
  const d = testDom(), asked: string[] = []; try {
    drawWith(async (_l, size, mood, o) => { asked.push(`${size} ${mood ?? "calm"}${o?.shut ? " shut" : ""}`); return `blob:${asked.length}`; });
    await d.render(row({ look: lookFrom(301), size: 62 })); await settle(); assert.equal(d.container.querySelectorAll("img").length, 2); await d.render(row({ slug: "s", look: lookFrom(302), size: 62, mood: "asleep" })); await settle(); assert.equal(d.container.querySelectorAll("img").length, 1); await d.render(row({ slug: "t", look: lookFrom(303), size: 40 })); await settle(); assert.equal(d.container.querySelectorAll("img").length, 1);
    assert.deepEqual(asked, ["62 calm", "62 calm shut", "62 asleep", "40 calm"]);
  } finally { drawWith(null); await d.close(); }
});

test("where nothing can be drawn the cut-out stays, and nobody keeps asking", async () => {
  const d = testDom(); let n = 0; try {
    drawWith(async () => { n++; throw new Error("no graphics here"); }); await d.render(row({ look: lookFrom(401) })); await settle(); assert.ok(d.container.querySelector("svg")); await d.render(row({ slug: "0xother", look: lookFrom(402) })); await settle(); assert.ok(d.container.querySelector("svg")); assert.equal(n, 1);
  } finally { drawWith(null); await d.close(); }
});

test("nobody at all is a shape in the fog, and nothing is drawn for them", async () => {
  const d = testDom(); let n = 0; try { drawWith(async () => { n++; return "blob:x"; }); await d.render(row({ slug: null, look: undefined })); await settle(); assert.ok(d.container.querySelector("svg")); assert.equal(n, 0); } finally { drawWith(null); await d.close(); }
});
