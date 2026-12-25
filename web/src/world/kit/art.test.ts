import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { testDom } from "@/terminal/test-dom";
import { ART_NAMES, Art } from "./art";
import { DRAWN, type Bit } from "./art-drawn";

/** Every number of a path that is a place on the sheet, and not part of a word. */
const places = (d: string) => [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));

test("every thing can be drawn, on its sheet, with a pen that finds its way", async () => {
  const page = await testDom(); try {
    for (const name of ART_NAMES) {
      await page.render(h(Art, { name, size: 24 })); const svg = page.container.querySelector("svg")!; assert.ok(svg.querySelector("path,rect"), `${name} is empty`);
      if (name === "mark") continue;
      for (const [how, d, paint] of DRAWN[name] as readonly Bit[]) {
        assert.match(d, /^M-?[\d.]+ -?[\d.]+[ClLHVMQSZ\d\s.\-]*$/, `${name}: ${d.slice(0, 40)}`); for (const n of places(d)) assert.ok(n >= -1 && n <= 49.5, `${name} leaves its sheet at ${n}`);
        assert.equal(how === "k", !paint, `${name}: only ink has no paint`);
      }
    }
  } finally { await page.close(); }
});

test("a drawing says nothing by itself; with a label it is a picture with that name", async () => {
  const page = await testDom(); try {
    await page.render(h(Art, { name: "lantern" })); let svg = page.container.querySelector("svg")!; assert.equal(svg.getAttribute("aria-hidden"), "true"); assert.equal(svg.getAttribute("role"), null);
    await page.render(h(Art, { name: "lantern", label: "12 days left" })); svg = page.container.querySelector("svg")!; assert.equal(svg.getAttribute("role"), "img"); assert.equal(svg.getAttribute("aria-label"), "12 days left"); assert.equal(svg.getAttribute("aria-hidden"), null);
  } finally { await page.close(); }
});

test("it is as big as it is asked to be, and a coin carries a short word", async () => {
  const page = await testDom(); try {
    await page.render(h(Art, { name: "coin", size: 120, text: "PEPE" })); const svg = page.container.querySelector("svg")!; assert.equal(svg.getAttribute("width"), "120"); assert.equal(svg.querySelector("text")!.textContent, "PEPE");
    const big = Number(svg.querySelector("text")!.getAttribute("font-size")); await page.render(h(Art, { name: "coin", text: "VIRTUALS" })); const t = page.container.querySelector("text")!; assert.equal(t.textContent, "VIRTUA"); assert.ok(Number(t.getAttribute("font-size")) < big);
    await page.render(h(Art, { name: "coin", text: "  " })); assert.equal(page.container.querySelector("text"), null);
  } finally { await page.close(); }
});

test("on and off, open and shut, lit and dark are different drawings", () => {
  for (const [a, b] of [["star", "starOff"], ["flame", "flameOff"], ["lantern", "lanternOut"], ["chest", "chestShut"], ["sound", "soundOff"], ["coin", "woodCoin"]] as const) assert.notDeepEqual(DRAWN[a], DRAWN[b], `${a} and ${b}`);
  // A dark thing does not breathe.
  for (const n of ["flameOff", "lanternOut", "starOff"] as const) assert.ok(!(DRAWN[n] as readonly Bit[]).some((b) => b[4]), n);
});

test("the mark of Merrymen is the one it has always been, bar by bar", async () => {
  const page = await testDom(); try {
    await page.render(h(Art, { name: "mark", size: 63 })); const svg = page.container.querySelector("svg")!; assert.equal(svg.getAttribute("viewBox"), "0 0 940 630"); assert.equal(svg.getAttribute("width"), "94"); assert.equal(svg.getAttribute("fill"), "currentColor");
    assert.equal([...svg.querySelectorAll("rect")].map((r) => ["x", "y", "width", "height", "rx"].map((k) => r.getAttribute(k)).join(" ")).join("|"),
      "280 1 324 47 23.5|403 72 258 49 24.5|138 137 51 54 25.5|473 137 227 54 27|742 137 50 54 25|64 212 199 48 24|516 212 204 48 24|766 212 109 48 24|0 288 126 48 24|161 288 582 48 24|812 288 128 48 24|64 366 199 47 23.5|518 366 202 47 23.5|766 366 109 47 23.5|138 436 51 48 24|473 436 227 48 24|742 436 51 48 24|403 510 259 48 24|280 582 324 47 23.5");
  } finally { await page.close(); }
});
