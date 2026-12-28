/**
 * HOW BOLD IT IS: one press sets the six numbers of a level and nothing beside them. The level that is shown is read off
 * the six, never off the press: after a save that left one of them out, or for a login whose numbers are others, no level
 * is claimed. Where the way of trading has sizes and exits of its own, "I'm careful" would say something about trades that
 * it does not hold for: the line waits among those for other ways then.
 */
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { RISK_PROFILES } from "@merrymen/core";
import { OWNER_CHANGED_SETTING } from "@/lib/order-owner";
import { json, openHouse, OWNER_A, OWNER_B, settle, type Answer, type House, type Standing, type Tentative } from "./stand-in";

let house: House, p: Tentative;
const CAREFUL = { ...RISK_PROFILES.careful.settings } as Record<string, number>, BOLD = { ...RISK_PROFILES.bold.settings } as Record<string, number>, text = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === "owner" ? v : Number(v)]));
before(async () => { house = await openHouse(); });
after(() => house.close());
beforeEach(async () => { await house.store(OWNER_A, { strategy: "steady-basket", ...CAREFUL }); await house.store(OWNER_B, { strategy: "even-keel" }); });
afterEach(() => p.done());

const open = async (answer?: Answer, standing: Standing = {}, at = "/settings#level") => { p = await house.open(at, standing, answer); };
/** The level that is pegged, if one is. */
const pegged = () => ["Careful", "Balanced", "Bold"].filter((l) => p.find(l)?.getAttribute("aria-checked") === "true");
const leavingOut = (...left: string[]): Answer => async (url, init) => { if (url !== "/api/settings" || init?.method !== "PUT") return null; const body = JSON.parse(String(init.body)) as Record<string, unknown>; await house.settings(url, { ...init, body: JSON.stringify(Object.fromEntries(Object.entries(body).filter(([k]) => !left.includes(k)))) }); return json({ ok: true, ignored: left }); };

describe("where it stands", () => {
  const SIGNED: Standing = { status: { grant: { caps: { perTradeUsdg: 1000, dailyUsdg: 5000 } } } }, line = () => p.container.querySelector("#s-level-l"), waits = () => line()?.closest(".s-later") !== null;
  it("under How much, in its own words, and its golden word lays out the three", async () => { await open(undefined, SIGNED, "/settings#much"); assert.match(p.text(), /at most \$5,000 in a day\. I'm careful\./); assert.equal(line(), null, "said above, and once"); await p.press("careful"); assert.deepEqual(pegged(), ["Careful"]); assert.match(p.text(), /One pull sets six things at once/); assert.match(p.text(), /does not change the two limits you signed/); });
  it("somebody who looks for it finds it", async () => { for (const asked of ["risk", "how much risk", "risk level", "how bold"]) { await open(undefined, {}, "/settings"); await p.write("Find a setting, or tell me what to change", asked); await settle(260); const hit = p.container.querySelector<HTMLAnchorElement>('a[href="/settings#level"]'); assert.ok(hit, `${asked}: ${p.text()}`); await p.done(); } await open(); assert.deepEqual(pegged(), ["Careful"]); });
  it("somebody who writes the level itself gets the six numbers to say yes to", async () => { await open(undefined, {}, "/settings"); await p.write("Find a setting, or tell me what to change", "be bold"); await settle(400); const rows = p.container.querySelectorAll(".s-paper .s-fly"); assert.equal(rows.length, Object.entries(BOLD).filter(([k, v]) => CAREFUL[k] !== v).length, p.text()); assert.equal(p.asked().filter((q) => q.method === "PUT").length, 0); await p.press("Approve"); for (const [k, v] of Object.entries(BOLD)) assert.equal(Number((await house.stored())[k]), v, k); });
  it("numbers that nobody's level has are never called one", async () => { await house.store(OWNER_A, { ...BOLD, strategy: "steady-basket", slippageBps: BOLD.slippageBps! + 1 }); await open(undefined, SIGNED, "/settings#much"); assert.match(p.text(), /How bold I am is set number by number\./); assert.doesNotMatch(p.text(), /I'm (careful|balanced|bold)/); });
  for (const strategy of ["trencher", "weekend-gap"]) it(`${strategy} has its own sizes and exits: the level waits among the lines for other ways, and says what it still changes`, async () => { await house.store(OWNER_A, { ...CAREFUL, strategy }); await open(undefined, {}, "/settings#much"); assert.equal(line(), null, "folded away"); await p.done(); await open(); assert.equal(waits(), true); assert.match(p.text(), /While I trade this way it only changes how far a price may slip or move\./); assert.doesNotMatch(p.text(), /One pull sets six things/); });
});

describe("how bold it is", () => {
  it("a press changes nothing by itself; kept, it is exactly the six numbers of that level, for this owner", async () => {
    await open(); assert.deepEqual(pegged(), ["Careful"]); await p.press("Bold"); assert.equal(p.asked().length, 0); assert.deepEqual(pegged(), ["Bold"]); await p.press("Keep"); const changed = Object.fromEntries(Object.entries(BOLD).filter(([k, v]) => CAREFUL[k] !== v)); assert.equal(p.puts().length, 1); assert.deepEqual(text(p.puts()[0]!), { ...changed, owner: OWNER_A });
    const s = await house.stored(); for (const [k, v] of Object.entries(BOLD)) assert.equal(Number(s[k]), v, k); assert.equal(s.strategy, "steady-basket"); assert.equal((await house.stored(OWNER_B)).slippageBps, undefined);
  });
  it("a number that the server left out is named, and then no level is claimed: the six say which one it is", async () => { await open(leavingOut("slippageBps")); await p.press("Bold"); await p.press("Keep"); assert.match(p.text(), /But not this one: How far a price may slip\./); assert.deepEqual(pegged(), []); assert.equal(Number((await house.stored()).slippageBps), CAREFUL.slippageBps); });
  it("all six left out: every one of them has its name, and the level is what it was", async () => { await open(leavingOut(...Object.keys(BOLD))); await p.press("Bold"); await p.press("Keep"); const at = p.text(); assert.match(at, /The server left out: /); for (const name of ["Sell when it fell", "Sell when it rose", "One buy", "How far a price may slip"]) assert.ok(at.includes(name), `${name} in: ${at}`); assert.deepEqual(p.nods, []); assert.deepEqual((await house.stored()).slippageBps, CAREFUL.slippageBps); });
  it("another login at this browser: neither of the two is changed, and it says so", async () => { await open(); const was = [await house.stored(), await house.stored(OWNER_B)]; await p.press("Bold"); p.another(OWNER_B); await p.press("Keep"); assert.ok(p.text().includes(OWNER_CHANGED_SETTING)); assert.deepEqual(p.nods, []); assert.deepEqual([await house.stored(), await house.stored(OWNER_B)], was); });
  it("numbers that are nobody's level are shown as none", async () => { await house.store(OWNER_A, { strategy: "steady-basket", ...BOLD, slippageBps: BOLD.slippageBps! + 1 }); await open(); assert.deepEqual(pegged(), []); });
  it("on a machine of one's own the six are kept, and nobody is named", async () => { await open(undefined, { hosted: false }); await p.press("Bold"); await p.press("Keep"); assert.equal(p.puts().length, 1); assert.ok(!("owner" in p.puts()[0]!)); });
});
