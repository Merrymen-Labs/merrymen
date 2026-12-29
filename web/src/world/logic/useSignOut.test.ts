/**
 * SIGNING OUT, RUN: BOTH SESSIONS END, PRIVY'S FIRST.
 *
 * `useSignOut` picks one of two hooks when the page loads. A new button only
 * knows that name, so the pick is played here for both kinds of build, and so
 * is what happens when one of the two sessions will not end.
 */
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import React, { act } from "react";
import { deferred, json, testDom } from "@/terminal/test-dom";

const FILE = fileURLToPath(new URL("./useSignOut.ts", import.meta.url));
const need = createRequire(import.meta.url);
const originalFetch = globalThis.fetch;
let ui: ReturnType<typeof testDom>;
let events: string[];
let privyFails: boolean;
let serverFails: boolean;
/** Privy's answer and the server's, held back until a test lets them go. */
let leaving: ReturnType<typeof deferred<void>>;
let answering: ReturnType<typeof deferred<void>>;

/** The hook as a build with Privy on, or off, would load it. Without Privy its provider is missing, so asking for it throws. */
function build(privyOn: boolean): typeof import("./useSignOut") {
  const loader = Module as unknown as { _load: (id: string, parent: { filename?: string }, isMain: boolean) => unknown };
  const load = loader._load;
  const stood = mock.method(loader, "_load", function (this: typeof loader, id: string, parent: { filename?: string }, isMain: boolean) {
    if (parent?.filename === FILE) {
      if (id === "@/lib/privy-client") return { privyEnabled: () => privyOn };
      if (id === "@privy-io/react-auth") return { usePrivy: () => {
        if (!privyOn) throw new Error("no provider above");
        return { logout: async () => { events.push("privy"); await leaving.promise; if (privyFails) throw new Error("Privy unavailable"); } };
      } };
    }
    return load.call(this, id, parent, isMain);
  });
  delete need.cache[FILE];
  try { return need(FILE) as typeof import("./useSignOut"); }
  finally { stood.mock.restore(); delete need.cache[FILE]; }
}

async function press(privyOn: boolean, told: boolean) {
  const { useSignOut } = build(privyOn);
  function Button() {
    const { busy, signOut } = useSignOut({ onStart: () => events.push("start"), after: () => events.push("after"), onError: told ? (m) => events.push(m) : undefined });
    return React.createElement("button", { onClick: signOut, disabled: busy }, busy ? "Signing out…" : "Sign out");
  }
  await ui.render(React.createElement(Button));
  await ui.click("Sign out");
  assert.equal(ui.container.querySelector("button")!.disabled, true, "one press, one sign-out");
  const early = [...events];
  await act(async () => { leaving.resolve(); answering.resolve(); await new Promise((r) => setTimeout(r, 0)); });
  assert.equal(ui.container.querySelector("button")!.disabled, false);
  return early;
}

beforeEach(() => {
  ui = testDom(); events = []; privyFails = false; serverFails = false; leaving = deferred<void>(); answering = deferred<void>();
  globalThis.fetch = async (input, init) => {
    assert.equal(String(input), "/api/auth/logout"); assert.equal(init?.method, "POST");
    events.push("server");
    await answering.promise;
    return serverFails ? json({ error: "down" }, 503) : json({ ok: true });
  };
});
afterEach(async () => { await ui.close(); globalThis.fetch = originalFetch; });

describe("where Privy is on", () => {
  it("the server's session waits until Privy's has ended", async () => {
    assert.deepEqual(await press(true, false), ["start", "privy"], "nothing told to the server yet");
    assert.deepEqual(events, ["start", "privy", "server", "after"]);
  });

  it("still ends the server's session when Privy's will not end, and says so to whoever asked", async () => {
    privyFails = true;
    await press(true, true);
    assert.deepEqual(events, ["start", "privy", "server", "Sign-out did not finish. Retry to end both sessions before using another account."]);
  });

  it("a server that refuses is told too, instead of moving on", async () => {
    serverFails = true;
    await press(true, true);
    assert.deepEqual(events.slice(0, 3), ["start", "privy", "server"]);
    assert.match(events[3]!, /^Sign-out did not finish\./);
    assert.ok(!events.includes("after"));
  });
});

describe("where it is off", () => {
  it("never asks for Privy, and ends the server's session", async () => {
    assert.deepEqual(await press(false, false), ["start", "server"]);
    assert.deepEqual(events, ["start", "server", "after"]);
  });

  it("and says when that did not work", async () => {
    serverFails = true;
    await press(false, true);
    assert.deepEqual(events, ["start", "server", "Sign-out did not finish. Retry before using another account."]);
  });
});
