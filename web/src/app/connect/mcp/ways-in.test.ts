/**
 * HOW SOMEBODY COMES TO THE CONNECT HUB: from their account, next to everything else that is theirs, and from Settings,
 * at the line about apps. Both are drawn and read as an owner reads them. On an install of one's own: own-install.test.ts.
 */
import assert from "node:assert/strict";
import { it } from "node:test";
import { json, open } from "@/world/stand-in";
import { openHouse } from "@/world/places/settings/stand-in";
import { MONEY } from "@/world/places/money/words";
import { SETTINGS } from "@/world/places/settings/words";
import { sayOf } from "@/world/words";
import { CONNECT_ASSISTANT_HREF } from "@/terminal/assistant-connect";

const HUB = "/connect/mcp", money = sayOf(MONEY), settings = sayOf(SETTINGS);
const leads = (el: ParentNode) => [...el.querySelectorAll<HTMLAnchorElement>(`a[href="${HUB}"]`)].map((a) => a.textContent!.replace(/\s+/g, " ").trim());

for (const wide of [false, true]) it(`the account has a line for it, ${wide ? "wide" : "on a phone"}, and it opens the hub as a page of its own`, async () => {
  assert.equal(CONNECT_ASSISTANT_HREF, HUB); const p = await open("/you", {}, { wide });
  try { const line = money("acClaude", { name: "Robin" }) + money("acClaudeWhy"); assert.deepEqual(leads(p.container), [line]); await p.tap(line); assert.deepEqual(p.left, [HUB]); } finally { await p.done(); }
});

it("Settings has it at the line about apps, and once more where no app is connected yet", async () => {
  const house = await openHouse();
  try { const p = await house.open("/settings#connect", {}, (url) => (url === "/api/mcp/connections" ? json({ connections: [] }) : null)); try { assert.deepEqual(leads(p.container), [settings("connect_go"), settings("connect_v")]); } finally { await p.done(); } } finally { await house.close(); }
});
