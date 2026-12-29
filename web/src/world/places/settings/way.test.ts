/**
 * A WAY OF TRADING THAT WOULD NOT RUN IS MARKED WHERE IT IS CHOSEN, AND SAYS SO WHEN IT IS.
 *
 * Two ways open nothing new while fewer than 100,000 $MERRYMEN are held between the owner's wallet and the agent's account.
 * What stands here is about the agent that exists, so both are counted together; the count is asked of the chain, one that
 * nobody could read is our reading and never a nought, and what such an agent still does is said in the same words as
 * everywhere else. What the coin is for is said only as far as it is true here: thinking is limited by it where the
 * service limits thinking, and nowhere else.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, afterEach, before, describe, it } from "node:test";
import type { TierView } from "@/app/api/tier/route";
import { UNREADABLE_TIER } from "@/terminal/tier";
import { json, openHouse, OWNER_A, type House, type Tentative } from "./stand-in";

let house: House, p: Tentative;
before(async () => { house = await openHouse(); });
after(() => house.close());
afterEach(() => p.done());
const LOCKED = [.../export const CIRCLE_STRATEGIES = \[([^\]]*)\]/.exec(readFileSync(new URL("../../../../../worker/src/strategies/registry.ts", import.meta.url), "utf8"))![1]!.matchAll(/"([^"]+)"/g)].map((m) => m[1]!);
const LOW: TierView = { ...UNREADABLE_TIER, why: "ok", holderTokens: 60_000, agentTokens: 39_999, tokens: 99_999, bonusStrategies: false };
/** What is read out with a slip: its own words, and what they are described by. */
const slipSays = (slip: Element) => `${slip.textContent} ${(slip.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean).map((id) => p.container.ownerDocument.getElementById(id)?.textContent).join(" ")}`;
const at = async (where: string, tier: Partial<TierView>, strategy = LOCKED[0]!) => { await house.store(OWNER_A, { strategy }); p = await house.open(where, {}, (url) => (url.startsWith("/api/tier") ? json({ ...LOW, ...tier }) : null)); return p.text(); };

describe("how it trades", () => {
  it("marks what the worker holds back, and nothing else", async () => { await at("/settings#way", {}, "steady-basket"); const { WAY_IDS } = await import("./reads"), slips = [...p.container.querySelectorAll('#s-way [role="radio"]')]; assert.equal(slips.length, WAY_IDS.length); assert.equal(slips.filter((s) => /needs \$MERRYMEN/.test(slipSays(s))).length, LOCKED.length); assert.doesNotMatch(p.text(), /won't run yet/); });
  for (const way of LOCKED) it(`${way}: how many it needs, how many both hold, and what it still does`, async () => { const said = await at("/settings#way", {}, way); assert.match(said, /That one won't run yet\. It needs 100,000 \$MERRYMEN\. Your wallet and my account hold 99,999\. Until you hold enough I open nothing new and leave my list as it is; positions in a class vault are still closed by their own exit rules\./); assert.doesNotMatch(said, /idle|60,000|39,999/); const chosen = p.container.querySelector('#s-way [role="radio"][aria-checked="true"]'); assert.match(slipSays(chosen!), /needs \$MERRYMEN/); });
  it("enough between the two: not a word", async () => assert.doesNotMatch(await at("/settings#way", { agentTokens: 40_000, tokens: 100_000, bonusStrategies: true }), /won't run yet/));
  it("a count that could not be read is our reading, without a number", async () => { const said = await at("/settings#way", UNREADABLE_TIER); assert.match(said, /We couldn't count your \$MERRYMEN just now\. That is our read failing\./); assert.doesNotMatch(said, /hold 0|account hold/); await p.done(); assert.match(await at("/settings#way", { tokens: null, holderTokens: null }), /account hold –\./); });
  it("nobody was signed in when it was counted: no proof of anything", async () => assert.doesNotMatch(await at("/settings#way", { ...UNREADABLE_TIER, why: "sign-in" }), /won't run yet/));
});

describe("what the coin decides", () => {
  it("my thinking only where the service limits it", async () => { assert.match(await at("/settings#holder", { energyGate: true }, "trencher"), /It decides about my energy and about two ways of trading\./); await p.done(); const said = await at("/settings#holder", { energyGate: false }, "trencher"); assert.match(said, /It decides about two ways of trading\./); assert.doesNotMatch(said, /my energy/); });
});
