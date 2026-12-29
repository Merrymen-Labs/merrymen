/** An installation whose sign-in brings no wallet along: nobody can sign on it, and nobody is sent round looking for a board that is not there. */
process.env.NEXT_PUBLIC_PRIVY_APP_ID = "";
import assert from "node:assert/strict";
import { it } from "node:test";

it("where no wallet can be connected it says that nothing can be signed here, and both other ways stay open", async () => {
  const { hand } = await import("../first/stand-in-wallet"), { BOX, FEED, json, ME, open } = await import("../../stand-in"), { START } = await import("../../logic/stop-words");
  const p = await open("/home#start", { status: { exists: false, stored: true, last: { smartAccount: BOX, chainId: 4663, owner: ME } }, feed: { agent: { ...FEED.agent, name: "Shogun", slug: "shogun" } }, answer: (url) => (url === "/api/settings" ? json({ owner: ME, values: { agentName: "Shogun" } }) : url === "/api/tier" ? json({ why: "unconfigured", tokens: null, agentTokens: null }) : null) });
  try {
    assert.ok(p.hill().includes(START.noSignIn), p.hill()); assert.equal(p.find("With email"), null); assert.equal(p.container.querySelectorAll(".fhill .mw-bow").length, 0); assert.ok(p.container.querySelector('.fhill a[href="/withdraw"]')); assert.ok(p.find(START.page)); assert.equal(hand.signed.length, 0); assert.deepEqual(p.asked(), []);
  } finally { await p.done(); }
});
