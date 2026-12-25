/** Home's sentence follows one finger to the side. With two, somebody wants the page bigger: then it stands where it stood, whole. */
import { bought, HOUR, open } from "../../stand-in";
import assert from "node:assert/strict";
import { it } from "node:test";
import { act } from "react";

it("a second finger puts the sentence back at once, and lifting both tells nothing older", async () => {
  const p = await open("/home", { feed: { trades: [bought(8, 5, 2 * HOUR), bought(7, 5, 5 * HOUR)], landed: 5 } });
  try {
    const said = () => p.container.querySelector<HTMLElement>(".home-said")!, words = said().textContent;
    const touch = (type: string, ...at: number[]) => act(async () => { const e = new p.dom.window.Event(type, { bubbles: true, cancelable: true }); Object.defineProperty(e, "touches", { value: at.map((x) => ({ clientX: x, clientY: 300 })) }); said().dispatchEvent(e); });
    await touch("touchstart", 100); await touch("touchmove", 180); assert.match(said().style.transform, /translateX\(/, "it goes along with one finger"); assert.notEqual(said().style.opacity, "");
    await touch("touchstart", 180, 260); assert.equal(said().style.transform, ""); assert.equal(said().style.opacity, ""); await touch("touchmove", 120, 330); await touch("touchend", 330); await touch("touchend"); await p.settle();
    assert.equal(said().style.transform, ""); assert.equal(said().textContent, words);
  } finally { await p.done(); }
});
