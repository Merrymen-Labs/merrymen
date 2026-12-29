/**
 * AN INSTALLATION WITHOUT THE EMAIL SIGN-IN. Nothing of it stands above any page there, and whoever asks it all the same is
 * told "nobody, and not ready" for ever. Both ways out open there too and never ask it: the recovery key that this install
 * keeps, or the one that somebody types, is enough.
 */
process.env.NEXT_PUBLIC_PRIVY_APP_ID = "";
import assert from "node:assert/strict";
import Module from "node:module";
import { before, describe, it } from "node:test";

let engine: typeof import("./stand-in-engine"), money: typeof import("./stand-in"), huts: typeof import("./huts/stand-in"), perps: typeof import("./huts/perps/stand-in").perps;
before(async () => {
  engine = await import("./stand-in-engine"); money = await import("./stand-in"); huts = await import("./huts/stand-in"); ({ perps } = await import("./huts/perps/stand-in"));
  // From here on every hook of the sign-in refuses: a page that calls one is no page any more.
  const loader = Module as unknown as { _load: (id: string, ...rest: unknown[]) => unknown }, load = loader._load, no = () => { throw new Error("the email sign-in was asked, and there is none here"); };
  loader._load = function (this: unknown, id: string, ...rest: unknown[]) { return id === "@privy-io/react-auth" ? { usePrivy: no, useWallets: no, useLogin: no, useLoginWithOAuth: no, useModalStatus: no, useCreateWallet: no, getEmbeddedConnectedWallet: no, toViemAccount: no } : load.call(this, id, ...rest); };
});
const holds = () => ({ smartAccount: money.BOX, explorer: "https://robinhoodchain.blockscout.com", chainId: 4663, balances: [{ symbol: "USDG", amount: "11.4" }], unreadable: [], classVault: null, classHoldings: [], classVaults: [], needsGas: false, hasEth: true });
const says = (text: string, ...words: string[]) => { for (const w of words) assert.ok(text.includes(w), `"${w}" is not in: ${text}`); };
const WAITS = /Looking for your wallet|Connect once more|With email/;

describe("where nobody can sign in with email or X, the way out is open", () => {
  it("with the key this install keeps: what is in it stands there at once, and only the bow sends", async () => {
    const asked: Record<string, unknown>[] = [], p = await money.open("/withdraw", { hosted: false, signedIn: true }, { answer: (url, init) => {
      if (!url.endsWith("/api/recover")) return null; const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : null; if (body) asked.push(body);
      return Response.json(!body ? { ...holds(), hasStoredKey: true, hasBundler: true } : body.mode === "sweep" ? { ...holds(), txHash: engine.TX, to: body.to, skipped: [] } : holds());
    } });
    try {
      await money.settle(8); says(p.text(), "Everything I can send from here.", "11.4"); assert.doesNotMatch(p.text(), WAITS); assert.ok(asked.every((b) => b.mode !== "sweep"));
      await p.tap("Where is it going?"); await p.tap("My own wallet"); await p.write(/that you control/, engine.TO); await p.tap("Read it back to me"); await money.settle(6); await p.tap(/^Send (it all|these)$/); await money.settle(8);
      says(p.text(), "Gone."); assert.deepEqual(asked.filter((b) => b.mode === "sweep").map((b) => String(b.to).toLowerCase()), [engine.TO]);
    } finally { await p.done(); }
  });
  it("without one it asks for the key, and waits for nobody: on an install of one's own, and on a site for many where the account was made with a key", async () => {
    const status = { grant: { ...money.GRANT, binding: undefined } };
    for (const standing of [{ hosted: false, signedIn: true, status }, { status }]) {
      const p = await money.open("/withdraw", standing, { answer: (url) => (url.endsWith("/api/recover") ? Response.json({ hasStoredKey: false, hasBundler: true, chainId: 4663 }) : null) });
      try { await money.settle(8); says(p.text(), "Which key opens it?"); assert.ok(p.container.querySelector("input[type=password]")); assert.doesNotMatch(p.text(), WAITS); } finally { await p.done(); }
    }
  });
  it("and so for the wallet of Perps", async () => {
    const p = await huts.open("/withdraw?wallet=perps", { perps: false, solana: false, standing: { hosted: false }, server: perps({ paper: false }, { "GET /api/recover": () => huts.json({ ...holds(), smartAccount: huts.HUT, hasStoredKey: true, hasBundler: true }), "POST /api/recover": () => huts.json({ ...holds(), smartAccount: huts.HUT }) }) });
    try { says(p.text(), "Everything I can send from here.", "11.4"); assert.doesNotMatch(p.text(), WAITS); } finally { await p.done(); }
  });
});
