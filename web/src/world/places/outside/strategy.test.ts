/**
 * A WAY OF TRADING THAT WOULD NOT RUN IS MARKED WHERE IT IS CHOSEN.
 *
 * An owner once picked Even keel, read what it does, signed, sent real money, and watched an agent that never bought
 * anything: two ways of trading open nothing new while fewer than 100,000 $MERRYMEN are held, and the picker did not say so.
 * So the ones the worker holds back are marked, all of them and no others, with what happens if one is picked anyway; and
 * below stands whether THIS reader may run it. It is judged on the wallet alone: a new agent has a new, empty account, and
 * what lies in the present one stays there. What nobody could read is our reading, never a nought. And thinking is said to
 * be limited only where it is.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { act, createElement as h } from "react";
import type { TierView } from "@/app/api/tier/route";
import { UNREADABLE_TIER } from "@/terminal/tier";
import { BOX, json, ME, open } from "../../stand-in";
import { privy } from "../money/stand-in-privy";
import { Setup } from "./Setup";

type Page = Awaited<ReturnType<typeof open>>;
const LOCKED = [.../export const CIRCLE_STRATEGIES = \[([^\]]*)\]/.exec(readFileSync(new URL("../../../../../worker/src/strategies/registry.ts", import.meta.url), "utf8"))![1]!.matchAll(/"([^"]+)"/g)].map((m) => m[1]!);
const TIER: TierView = { ...UNREADABLE_TIER, why: "ok", holderTokens: 60_000, agentTokens: 40_000, tokens: 100_000, bonusStrategies: true, agentAccount: BOX };
const account = { session: { hosted: true, address: ME }, status: { exists: false, tenant: ME.toLowerCase() } } as Parameters<typeof Setup>[0]["account"], none = () => {};
const at = async (tier: Partial<TierView>, way: string, look: (said: string, p: Page) => void) => {
  privy.set({ wallet: ME, user: { email: { address: "somebody@example.com" } } });
  const p = await open("/connect", { status: { exists: false }, answer: (url) => (url.startsWith("/api/tier") ? json({ ...TIER, ...tier }) : null) }, { app: () => h(Setup, { account, onRefresh: none, onSignedIn: none, onBack: none, onDone: none, onFund: none, onSky: none }) });
  try { await p.tap("Customise strategy and limits"); await act(async () => { p.container.querySelector<HTMLInputElement>(`input[value="${way}"]`)!.click(); }); await p.settle(); look(p.text(), p); assert.deepEqual(p.asked(), []); } finally { await p.done(); }
};
const WONT = /This one won't run yet\./, IT_DOES = /it opens nothing new and leaves its basket as it is; positions in a class vault are still closed by their own exit rules\./, STAYS = /stays with that agent — a new agent starts without it\./, ENERGY = /Your agent runs at full energy while your wallet and its account hold 100,000 \$MERRYMEN between them/g;

describe("choosing how a new agent trades", () => {
  it("marks what the worker holds back, nothing else, and says what happens if it is picked anyway", () => at({}, "steady-basket", (_, p) => {
    const marked = [...p.container.querySelectorAll<HTMLInputElement>('input[name="strategy"]')].filter((i) => { const label = i.closest("label")!.textContent!, tag = /holders/.test(label); assert.equal(/Runs only while you hold \$MERRYMEN — pick it now and it opens nothing new until you do\./.test(label), tag, label); return tag; }).map((i) => i.value);
    assert.deepEqual(marked.sort(), [...LOCKED].sort());
  }));
  for (const way of LOCKED) it(`${way}: the wallet alone counts, and what the present agent holds does not come along`, async () => {
    await at({}, way, (said) => { assert.match(said, WONT); assert.match(said, /Your wallet holds 60,000 \$MERRYMEN and this one needs 100,000\./); assert.match(said, IT_DOES); assert.match(said, new RegExp(`The 40,000 \\$MERRYMEN in your current agent's account ${STAYS.source}`)); assert.doesNotMatch(said, /idle until/); });
    await at({ holderTokens: 100_000, agentTokens: 0 }, way, (said) => { assert.doesNotMatch(said, WONT); assert.doesNotMatch(said, STAYS); });
  });
  it("could not be read: that is our reading, and it is no reason to buy any", async () => {
    await at(UNREADABLE_TIER, LOCKED[0]!, (said) => { assert.match(said, WONT); assert.match(said, /We couldn't read your \$MERRYMEN balance just now, so we can't tell whether this strategy will run\. That's our read failing, not your wallet/); assert.doesNotMatch(said, /holds 0|holds —/); });
    await at({ holderTokens: null, agentTokens: null, tokens: null, bonusStrategies: false }, LOCKED[0]!, (said) => assert.doesNotMatch(said, /holds 0/));
  });
  it("a day of less thinking is said once, and only where thinking is measured at all", async () => {
    await at({ energyGate: true }, "steady-basket", (said) => { assert.equal(said.match(ENERGY)?.length, 1); assert.match(said, /Stop-losses, take-profits and your own orders are never limited; its own AI reviews — including of its open positions — are paced along with the rest\./); assert.doesNotMatch(said, /Selling, stop-losses/); });
    await at({ energyGate: false }, "steady-basket", (said) => assert.doesNotMatch(said, /energy/i)); await at({ energyGate: true, holderTokens: 100_000 }, "steady-basket", (said) => assert.doesNotMatch(said, /energy/i));
  });
});
