/**
 * ON A MACHINE OF ONE'S OWN NO ASSISTANT CAN CONNECT (mcp/config.ts), so nothing there offers it: the way would end at a
 * page that says so. A file of its own, because the account page asks once per visit which kind of install this is.
 */
import assert from "node:assert/strict";
import { it } from "node:test";
import { json, open } from "@/world/stand-in";
import { openHouse } from "@/world/places/settings/stand-in";
import { SETTINGS } from "@/world/places/settings/words";
import { sayOf } from "@/world/words";

const settings = sayOf(SETTINGS), ways = (el: ParentNode) => [...el.querySelectorAll<HTMLAnchorElement>('a[href^="/connect"]')].map((a) => a.getAttribute("href"));

it("the account page has everything else and not this", async () => {
  const p = await open("/you", { session: { hosted: false, address: null } });
  try { assert.match(p.hill(), /runs on your own machine/); assert.ok(p.find(/^Keys/) && p.find(/^Dress/), p.hill()); assert.deepEqual(ways(p.container), []); } finally { await p.done(); }
});

for (const at of ["/settings#apps", "/settings#connect", "/settings#downloads"]) it(`Settings says it once and offers no way, at ${at.slice(9)}`, async () => {
  const house = await openHouse();
  try { const p = await house.open(at, { hosted: false }, (url) => (url === "/api/mcp/connections" ? json({ error: "off" }, 404) : null)); try { assert.ok(p.text().includes(settings("apps_off")), p.text()); assert.deepEqual(ways(p.container), []); } finally { await p.done(); } } finally { await house.close(); }
});
