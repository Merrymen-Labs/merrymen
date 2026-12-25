/**
 * TELL YOUR AGENT HOW TO WORK, THEN APPROVE WHAT THAT CHANGES. Asked for by an owner: "a user should be able to tell
 * their agent how they want it to work and it converts that into settings then just asks for a button's approval". The
 * same paper is where the agent's own "Review & approve" link from Telegram or the chat lands.
 *
 * A link is a suggestion, never an instruction: it is unsigned, so anyone could write one. Nothing changes until the
 * owner, signed in, has read from what to what and pressed Approve. What the first sentences say about real money and
 * practice is in tell.test.ts and gate.test.ts; the switches for Fomo in a link are in fomo.test.ts.
 */
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { encodeProposalLink } from "@merrymen/core";
import { OWNER_CHANGED_SETTING } from "@/lib/order-owner";
import { json, openHouse, OWNER_A, OWNER_B, settle, type Answer, type House, type Standing, type Tentative } from "./stand-in";

let house: House, p: Tentative;
const BEFORE = { strategy: "steady-basket", liveTradingEnabled: false, customTokens: [], buyPerTickUsdg: 25, strategistStopLossBps: 0 };
before(async () => { house = await openHouse(); });
after(() => house.close());
beforeEach(async () => { await house.store(OWNER_A, BEFORE); await house.store(OWNER_B, { strategy: "even-keel" }); });
afterEach(() => p.done());

const open = async (at = "/settings", answer?: Answer, standing: Standing = {}) => { p = await house.open(at, standing, answer); };
const FIELD = "Find a setting, or tell me what to change";
/** It reads a moment after the last letter. */
const say = async (words: string) => { await p.write(FIELD, words); await settle(260); };
const link = (changes: Parameters<typeof encodeProposalLink>[0]) => `/settings?propose=${encodeProposalLink(changes)}#proposal`;
const paper = () => p.container.querySelector<HTMLElement>(".s-paper"), of = (e: Element, c: string) => e.querySelector(c)?.textContent?.trim() ?? "";
const rows = () => [...(paper()?.querySelectorAll(".s-fly") ?? [])].map((e) => `${of(e, ".s-fly-n")}: ${of(e, ".s-was")} → ${of(e, ".s-will")}${of(e, ".s-fly-w") ? ` (${of(e, ".s-fly-w")})` : ""}`);
const spent = () => new URL(p.dom.window.location.href).searchParams.get("propose") === null;

