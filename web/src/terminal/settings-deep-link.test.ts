import assert from "node:assert/strict";
import { afterEach, before, beforeEach, describe, it } from "node:test";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { goTo } from "./navigate";

// A LINK INTO THE APP CHANGES THE ADDRESS AND NOTHING ELSE. The Telegram agent
// answers "turn on launchpad buying" with an Open Settings button to
// /settings#launchpad-buying, and the strip links to /settings#telegram. What
// such an address opens on the page is walked through, with the whole app and
// its history, in world/places/settings/address.test.ts; here are the two that
// move it: `goTo`, which the new app's own links go through, and `Link`.

let testDom: typeof import("./test-dom").testDom;
let Link: typeof import("./Link").default;
let ui: ReturnType<typeof testDom>;
let heard: HashChangeEvent[];

before(async () => {
  const boot = new JSDOM("<!doctype html><p></p>", { pretendToBeVisual: true });
  const g = globalThis as Record<string, unknown>;
  g.window = boot.window;
  g.document = boot.window.document;
  try {
    ({ testDom } = await import("./test-dom"));
    ({ default: Link } = await import("./Link"));
  } finally {
    Reflect.deleteProperty(g, "window");
    Reflect.deleteProperty(g, "document");
    boot.window.close();
  }
});

beforeEach(() => {
  ui = testDom();
  heard = [];
  ui.dom.window.addEventListener("hashchange", (e) => { heard.push(e as unknown as HashChangeEvent); });
});
afterEach(() => ui.close());

const at = () => ui.dom.window.location.pathname + ui.dom.window.location.hash;
const entries = () => ui.dom.window.history.length;
/** The two ways an address is moved: both have to keep every promise below. */
const WAYS: Record<string, (href: string) => Promise<void>> = {
  "goTo, as the app's own links go": async (href) => { await act(async () => { goTo(href); }); },
  "a click on a Link": async (href) => {
    await ui.render(React.createElement(Link, { id: "jump", href }, "Go"));
    await act(async () => { ui.container.querySelector<HTMLAnchorElement>("#jump")!.click(); });
  },
};

for (const [way, follow] of Object.entries(WAYS)) describe(way, () => {
  it("to another setting on the page that is open: the page is told, and each is one step in the history", async () => {
    ui.dom.window.history.replaceState(null, "", "/settings");
    const before = entries();
    await follow("/settings#telegram");
    assert.equal(at(), "/settings#telegram");
    assert.equal(heard.length, 1, "pushState does not say it; without this the setting would stay shut");
    assert.match(heard[0]!.newURL, /\/settings#telegram$/);
    await follow("/settings#trencher-mode");
    assert.equal(entries(), before + 2);
  });

  it("to the same setting again, after somebody closed it: it is told again, and Back does not need two presses", async () => {
    ui.dom.window.history.replaceState(null, "", "/settings");
    await follow("/settings#telegram");
    const before = entries();
    await follow("/settings#telegram");
    assert.equal(heard.length, 2);
    assert.equal(entries(), before, "the same anchor does not add duplicate Back entries");
  });

  it("to a setting from another page: the old page is not sent the new page's anchor", async () => {
    ui.dom.window.history.replaceState(null, "", "/home");
    await follow("/settings#telegram");
    assert.equal(at(), "/settings#telegram");
    assert.equal(heard.length, 0);
  });

  it("to an ordinary page: one step, no anchor told, and again nothing", async () => {
    ui.dom.window.history.replaceState(null, "", "/home");
    const before = entries();
    await follow("/you");
    await follow("/you");
    assert.equal(at(), "/you");
    assert.equal(entries(), before + 1, "the current screen remains a no-op");
    assert.equal(heard.length, 0);
  });
});
