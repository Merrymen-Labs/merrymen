/**
 * THE TWO GATES. What stands behind them is held where it is pressed: the rope
 * in useStop.test.ts, the permission page in terminal/wallet-renewal.test.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act, createElement } from "react";
import { renderToString } from "react-dom/server";
import { testDom } from "@/terminal/test-dom";
import { renewalBegins, renewalOn, stopBegins, stopOn, useRenewing } from "./renewal-on";

describe("a stop and a new permission do not cross", () => {
  it("on from the first beginning to the last end, and an end said twice ends one", () => {
    assert.deepEqual([renewalOn(), stopOn()], [false, false]);
    const one = renewalBegins(), two = renewalBegins();
    one(); one();
    assert.deepEqual([renewalOn(), stopOn()], [true, false], "the other one is still at work, and a renewal is no stop");
    two();
    assert.equal(renewalOn(), false);
    const stop = stopBegins();
    assert.deepEqual([renewalOn(), stopOn()], [false, true]);
    stop();
    assert.equal(stopOn(), false);
  });

  it("a drawing hears of it at once, and a page that is not mounted yet says no", async () => {
    const seen: boolean[] = [];
    function Rope() { seen.push(useRenewing()); return null; }
    const over = renewalBegins();
    renderToString(createElement(Rope));
    over();
    assert.deepEqual(seen, [false]);
    const ui = testDom();
    try {
      await ui.render(createElement(Rope));
      let end = () => {};
      await act(async () => { end = renewalBegins(); });
      assert.equal(seen.at(-1), true);
      await act(async () => { end(); });
      assert.equal(seen.at(-1), false);
    } finally { await ui.close(); }
  });
});
