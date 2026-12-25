import assert from "node:assert/strict";
import { test } from "node:test";
import { inPicture } from "./in-picture";

const foot = { x: 1, y: 2, in: true, unit: 3 };
test("while the engine is still on its way nobody says that nothing will come", () => { assert.equal(inPicture(null, false, false, false), null); });
test("where nothing can be drawn the page draws it at once", () => { assert.equal(inPicture(null, true, false, false), "paper"); });
test("a country that can draw is waited for, but not for ever", () => { assert.equal(inPicture(null, true, true, false), null); assert.equal(inPicture(null, true, true, true), "paper"); assert.equal(inPicture(null, false, false, true), "paper"); });
test("once they stand on it, it is there, however late", () => { assert.equal(inPicture(foot, true, true, false), "drawn"); assert.equal(inPicture(foot, true, true, true), "drawn"); });
