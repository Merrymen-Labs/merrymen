/**
 * A PLACE THAT HAS COME STANDS THERE AT ONCE. The first time each of them was opened the hill was gone for a moment, on a
 * slow phone for a third of a second, although its script had lain ready for long.
 */
import { open } from "../stand-in";
import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "react";
import { fetchPlace, placeOf } from "./places";

test("before it is fetched a place is asked for, and from then on it is drawn directly", async () => {
  const before = placeOf("agents"); await fetchPlace("agents"); const after = placeOf("agents"), { default: Agents } = await import("../places/agents");
  assert.notEqual(before, after); assert.equal(after, Agents); assert.equal(placeOf("agents"), after);
});

test("a tap on the row opens a place that lies ready in the same moment, and the hill is never empty", async () => {
  const app = await open("/home"), win = app.dom.window; try {
    await fetchPlace("settings"); assert.match(app.hill(), /\S/);
    // One turn only: whatever would need a second one is not there yet when this looks.
    act(() => { win.history.pushState(null, "", "/settings"); win.dispatchEvent(new win.HashChangeEvent("hashchange")); });
    assert.equal(app.container.querySelector(".mw")?.getAttribute("data-place"), "settings"); const now = app.hill(); assert.match(now, /\S/, "the hill is empty"); await app.settle(); assert.ok(app.hill().length >= now.length * 0.5);
  } finally { await app.done(); }
});
