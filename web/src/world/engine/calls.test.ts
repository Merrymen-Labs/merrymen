/**
 * DETAIL HAS A PRICE, AND THIS IS THE CEILING. What a phone pays for with every picture is each thing that is drawn by
 * itself. The figure before this one was put together from more than a hundred and seventy of them, and held to two hundred, so that
 * nobody added forty buckles without noticing. Whoever stands here is a body and its ink, and one more for each thing worn.
 * How fine each of them may be is held in body.test.ts and worn.test.ts.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3 } from "three";
import { WORN, type WornWord } from "../look";
import type { Actor } from "./actor";
import { NAMES, realBody, somebody } from "./test-body";
import { cut } from "./worn";

const THINGS = Object.values(WORN).flat() as WornWord[], small = { face: 64, dye: 8 };
type Drawn = { isMesh?: boolean; isLine?: boolean; isPoints?: boolean; isSprite?: boolean; material?: unknown };
const calls = (a: Actor) => { let n = 0; a.root.traverse((o) => { const d = o as Drawn; if (d.isMesh || d.isLine || d.isPoints || d.isSprite) n += Array.isArray(d.material) ? d.material.length : 1; }); return n; };

test("a body is drawn in two, whatever is put on it in one more, and somebody with something in every place in eight", () => {
  for (const body of NAMES) for (const lite of [false, true]) {
    assert.equal(calls(somebody(body, [], { ...small, lite })), 2, body);
    for (const w of THINGS) assert.equal(calls(somebody(body, [w], { ...small, lite })), 3, `${w} on ${body}`);
    assert.equal(calls(somebody(body, Object.values(WORN).map((all) => all.at(-1)!), { ...small, lite })), 8, `${body} with everything on`);
  }
});

test("no part of anything worn is off in the sky: a slip in one number is seen by nobody else", () => {
  // Whoever wears it is one high, so nothing reaches further from its own middle than a staff does.
  for (const body of NAMES) for (const w of THINGS) {
    const c = cut(w, realBody(body)); if (!c) continue; const b = new Box3().setFromBufferAttribute(c.geo.getAttribute("position") as never);
    for (const v of [b.min, b.max]) assert.ok(Math.max(...v.toArray().map(Math.abs)) < 0.7, `${w} on ${body} reaches ${JSON.stringify(b)}`);
  }
});
