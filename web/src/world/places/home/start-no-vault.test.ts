/** An installation without the vault for new coins: whoever hunts them can't start again there, and it says so before anything is signed. */
process.env.NEXT_PUBLIC_TRENCHER_FACTORY = "";
import assert from "node:assert/strict";
import { it } from "node:test";

it("without the vault the bow hears nothing, says why, and another way of trading is one press away", async () => {
  const { hand } = await import("../first/stand-in-wallet"), { privy } = await import("../money/stand-in-privy"), { BOX, FEED, json, ME, open } = await import("../../stand-in"), { START } = await import("../../logic/stop-words");
  privy.set({ wallet: ME, user: { email: { address: "somebody@example.com" } } });
  for (const [strategy, off] of [["trencher", true], ["steady-basket", false]] as const) {
    hand.reset();
    const p = await open("/home#start", { status: { exists: false, stored: true, last: { smartAccount: BOX, chainId: 4663, owner: ME } }, feed: { agent: { ...FEED.agent, name: "Shogun", slug: "shogun" } }, answer: (url, init) => (url === "/api/settings" ? json(init?.method === "PUT" ? { ok: true, ignored: [] } : { owner: ME, values: { agentName: "Shogun", strategy, basketSymbols: ["NVDA"] } }) : url === "/api/tier" ? json({ why: "unconfigured", tokens: null, agentTokens: null }) : null) });
    try {
      assert.equal(p.hill().includes(START.noVault), off, p.hill()); assert.equal(!!p.container.querySelector('.fhill a[href="/settings#way"]'), off); await p.tap(START.yes); assert.equal(hand.signed.length, off ? 0 : 1);
    } finally { await p.done(); privy.set({ wallet: ME }); }
  }
});
