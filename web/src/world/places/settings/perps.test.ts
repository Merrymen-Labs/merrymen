/**
 * THE RULES OF THE PERPS HUT, on the drawn page. They belong to a wallet of their own: they are read and kept by
 * themselves, and new trades can be switched off wherever and whatever else could not be read, also on a server that has
 * stopped offering Perps. What each save sends is in logic/usePerpsSettings.test.ts, the same switch in the hut in
 * money/huts/perps/states.test.ts.
 */
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { json, openHouse, OWNER_A, type Answer, type House, type Standing, type Tentative } from "./stand-in";

let house: House, p: Tentative, on: boolean, unread: boolean;
before(async () => { house = await openHouse(); });
after(() => house.close());
beforeEach(() => { on = true; unread = false; });
afterEach(() => p.done());

const OWN = "/api/settings?wallet=perps", AT = "/settings?wallet=perps", SHUT = "Open nothing new", DOOR = "I may open new Perps trades", OFF = "New Perps entries switched off. Held positions keep their protective rules.";
/** The wallet's own settings, and who holds it. */
const perps: Answer = (url, init) => {
  if (url === "/api/grants?wallet=perps") return json({ exists: false, tenant: OWNER_A });
  if (url !== OWN) return null;
  if (init?.method === "PUT") { const b = JSON.parse(String(init.body)) as { perpsEnabled?: boolean }; if (b.perpsEnabled !== undefined) on = b.perpsEnabled; return json({ ok: true }); }
  return unread ? json({ error: "No." }, 503) : json({ owner: OWNER_A, version: "v1", values: { perpsEnabled: on, perpsMarkets: ["BTC-PERP"], perpsDriver: "perp-trend" } });
};
const open = async (standing: Standing = {}, at = AT, more?: Answer) => { p = await house.open(at, standing, async (url, init) => (await more?.(url, init)) ?? perps(url, init)); };
const kept = () => p.sent.filter((s) => s.method === "PUT" && s.url === OWN).map((s) => s.body);
const door = () => p.find(DOOR), isOn = () => door()?.getAttribute("aria-checked") ?? door()?.getAttribute("aria-pressed");

describe("new trades can always be switched off", () => {
  it("where Perps is no longer offered its address leads there still: off is pressed, on is not", async () => {
    await open({ perps: false }); assert.match(p.text(), /Perps isn't open on this server just now\. Shutting the door still works\./); assert.equal(isOn(), "true");
    await p.press(DOOR); assert.deepEqual(kept(), [{ owner: OWNER_A, perpsEnabled: false }]); assert.ok(p.text().includes(OFF)); assert.equal(isOn(), "false");
    const e = door()!; assert.ok(e.hasAttribute("disabled") || e.getAttribute("aria-disabled") === "true", "it can't be opened again here"); assert.equal(kept().length, 1);
  });
  it("there, unread rules are said to be unread beside the switch, and never stand in its place", async () => {
    unread = true; await open({ perps: false }); assert.match(p.text(), /answered with an error \(503\)/); assert.match(p.text(), /You can still make sure that I open nothing new\./);
    await p.press(SHUT); assert.deepEqual(kept(), [{ owner: OWNER_A, perpsEnabled: false }]); assert.ok(p.text().includes(OFF), "that it is off stays to be read"); assert.match(p.text(), /answered with an error \(503\)/);
  });
  it("the ordinary settings can't be read: these are read all the same", async () => {
    await open({ perps: true }, AT, (url, init) => (url === "/api/settings" && init?.method !== "PUT" ? json({ error: "No." }, 503) : null)); assert.equal(isOn(), "true"); await p.press(DOOR); assert.deepEqual(kept(), [{ owner: OWNER_A, perpsEnabled: false }]); assert.ok(p.text().includes(OFF));
  });
});

describe("where it stands", () => {
  it("on the rope where Perps is offered; elsewhere only for whoever came for it", async () => {
    const tool = () => p.container.querySelector('a[href="/settings#perps"]');
    await open({ perps: true }, "/settings#experts"); assert.ok(tool()); await p.done(); await open({ perps: false }, "/settings#experts"); assert.equal(tool(), null); assert.deepEqual(p.sent.filter((s) => /perps/.test(s.url)), [], "and nobody else is asked about it"); await p.done(); await open({ perps: false }); assert.ok(tool());
  });
  it("nobody is signed in: nothing of it is read, and there is nothing to press", async () => { await open({ perps: true, owner: null }); assert.deepEqual(p.sent.filter((s) => s.url === OWN), []); assert.equal(door(), null); assert.equal(p.find(SHUT), null); });
});

it("a rule is kept without a word about new trades, and on names what was read", async () => {
  on = false; await open({ perps: true }); await p.press("Let ETH-PERP in"); await p.press(/^Keep/); assert.equal(kept().length, 1); assert.equal("perpsEnabled" in (kept()[0] as object), false);
  await p.press(DOOR); assert.deepEqual(kept()[1], { owner: OWNER_A, perpsEnabled: true, expectedVersion: "v1", perpsDriver: "perp-trend" });
});
