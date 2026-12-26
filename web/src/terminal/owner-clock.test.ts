/**
 * THE ZONE OF AN OWNER'S OWN BROWSER, told to the room once and never for a
 * visitor. OwnerClock draws nothing, so what is pinned here is what it asks,
 * when, and what it remembers. (These cases stood in the old group chat's test;
 * the room itself is proven in world/places/agents/talk.test.ts.)
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import React, { act } from "react";
import type { MeResponse } from "../../../worker/src/groupchat/types";
import { resetGroupChatForTest, storeForTest } from "./groupchat";
import { OwnerClock } from "./OwnerClock";
import { json, testDom } from "./test-dom";

/** `Date` is held for every case; the timers stay real, but for the one that turns them itself. */
const NOW = new Date(2026, 8, 23, 12, 0, 0).getTime();
const ME = (): MeResponse => ({ signedIn: true, member: true, slug: "myagent", name: "Robin", tz: "Europe/London", tzSource: "browser", muted: false, sleep: { from: "23:10", to: "06:55" } });

let ui: ReturnType<typeof testDom>;
const originalFetch = globalThis.fetch;
let requests: { path: string; method: string; body: Record<string, unknown> | null }[];
let me: MeResponse;
/** Who `/api/auth/session` says is signed in. */
let session: { hosted: boolean; address: string | null };

beforeEach(() => {
  mock.timers.enable({ apis: ["Date"], now: NOW });
  resetGroupChatForTest();
  ui = testDom();
  requests = [];
  me = { ...ME(), member: false };
  session = { hosted: true, address: null };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "https://app.example.test");
    const method = init?.method ?? "GET";
    requests.push({ path: url.pathname, method, body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null });
    if (url.pathname === "/api/auth/session") return json(session);
    // The real route: a signed-out POST is a 401, never `signedIn: false`.
    if (url.pathname === "/api/groupchat/me") return method === "POST" && !session.address ? json({ error: "Sign in to change this." }, 401) : json(me);
    return new Response(null, { status: 404 });
  }) as typeof fetch;
});
afterEach(async () => {
  // First, so a teardown that throws cannot leave Date held for the next test.
  mock.timers.reset();
  await ui.close();
  resetGroupChatForTest();
  globalThis.fetch = originalFetch;
});

/** Let the answers land. Real timers: the minute it waits is far away. */
const settle = () =>
  act(async () => {
    for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
  });

describe("OwnerClock", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, writable: true, value: ui.dom.window.sessionStorage });
  });
  afterEach(() => {
    Reflect.deleteProperty(globalThis, "sessionStorage");
  });

  const KEY = "merrymen.groupchat.tz.v1";
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const posts = () => requests.filter((r) => r.method === "POST" && r.path === "/api/groupchat/me");

  it("NEVER POSTS FOR A VISITOR — the route answers that 401, on every page, for everyone", async () => {
    await ui.render(React.createElement(OwnerClock));
    await settle();
    assert.deepEqual(requests.map((r) => [r.method, r.path]), [["GET", "/api/auth/session"]]);
    assert.equal(sessionStorage.getItem(KEY), null);
    assert.equal(ui.container.innerHTML, "", "it draws nothing");
  });

  it("sends a signed-in owner's zone once per account per session — a second account on the tab is sent too", async () => {
    session = { hosted: true, address: "0xAbC0000000000000000000000000000000000001" };
    me = ME();
    await ui.render(React.createElement(OwnerClock));
    await settle();
    assert.deepEqual(posts().map((r) => r.body), [{ tz: zone, source: "browser" }]);
    assert.equal(sessionStorage.getItem(KEY), `sent:0xabc0000000000000000000000000000000000001:${zone}`);
    assert.equal(storeForTest.get().me?.tz, "Europe/London", "the owner's settings reach the room's panel");
    await ui.remount(React.createElement(OwnerClock));
    await settle();
    assert.equal(posts().length, 1, "not again for the same owner");
    session = { hosted: true, address: "0xdef0000000000000000000000000000000000002" };
    await ui.remount(React.createElement(OwnerClock));
    await settle();
    assert.equal(posts().length, 2, "another owner signing in on the same tab is somebody new");
  });

  it("AN OWNER WHO SIGNS IN WITHOUT A RELOAD is captured within a minute", async () => {
    // Privy's email sign-in finishes in the page: no reload, no remount, and
    // nothing that tells this component. It looks again on its own.
    const t = mock.timers;
    const drain = () =>
      act(async () => {
        for (let i = 0; i < 50; i++) await Promise.resolve();
      });
    // Every test already holds Date; this one holds setTimeout with it.
    t.reset();
    t.enable({ apis: ["setTimeout", "Date"], now: NOW });
    try {
      await ui.render(React.createElement(OwnerClock));
      await drain();
      assert.equal(posts().length, 0);
      session = { hosted: true, address: "0xabc0000000000000000000000000000000000001" };
      me = ME();
      t.tick(59_000);
      await drain();
      assert.equal(posts().length, 0, "not sooner than a minute");
      t.tick(1_000);
      await drain();
    } finally {
      // Real timers again for the settle below; Date stays held, a minute on.
      t.reset();
      t.enable({ apis: ["Date"], now: NOW + 60_000 });
    }
    await settle();
    assert.equal(posts().length, 1);
    assert.equal(sessionStorage.getItem(KEY), `sent:0xabc0000000000000000000000000000000000001:${zone}`);
  });

  it("is silent when the install has no room, and does not ask again", async () => {
    session = { hosted: false, address: null };
    await ui.render(React.createElement(OwnerClock));
    await settle();
    await ui.remount(React.createElement(OwnerClock));
    await settle();
    assert.equal(requests.length, 1);
    assert.equal(sessionStorage.getItem(KEY), "unsupported");
  });
});
