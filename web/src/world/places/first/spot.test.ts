/** What the tour points at has to be there to be seen: a thing with a box can still lie hidden, faded or out of its pane. */
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { JSDOM } from "jsdom";
import { spotIn } from "./spot";

const ROOM = { top: 0, left: 0, width: 390, height: 844 };
let dom: JSDOM; const had = { document: globalThis.document, getComputedStyle: globalThis.getComputedStyle };
/** A page of boxes: `data-box="left top width height"`. */
const page = (html: string) => {
  dom = new JSDOM(`<!doctype html><body>${html}</body>`); Object.assign(globalThis, { document: dom.window.document, getComputedStyle: dom.window.getComputedStyle.bind(dom.window) });
  dom.window.Element.prototype.getBoundingClientRect = function (this: Element) { const [left = 0, top = 0, width = 0, height = 0] = (this.getAttribute("data-box") ?? "").split(" ").map(Number); return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} } as DOMRect; };
};
afterEach(() => { dom.window.close(); Object.assign(globalThis, had); });

describe("where a thing can be seen", () => {
  it("is its box, as far as it is in the window", () => {
    page('<i id="a" data-box="20 100 100 50"></i><i id="b" data-box="350 800 100 100"></i>');
    assert.deepEqual(spotIn(["#a"], ROOM), { left: 20, top: 100, width: 100, height: 50 }); assert.deepEqual(spotIn(["#b"], ROOM), { left: 350, top: 800, width: 40, height: 44 });
  });
  it("is nowhere while it is hidden, faded out, without a size, below the window or not there", () => {
    page('<i id="a" style="visibility:hidden" data-box="0 0 9 9"></i><i id="b" style="display:none" data-box="0 0 9 9"></i><i id="c" style="opacity:0" data-box="0 0 9 9"></i><i id="d" data-box="0 0 0 9"></i><i id="e" data-box="0 900 9 9"></i><div style="opacity:0"><i id="f" data-box="0 0 9 9"></i></div>');
    for (const id of ["a", "b", "c", "d", "e", "f", "nobody"]) assert.equal(spotIn([`#${id}`], ROOM), null, id);
  });
  it("is what its pane shows of it, and nowhere once it is scrolled out of it", () => {
    page('<div style="overflow-y:auto" data-box="0 100 390 200"><i id="a" data-box="10 260 50 80"></i><i id="b" data-box="10 320 50 80"></i></div>');
    assert.deepEqual(spotIn(["#a"], ROOM), { left: 10, top: 260, width: 50, height: 40 }); assert.equal(spotIn(["#b"], ROOM), null);
  });
  it("is the first of its names that can be seen, and of one name the first thing that can", () => {
    page('<i class="x" data-box="0 0 0 0"></i><i class="x" data-box="5 5 20 20"></i><i id="z" data-box="60 60 9 9"></i>');
    assert.equal(spotIn(["#gone", ".x", "#z"], ROOM)?.left, 5); assert.equal(spotIn(["#z", ".x"], ROOM)?.left, 60);
  });
});
