/**
 * THE LAST GATE BEFORE A LIST IS SIGNED FOR. Whatever page asks, a strategy that buys from a list saves nothing and signs
 * nothing while its list is empty. The real hook runs in the real frame; the server and the hand that signs are put
 * together by hand, and what is counted here is what was sent.
 */
import { hand, privy, SIGNER } from "../places/first/stand-in-wallet";
import { json, open, settle } from "../places/first/stand-in";
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { act } from "react";
import { useOwner } from "../frame/frame";
import { coinFault } from "./coin-fault";
import { NOTHING_LISTED, STRATEGIES, useCreate, type Create } from "./useCreate";

let c: Create;
function Page() { const o = useOwner(); c = useCreate({ account: o.account, accountFailed: o.accountFailed, onRefresh: () => {}, onBack: () => {}, onDone: () => {} }); return null; }
const answer = (url: string, init?: RequestInit) => {
  if (url === "/api/auth/session") return json({ hosted: true, address: SIGNER });
  if (url.startsWith("/api/grants")) return json({ exists: false, grant: null, tenant: SIGNER, balances: null });
  if (url === "/api/settings") return init?.method === "PUT" ? json({ ok: true, ignored: [] }) : json({ values: {} });
  return url.startsWith("/api/tier") ? json({ why: "unconfigured", agentTokens: null }) : null;
};
async function made(strategy: string, basket: string[], start: () => void) {
  privy.set({ who: "email" }); const p = await open("/create", Page, { signedIn: true }, { answer });
  try {
    await settle(12); assert.equal(c.phase, "ready"); await act(async () => { c.setName("Moss"); c.setStrategy(strategy); c.setBasket(basket); c.setPaper(false); c.setAck(true); });
    await act(async () => start()); await settle(20); return { sent: p.asked().map((s) => ({ what: `${s.method} ${s.url}`, on: (s.body as { basketSymbols?: unknown }).basketSymbols })), signed: hand.signed.length, said: c.error };
  } finally { await p.done(); }
}
afterEach(() => { privy.reset(); hand.reset(); });

describe("a strategy that buys from a list", () => {
  const listed = STRATEGIES.filter((s) => s.id !== "trencher"), ways: [string, () => void][] = [["real money at once", () => c.goLive()], ["real money as ticked", () => c.createAsChosen()], ["practice", () => c.startPractising()]];
  it("there is more than one of them", () => assert.ok(listed.length > 3));
  for (const s of listed) it(`${s.name}: with nothing on it, nothing is saved and nothing is signed, and it says why`, async () => {
    for (const [way, start] of ways) assert.deepEqual(await made(s.id, [], start), { sent: [], signed: 0, said: NOTHING_LISTED }, way);
  });
  it("with one thing on it, that is what is saved, and it is signed once", async () => assert.deepEqual(await made("steady-basket", ["TSLA"], () => c.goLive()), { sent: [{ what: "PUT /api/settings", on: ["TSLA"] }], signed: 1, said: "" }));
  it("one that finds its coins by itself needs no list", async () => assert.deepEqual(await made("trencher", [], () => c.goLive()), { sent: [{ what: "PUT /api/settings", on: [] }], signed: 1, said: "" }));
});

describe("a coin on the list", () => {
  const at = (x: string) => `0x${x.repeat(40)}`, PEPE = { symbol: "PEPE", address: at("a"), decimals: 18 };
  it("goes on it only with a form, an address and a name of its own", () => {
    assert.equal(coinFault(PEPE, []), null); assert.equal(coinFault({ ...PEPE, address: "0x12" }, []), "form"); assert.equal(coinFault({ ...PEPE, symbol: "no spaces" }, []), "form"); assert.equal(coinFault({ ...PEPE, decimals: 1.5 }, []), "form");
    assert.equal(coinFault({ ...PEPE, symbol: "OTHER", address: at("A") }, [PEPE]), "twice"); assert.equal(coinFault({ ...PEPE, symbol: "pepe", address: at("b") }, [PEPE]), "name"); assert.equal(coinFault({ ...PEPE, symbol: "tsla" }, []), "name", "an owner's coin is never taken for a stock, nor a stock for it");
  });
  it("put back after a reload, it passes the same checks", async () => {
    const p = await open("/create", Page, { signedIn: true }, { answer });
    try { await act(async () => c.restoreCoins([PEPE, { ...PEPE, symbol: "TSLA", address: at("b") }, { ...PEPE, address: "0x12" }, { ...PEPE, symbol: "TWICE" }])); assert.deepEqual(c.wizardTokens, [PEPE]); } finally { await p.done(); }
  });
});
