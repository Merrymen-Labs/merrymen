/**
 * THE APPROVAL PAGE, PRESSED. The rules of what it says are tested in api/mcp/approvals; this is about the two answers:
 * yes is sent once and with the hash of what was shown, it is not offered when the server would refuse it, and an
 * answer pressed after the session ended is finished only if nothing changed meanwhile.
 */
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { afterEach, before, beforeEach, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import React from "react";
import { json, testDom } from "@/terminal/test-dom";
import { deafnessForTest } from "@/world/kit/calm";

type Sent = { decision: string; hash: string };
let ApproveClient: typeof import("./ApproveClient").ApproveClient;
let ui: ReturnType<typeof testDom>;
let view: Record<string, unknown>;
let sent: Sent[];
let signedIn: boolean;
const realFetch = globalThis.fetch, now = () => Math.floor(Date.now() / 1000);
const trade = (more: Record<string, unknown> = {}) => ({
  id: "prp_1", kind: "trade", status: "awaiting_approval", binding_hash: "hash-shown", requested_by: "Claude", created_at: now() - 60, expires_at: now() + 900, decided_at: null,
  result: null, fresh_quote: null, settings_check: null, current_book: "live", summary: { action: "Buy FERN for 5 USDG" },
  binding: { book: "live", side: "buy", symbol: "FERN", token: "0x1", chain_id: 4663, slippage_bps: 300, limits: {} }, ...more,
});

before(() => {
  deafnessForTest(0);
  const file = fileURLToPath(new URL("./ApproveClient.tsx", import.meta.url));
  const loader = Module as unknown as { _load: (id: string, parent: { filename?: string }, isMain: boolean) => unknown };
  const load = loader._load;
  const intercepted = mock.method(loader, "_load", function (this: typeof loader, id: string, parent: { filename?: string }, isMain: boolean) {
    if (parent?.filename === file && id === "@/world/places/outside/SignIn") return {
      SignIn: ({ onDone }: { onDone: () => void }) => React.createElement("button", { onClick: () => { signedIn = true; onDone(); } }, "Finish test sign-in"),
    };
    return load.call(this, id, parent, isMain);
  });
  try { ApproveClient = createRequire(import.meta.url)(file).ApproveClient; }
  finally { intercepted.mock.restore(); }
});
beforeEach(() => {
  ui = testDom();
  view = trade(); sent = []; signedIn = true;
  globalThis.fetch = async (_url, init) => {
    if (init?.method !== "POST") return json(view);
    if (!signedIn) return json({ error: "login_required" }, 401);
    const body = JSON.parse(String(init.body)) as Sent;
    sent.push(body);
    view = { ...view, status: body.decision === "approve" ? "refused" : "rejected", result: { why: "limits" } };
    return json(view);
  };
});
afterEach(async () => { await ui.close(); globalThis.fetch = realFetch; });

const has = (label: string) => Array.from(ui.container.querySelectorAll("button")).some((b) => b.textContent?.trim() === label);

it("says real money first, and sends the yes once, with the hash of what was shown", async () => {
  await ui.render(React.createElement(ApproveClient, { id: "prp_1" }));
  assert.match(ui.container.querySelector('[role="alert"]')?.textContent ?? "", /^Real money\. Your agent trades live right now/);
  assert.equal(sent.length, 0, "reading decides nothing");
  await ui.click("Approve");
  assert.deepEqual(sent, [{ decision: "approve", hash: "hash-shown" }]);
  assert.ok(!has("Approve") && !has("Decline"), "a decided request offers no answer");
  assert.match(ui.container.querySelector("h1")?.textContent ?? "", /Refused by your agent's limits or permission/);
});

it("does not offer a yes the server would refuse, and still lets the owner decline", async () => {
  view = trade({ current_book: "paper" });
  await ui.render(React.createElement(ApproveClient, { id: "prp_1" }));
  assert.ok(!has("Approve"));
  await ui.click("Decline");
  assert.deepEqual(sent, [{ decision: "reject", hash: "hash-shown" }]);
});

it("offers nothing on a request that has run out", async () => {
  view = trade({ expires_at: now() - 5 });
  await ui.render(React.createElement(ApproveClient, { id: "prp_1" }));
  assert.ok(!has("Approve") && !has("Decline"));
  assert.match(ui.container.textContent ?? "", /This request expired\. Ask your assistant for a fresh one\./);
});

for (const changed of [false, true]) it(`an answer pressed after the session ended is ${changed ? "left alone when the request changed" : "sent as it was pressed"}`, async () => {
  await ui.render(React.createElement(ApproveClient, { id: "prp_1" }));
  signedIn = false;
  await ui.click("Approve");
  assert.equal(sent.length, 0);
  assert.ok(!has("Approve"), "no answer is offered while signed out");
  assert.match(ui.container.textContent ?? "", /Your session ended; sign in to finish approving\.Nothing was approved yet\./);
  if (changed) view = trade({ binding_hash: "another" });
  await ui.click("Finish test sign-in");
  assert.deepEqual(sent, changed ? [] : [{ decision: "approve", hash: "hash-shown" }]);
  if (changed) assert.match(ui.container.textContent ?? "", /Your approval was not sent: this request is no longer waiting as it was when you pressed it\./);
});
