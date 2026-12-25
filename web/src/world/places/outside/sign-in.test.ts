/**
 * SIGNING IN ON A PAGE OUTSIDE THE APP: whoever was opened signed out hears of it before this page goes on, on both ways
 * in, and what hangs or fails says so and offers a way out.
 */
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { afterEach, before, beforeEach, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import React from "react";
import { testDom } from "@/terminal/test-dom";

let SignIn: typeof import("./SignIn").SignIn;
let ui: ReturnType<typeof testDom>;
let known: boolean, order: string[], state: Record<string, unknown>;
const none = () => undefined;

before(() => {
  const file = fileURLToPath(new URL("./SignIn.tsx", import.meta.url));
  const loader = Module as unknown as { _load: (id: string, parent: { filename?: string }, isMain: boolean) => unknown };
  const load = loader._load;
  const intercepted = mock.method(loader, "_load", function (this: typeof loader, id: string, parent: { filename?: string }, isMain: boolean) {
    if (parent?.filename === file) {
      if (id === "@/lib/privy-client") return { privyEnabled: () => known };
      if (id === "@/lib/resign-anchor") return { announceSignedIn: () => { order.push("announced"); } };
      if (id === "../../logic/useWalletSignIn") return { useWalletSignIn: ({ onDone }: { onDone: () => void }) => ({ busy: false, error: "", signIn: onDone }) };
      if (id === "../../logic/usePrivySignIn") return { startReason: (e: Error) => e.message, usePrivySignIn: ({ onDone }: { onDone: () => void }) => ({ start: "ready", choosing: true, phase: "idle", signInWithEmail: onDone, signInWithX: onDone, tryAgain: () => { order.push("again"); }, resetSignIn: () => { order.push("reset"); }, ...state }) };
    }
    return load.call(this, id, parent, isMain);
  });
  try { SignIn = createRequire(import.meta.url)(file).SignIn; }
  finally { intercepted.mock.restore(); }
});
beforeEach(() => { ui = testDom(); order = []; state = {}; known = true; });
afterEach(async () => { await ui.close(); });

for (const [press, way] of [["Continue with email", true], ["Continue with X", true], ["Sign in with wallet", false]] as const) it(`${press}: the other pages hear of it, then this one goes on`, async () => {
  known = way;
  await ui.render(React.createElement(SignIn, { onDone: () => { order.push("done"); } }));
  await ui.click(press);
  assert.deepEqual(order, ["announced", "done"]);
});

it("a sign-in service that does not start says why, and offers to try again or to reset", async () => {
  state = { start: "stuck", startError: new Error("the frame was blocked"), restarting: false };
  await ui.render(React.createElement(SignIn, { onDone: none }));
  assert.equal(ui.container.querySelector('[role="alert"]')?.textContent, "Sign-in couldn’t start: the frame was blocked");
  assert.match(ui.container.textContent ?? "", /Your agents and their saved keys stay\./);
  await ui.click("Try again"); await ui.click("Reset sign-in");
  assert.deepEqual(order, ["again", "reset"]);
});

it("a failed sign-in keeps its reason on the page, and a waiting one takes no second press", async () => {
  state = { choosing: false, phase: "error", label: "Try again", waiting: false, error: "The signature was refused.", canStartOver: true, continueSignIn: () => { order.push("again"); }, startOver: async () => { order.push("over"); } };
  await ui.render(React.createElement(SignIn, { onDone: none }));
  assert.equal(ui.container.querySelector('[role="alert"]')?.textContent, "The signature was refused.");
  await ui.click("Try again"); await ui.click("Start over");
  assert.deepEqual(order, ["again", "over"]);
  state = { ...state, phase: "proving", label: "Verifying account ownership…", waiting: true, error: "" };
  await ui.render(React.createElement(SignIn, { onDone: none }));
  await ui.click("Verifying account ownership…");
  assert.deepEqual(order, ["again", "over"]);
  assert.match(ui.container.querySelector('[role="status"]')?.textContent ?? "", /does not allow trading/);
});
