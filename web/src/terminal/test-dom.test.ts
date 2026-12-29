import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createElement as h, useState } from "react";
import { testDom } from "./test-dom";

let ui: ReturnType<typeof testDom>;
beforeEach(() => { ui = testDom(); });
afterEach(async () => { await ui.close(); });

/** What a check says when it fails. */
function whyOf(check: () => void): string {
  try { check(); } catch (e) { return (e as Error).message; }
  return "it passed";
}
/** Says how long it is and how it starts: a check about long messages must not print one itself. */
const short = (why: string) => assert.ok(why.length < 250, `${why.length} characters, from ${JSON.stringify(why.slice(0, 120))}`);

function Page() {
  const [on, setOn] = useState(false);
  return h("section", null,
    h("button", { className: on ? "mm-btn on" : "mm-btn", onClick: () => setOn(!on) }, "Press"),
    on ? null : h("p", { className: "hint" }, "off"),
    h("svg", { className: "pic" }),
    h("ul", null, Array.from({ length: 40 }, (_, n) => h("li", { key: n, className: "row" }, `row ${n}`))));
}
const find = (what: string) => ui.container.querySelector(what);
/** Asked first. With React's own keys in sight, the next check to fail would print the page, and that takes more memory than a test run has. */
const outOfSight = (...nodes: Array<Element | undefined>) => assert.deepEqual(nodes.flatMap((node) => Object.keys(node!)), []);

describe("an element in a failed check", () => {
  it("prints as its tag and class, not as the page it hangs in", async () => {
    await ui.render(h(Page));
    outOfSight(ui.container, find("button")!);
    for (const [what, printed] of [["button", '<button class="mm-btn">'], ["svg", '<svg class="pic">'], ["ul", "<ul>"]] as const) {
      const why = whyOf(() => assert.equal(find(what), null));
      short(why);
      assert.ok(why.includes(printed), why);
    }
    short(whyOf(() => assert.equal(find("button")!.firstChild, null)));
    short(whyOf(() => assert.equal(ui.container, null)));
    // Pressed, and drawn anew: the class is the one it has now.
    await ui.click("Press");
    const why = whyOf(() => assert.equal(find("button"), null));
    short(why);
    assert.ok(why.includes('<button class="mm-btn on">'), why);
    await ui.remount(h(Page));
    short(whyOf(() => assert.equal(find("button"), null)));
    short(whyOf(() => assert.equal(ui.container, null)));
  });

  it("is still itself and nobody else: two alike are two", async () => {
    await ui.render(h(Page));
    const [one, two] = Array.from(ui.container.querySelectorAll("li"));
    outOfSight(one, two);
    assert.deepEqual([one], [one]);
    assert.notDeepEqual([one], [two]);
    const why = whyOf(() => assert.deepEqual([one], [two]));
    short(why);
    assert.match(why, /<li class="row">/);
  });

  it("and React goes on as before: a press is heard, and what goes is gone", async () => {
    await ui.render(h(Page));
    assert.ok(find(".hint"));
    await ui.click("Press");
    assert.equal(find(".hint"), null);
    await ui.click("Press");
    assert.ok(find(".hint"));
    await ui.remount(h("p", null, "another"));
    assert.equal(ui.container.textContent, "another");
  });
});