describe("a sentence", () => {
  it("becomes from what to what, saves nothing by being read, and on Approve exactly those for this owner", async () => {
    await open(); await say("make each buy $20 and stop loss at 8%"); assert.deepEqual(rows(), ["One buy: $25 → $20", "Sell when it fell: off → 8% (Steady Basket doesn't use this. It waits until I trade another way.)"]); assert.match(p.text(), /This is what I would change/); assert.equal(p.asked().length, 0);
    await p.press("Approve"); assert.deepEqual(p.puts(), [{ buyPerTickUsdg: 20, strategistStopLossBps: 800, owner: OWNER_A }]); assert.equal(paper(), null, "the paper is gone once it is kept"); assert.equal(p.nods.length, 1); const s = await house.stored(); assert.deepEqual([s.buyPerTickUsdg, s.strategistStopLossBps, s.strategy], [20, 800, "steady-basket"]);
  });
  it("that means nothing here says so, and saves nothing", async () => { await open(); await say("what a lovely day"); assert.match(p.text(), /I didn't find that\./); assert.equal(paper(), null); assert.equal(p.asked().length, 0); });
  it("A REFUSED SAVE IS NEVER CALLED KEPT: the reason stands on the paper, and the paper stays", async () => {
    await open("/settings", (url, init) => (url === "/api/settings" && init?.method === "PUT" ? json({ errors: ["buyPerTickUsdg must be at most 100000"] }, 400) : null)); await say("each buy $20"); await p.press("Approve"); assert.equal(p.puts().length, 1); assert.match(paper()!.textContent ?? "", /buyPerTickUsdg must be at most 100000/); assert.deepEqual(p.nods, []); assert.deepEqual(rows(), ["One buy: $25 → $20"]);
  });
  it("whose part the server left out is not told as if all of it held", async () => {
    await open("/settings", async (url, init) => { if (url !== "/api/settings" || init?.method !== "PUT") return null; const { strategistStopLossBps: _left, ...rest } = JSON.parse(String(init.body)); await house.settings(url, { ...init, body: JSON.stringify(rest) }); return json({ ok: true, ignored: ["strategistStopLossBps"] }); });
    await say("make each buy $20 and stop loss at 8%"); await p.press("Approve"); assert.equal(p.puts().length, 1); assert.match(p.text(), /stop loss at/); assert.match(p.text(), /left out/); assert.doesNotMatch(p.nods.join(" "), /8%/); assert.equal((await house.stored()).buyPerTickUsdg, 20);
    await say("each buy $30"); assert.doesNotMatch(p.text(), /left out/, "asked for something else, that sentence is gone");
  });
  it("left out as a whole is a refusal: what was asked for stays, and can be approved again", async () => {
    let old = true; await open("/settings", (url, init) => (old && url === "/api/settings" && init?.method === "PUT" ? json({ ok: true, ignored: ["buyPerTickUsdg"] }) : null)); await say("each buy $20"); await p.press("Approve"); assert.match(p.text(), /Not saved: the server left out/); assert.deepEqual(p.nods, []); assert.deepEqual(rows(), ["One buy: $25 → $20"]); old = false; await settle(1200); await p.press("Approve"); assert.equal((await house.stored()).buyPerTickUsdg, 20); assert.equal(paper(), null);
  });
  it("approved while another login is at this browser: neither of the two is changed, and it says so", async () => {
    await open(); await say("each buy $20"); const was = [await house.stored(), await house.stored(OWNER_B)]; p.another(OWNER_B); await p.press("Approve"); assert.equal(p.puts().length, 1); assert.ok(p.text().includes(OWNER_CHANGED_SETTING)); assert.deepEqual([await house.stored(), await house.stored(OWNER_B)], was); assert.deepEqual(p.nods, []);
  });
  it("on a machine of one's own it names nobody", async () => { await open("/settings", undefined, { hosted: false }); await say("each buy $20"); await p.press("Approve"); assert.deepEqual(p.puts(), [{ buyPerTickUsdg: 20 }]); });
});

describe("the agent's link lands here", () => {
  it("with its warnings, and that anyone could have made it; arriving changes nothing, and once approved it is spent", async () => {
    await open(link([{ key: "liveTradingEnabled", after: true }, { key: "buyPerTickUsdg", after: 15 }])); assert.match(p.text(), /Somebody asks for this/); assert.match(p.text(), /anyone can make a link like this, and nothing changes until you tap Approve\./); assert.deepEqual(rows(), ["Real money: off → on (This lets the agent spend real money.)", "One buy: $25 → $15"]); assert.equal(p.asked().length, 0);
    await p.press("Approve"); assert.deepEqual(p.puts(), [{ liveTradingEnabled: true, buyPerTickUsdg: 15, owner: OWNER_A }]); assert.ok(spent(), "coming back to this address asks nothing again"); assert.equal(paper(), null);
  });
  it("A HAND-MADE LINK CANNOT SLIP IN A SECRET, A BAD VALUE OR AN UNKNOWN KEY", async () => {
    const forged = Buffer.from(JSON.stringify({ v: 1, changes: [["llmApiKey", "sk-steal"], ["slippageBps", 50_000], ["notASetting", 1], ["takeProfitBps", 2500]] })).toString("base64url");
    // "never", not "not set": a never-saved setting reads as its default, which is what the agent runs on.
    await open(`/settings?propose=${forged}#proposal`); assert.deepEqual(rows(), ["Sell when it rose: never → 25%"]); assert.doesNotMatch(p.container.innerHTML, /sk-steal/); await p.press("Approve"); assert.deepEqual(p.puts(), [{ takeProfitBps: 2500, owner: OWNER_A }]);
  });
  it("left as it is, nothing changes, and the link is spent", async () => { await open(link([{ key: "buyPerTickUsdg", after: 15 }])); await p.press("Leave it as it is"); assert.equal(paper(), null); assert.equal(p.asked().length, 0); assert.ok(spent()); });
  it("somebody who is not signed in sees none of it, and can approve nothing", async () => { await open(link([{ key: "liveTradingEnabled", after: true }]), undefined, { owner: null, none: true }); assert.equal(paper(), null); assert.equal(p.find("Approve"), null); assert.equal(p.asked().length, 0); });
});
