/**
 * CONNECTED APPS, PRESSED. What to finish after signing in again is tested in api/mcp/approvals; this is about the
 * presses: an app is asked about once before it loses its access, and a token is made only with what was ticked.
 */
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { afterEach, before, beforeEach, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import React from "react";
import { json, testDom } from "@/terminal/test-dom";
import { deafnessForTest } from "@/world/kit/calm";

let AppsClient: typeof import("./AppsClient").AppsClient;
let ui: ReturnType<typeof testDom>;
let sent: Array<Record<string, unknown>>, connected: boolean, signedIn: boolean;
const realFetch = globalThis.fetch;
const scope = (id: string, level = "read") => ({ id, title: `May ${id}`, detail: "", level, needsAgent: false });

before(() => {
  deafnessForTest(0);
  const file = fileURLToPath(new URL("./AppsClient.tsx", import.meta.url));
  const loader = Module as unknown as { _load: (id: string, parent: { filename?: string }, isMain: boolean) => unknown };
  const load = loader._load;
  const intercepted = mock.method(loader, "_load", function (this: typeof loader, id: string, parent: { filename?: string }, isMain: boolean) {
    if (parent?.filename === file && id === "@/world/places/outside/SignIn") return {
      SignIn: ({ onDone }: { onDone: () => void }) => React.createElement("button", { onClick: () => { signedIn = true; onDone(); } }, "Finish test sign-in"),
    };
    return load.call(this, id, parent, isMain);
  });
  try { AppsClient = createRequire(import.meta.url)(file).AppsClient; }
  finally { intercepted.mock.restore(); }
});
beforeEach(() => {
  ui = testDom();
  sent = []; connected = true; signedIn = true;
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), "/api/mcp/connections");
    if (!signedIn) return json({ error: "login_required" }, 401);
    if (init?.method === "POST") {
      const body = JSON.parse(String(init.body)); sent.push(body);
      if (body.action === "revoke") connected = false;
      return json(body.action === "create_token" ? { token: "shown-once", expires_at: 1_900_000_000 } : { ok: true });
    }
    return json({
      endpoint: "https://app.example/mcp", agents: [{ slug: "one", account: null }], available_scopes: [scope("market:read"), scope("trade:propose", "sensitive")],
      connections: connected ? [{ id: "c1", kind: "oauth", clientName: "Claude", clientHost: "claude.ai", clientId: "x", scopes: [scope("market:read"), scope("offline_access")], agentSlugs: ["one"], createdAt: 1_700_000_000, lastUsedAt: null, recent: [] }] : [],
    });
  };
});
afterEach(async () => { await ui.close(); globalThis.fetch = realFetch; });

const text = () => ui.container.textContent ?? "";

it("asks once before an app loses its access, and Keep sends nothing", async () => {
  await ui.render(React.createElement(AppsClient));
  assert.match(text(), /via claude\.ai · connected .+ · last used never/);
  assert.doesNotMatch(text(), /offline_access/);
  await ui.click("Disconnect");
  assert.match(text(), /Disconnect Claude\?It will stop working immediately, and anything it prepared that you have not approved yet is cancelled\./);
  assert.deepEqual(sent, []);
  await ui.click("Keep");
  assert.deepEqual(sent, []);
  await ui.click("Disconnect");
  await ui.click("Disconnect");
  assert.deepEqual(sent, [{ action: "revoke", id: "c1" }]);
  assert.match(text(), /Nothing is connected\./);
});

it("makes a token only with what is ticked, and shows it", async () => {
  await ui.render(React.createElement(AppsClient));
  await ui.click("Create a personal access token");
  const boxes = Array.from(ui.container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
  assert.deepEqual(boxes.map((b) => b.checked), [true, false], "nothing that suggests is ticked for the owner");
  await ui.click("Create token");
  assert.equal(sent.length, 1);
  assert.deepEqual({ ...sent[0], scopes: (sent[0]!.scopes as string[]).includes("trade:propose") }, { action: "create_token", label: "Codex on my laptop", days: 30, scopes: false, agents: ["one"] });
  assert.match(text(), /Copy this token now; it won’t be shown again\..*shown-once/);
});

it("offers no controls while signed out, and finishes the pressed answer after signing in", async () => {
  await ui.render(React.createElement(AppsClient));
  await ui.click("Disconnect");
  signedIn = false;
  await ui.click("Disconnect");
  assert.match(text(), /Your session ended; sign in to finish disconnecting Claude\.Nothing was disconnected yet\./);
  assert.ok(!Array.from(ui.container.querySelectorAll("button")).some((b) => /^(Disconnect|Keep|Create)/.test(b.textContent ?? "")));
  await ui.click("Finish test sign-in");
  assert.deepEqual(sent, [{ action: "revoke", id: "c1" }]);
});
