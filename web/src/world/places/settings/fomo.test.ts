/**
 * FOMO IS OFFERED ONLY WHERE IT RUNS. Whether this deployment does Fomo research at all is the server's answer
 * (`/api/auth/session`, fomo-switch.ts): on the hosted service only where it was opted in, on a machine of one's own
 * unless it was switched off. A switch drawn where nothing reads it would take a yes and do nothing with it.
 */
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { act } from "react";
import { encodeProposalLink } from "@merrymen/core";
import { deferred } from "@/terminal/test-dom";
import { json, openHouse, OWNER_A, settle, type House, type Standing, type Tentative } from "./stand-in";

let house: House, p: Tentative;
before(async () => { house = await openHouse(); });
after(() => house.close());
beforeEach(() => house.store(OWNER_A, { strategy: "even-keel" }));
afterEach(() => p.done());
const open = async (standing: Standing = {}, answer?: Parameters<House["open"]>[2]) => (p = await house.open("/settings#coins", standing, answer));
const ANSWERS = "answer questions", WATCHES = "don't watch", ACTS = "leads to no trade";

describe("what the tent offers of Fomo", () => {
  it("nothing until the server has said that it runs here, and then all three", async () => {
    const says = deferred<Response>(); await open({}, (url) => (url === "/api/auth/session" ? says.promise : null));
    assert.ok(p.text().includes("The hunt"), "the rest of the page is there"); for (const w of [ANSWERS, WATCHES, ACTS]) assert.equal(p.find(w), null, w); assert.doesNotMatch(p.text(), /Fomo/);
    await act(async () => { says.resolve(json({ hosted: true, address: OWNER_A, fomo: true })); }); await settle();
    for (const w of [ANSWERS, WATCHES, ACTS]) assert.ok(p.find(w), w);
  });
  it("nothing where the server says no, or where nobody could ask it", async () => {
    await open({ fomo: false }); assert.doesNotMatch(p.text(), /Fomo/); await p.done();
    await open({}, (url) => { if (url === "/api/auth/session") throw new TypeError("Failed to fetch"); return null; }); assert.doesNotMatch(p.text(), /Fomo/);
  });
});

describe("on a machine of one's own", () => {
  // The cohort and what follows from it are made by the hosted service's pass over the whole fleet. A self-hosted
  // install never runs that: there both switches would store a value and change nothing, while the page said
  // "researches what the watched traders do".
  it("Fomo answers questions, and the page says that the rest runs only on the hosted service", async () => {
    await open({ hosted: false }); assert.ok(p.find(ANSWERS), "reading is not held back"); assert.equal(p.find(WATCHES), null); assert.equal(p.find(ACTS), null);
    assert.ok(p.text().includes("run only on the hosted service"), p.text()); await p.press(ANSWERS); assert.ok(p.find("Answer Fomo questions"));
  });
  it("on the hosted service it does not say so", async () => { await open(); assert.ok(!p.text().includes("run only on the hosted service")); });
});

describe("what each of the three says about itself", () => {
  it("whose data it is, and that a look never buys", async () => { await open(); await p.press(ANSWERS); assert.match(p.text(), /independent service that is not affiliated with fomo\.family\. Lookups only read; nothing here buys or posts on its own\./); });
  it("acting on it is no copy trading, and every limit still holds", async () => { await open(); await p.press(ACTS); assert.match(p.text(), /Not copy trading\. A trader buying is a reason to research, not an instruction: my Brain decides, sizes stay inside your budget and your most for one coin nobody can price, and every limit, every permission and the switch for real money still apply\./); });
  it("each is kept alone: three permissions, never one", async () => {
    await open(); await p.press(WATCHES); await p.press("Watch Fomo's traders"); await p.press(/^Keep/); assert.deepEqual(p.puts(), [{ fomoMonitoringEnabled: true, owner: OWNER_A }]);
    const now = await house.stored(); assert.equal(now.fomoMonitoringEnabled, true); assert.notEqual(now.fomoFollowEnabled, true, "watching is no leave to act");
  });
});

describe("an agent's link that asks for a Fomo switch", () => {
  const link = `/settings?propose=${encodeProposalLink([{ key: "fomoMonitoringEnabled", after: true }, { key: "buyPerTickUsdg", after: 15 }])}`, asks = () => [...p.container.querySelectorAll(".s-fly-n")].map((e) => e.textContent);
  it("is read only once it is known whether Fomo runs here: before that the switch would stand there for a yes that does nothing", async () => {
    const says = deferred<Response>(); p = await house.open(link, {}, (url) => (url === "/api/auth/session" ? says.promise : null)); await settle(240); assert.deepEqual(asks(), []); assert.equal(p.find("Approve"), null);
    await act(async () => { says.resolve(json({ hosted: true, address: OWNER_A, fomo: true })); }); await settle(); assert.deepEqual(asks(), ["Watching Fomo's traders", "One buy"]);
  });
  it("leaves it out where Fomo does not run, and the rest can be approved", async () => {
    p = await house.open(link, { fomo: false }); assert.deepEqual(asks(), ["One buy"]); await p.press("Approve"); assert.deepEqual(p.puts(), [{ buyPerTickUsdg: 15, owner: OWNER_A }]);
  });
});
