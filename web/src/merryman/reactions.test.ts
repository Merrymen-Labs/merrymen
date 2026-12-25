/**
 * WHAT HE SAYS REACHES A SCREEN READER, outside the picture.
 *
 * That a trade says its piece and goes, that a read landing in between is not
 * news, and that a warning about the agent outranks it, is proven for the
 * figure that took this one's place in world/frame/player.test.ts, on the
 * page, with its own clock.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import React, { createElement } from "react";

import { testDom } from "../terminal/test-dom";

let ui: ReturnType<typeof testDom>;
beforeEach(() => { ui = testDom(); });
afterEach(async () => { await ui.close(); });

it("what he says reaches a screen reader, outside the picture", async () => {
  const { Merryman } = await import("./Merryman");
  const { DEFAULT_OUTFIT } = await import("./outfit");
  await ui.render(createElement(Merryman, { outfit: DEFAULT_OUTFIT, bubble: "Couldn't save", label: "Robin" }));
  const status = ui.container.querySelector('[role="status"]')!;
  assert.equal(status.textContent, "Couldn't save");
  assert.equal(status.closest('[role="img"]'), null, "children of role=img are presentational");
  void React;
});
