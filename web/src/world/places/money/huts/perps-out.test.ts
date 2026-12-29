/**
 * GETTING MONEY OUT OF PERPS, PLAYED THROUGH. Its door is open whatever is switched off and whatever could not be read,
 * practice money never comes out of it, only the bow sends, and nobody is ever sent to make a wallet from here.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chainSays, engine, found, TO, TX, went } from "../stand-in-engine";
import { act } from "react";
import { privy } from "../stand-in-privy";
import { BOX, type Standing } from "../stand-in";
import { HUT, json, ME, open, type Page, type Server } from "./stand-in";
import { perps } from "./perps/stand-in";

const AT = "/withdraw?wallet=perps", fours = (a: string) => a.slice(2).match(/.{4}/g)!;
/** What the chain is asked where nobody can name the wallet: which account does this sign-in, or this key, open. It says BOX. */
const chain: Server = { "POST /": ({ body }) => chainSays("", { body: JSON.stringify(body) }) ?? json({ jsonrpc: "2.0", id: body?.id ?? 1, error: { code: -32_601, message: "not known here" } }) };
type Way = { /** What the server says about the wallet: names it, knows of none, or can't be read. */ account?: "here" | "none" | "unread"; wallet?: string | null; standing?: Standing; at?: string; set?: () => void; /** What the server answers besides. */ more?: Server; /** What this browser kept. */ kept?: Record<string, unknown> };
/** Perps is switched off in every one of these: this door does not ask. */
const out = async (look: (p: Page) => void | Promise<void>, o: Way = {}) => {
  engine.reset(); o.set?.(); privy.set({ wallet: o.wallet === undefined ? ME : o.wallet }); const signedIn = o.standing?.signedIn !== false;
  const server = perps({ out: !signedIn, none: o.account === "none", paper: false }, { ...chain, ...(o.account === "unread" ? { "GET /api/grants": () => json({ error: "The account could not be read." }, 502) } : {}), ...o.more });
  const p = await open(o.at ?? AT, { perps: false, solana: false, standing: o.standing, signedIn, server, before: (w) => { for (const [slot, what] of Object.entries(o.kept ?? {})) w.localStorage.setItem(slot, JSON.stringify(what)); } });
  // The look loads what it needs from the disk the first time, and that takes as long as it takes.
  for (let i = 0; i < 400 && p.text().includes("Looking into the chest."); i++) await p.settle();
  try { await look(p); } finally { await p.done(); }
};
const has = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`); };
const hasNot = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(!p.text().includes(w), `"${w}" is in: ${p.text()}`); };
const sent = () => engine.sends.length, nothing = () => found({ balances: [], gasWei: 0n, needsGas: false, nativeRecoverableWei: 0n, nativeReserveWei: 0n });
const toPaper = async (p: Page) => { await p.tap("Where is it going?"); await p.tap("My own wallet"); await p.write("An address on Robinhood Chain that you control", TO); await p.tap("Read it back to me"); };
const PRACTICE = "What Perps trades here is practice money, and that can't come out. Only something real that was sent to its own wallet can.";

describe("the door", () => {
  it("is open where Perps is switched off: it looks at the Perps wallet by itself, and that sends nothing", () => out((p) => { assert.equal(engine.looks.length, 1); assert.equal(engine.looks[0]!.smartAccount, HUT); assert.equal(engine.looks[0]!.ownerAccount?.address, ME); assert.equal(sent(), 0); has(p, "This is real, and it lies in the wallet of your Perps hut.", "Everything I can send from here.", "USDG", "11.4"); hasNot(p, PRACTICE); }));
  it("is open where the server can't say which wallet it is, or knows of none: the sign-in says it", async () => { for (const account of ["unread", "none"] as const) await out((p) => { assert.equal(engine.looks.length, 1, `${account}: ${p.text()}`); assert.equal(engine.looks[0]!.smartAccount.toLowerCase(), BOX.toLowerCase()); has(p, "Everything I can send from here."); assert.equal(sent(), 0); }, { account }); });
  it("is open to somebody who isn't signed in and has a recovery key", () => out((p) => { has(p, PRACTICE, "I have a recovery key"); assert.equal(engine.looks.length, 0); }, { standing: { signedIn: false }, wallet: null }));
  it("is open where no server says anything: the Perps permission saved in this browser names the wallet, and never the one of the main account", () => {
    const SAVED = `0x${"42".repeat(20)}`, made = { owner: ME, chainId: 4663, caps: {}, binding: { version: "privy-did-owner-v1" } };
    return out((p) => {
      assert.equal(engine.looks.length, 1, p.text()); assert.equal(engine.looks[0]!.smartAccount, SAVED); assert.equal((engine.looks[0] as { purpose?: string }).purpose, "perps"); has(p, "Everything I can send from here."); assert.equal(sent(), 0);
      const asked = p.sent.filter((x) => x.url.startsWith("/api/recover")); assert.ok(asked.length > 0); assert.ok(asked.every((x) => x.url === "/api/recover?wallet=perps" && x.method === "GET"), JSON.stringify(asked));
    }, { account: "unread", standing: { failed: true }, more: { "GET /api/recover": () => json({ hasStoredKey: false, hasBundler: false, clientSide: true, chainId: 4663 }) }, kept: { "merrymen.grant.perps.v1": { purpose: "perps", smartAccount: SAVED, ...made }, "merrymen.grant.v1": { smartAccount: BOX, ...made } } });
  });
  it("nobody is sent from here to make a wallet", async () => { for (const o of [{}, { account: "none" }, { account: "unread" }, { standing: { signedIn: false }, wallet: null }, { set: () => { engine.look = async () => nothing(); } }] as Parameters<typeof out>[1][]) await out((p) => { for (const a of p.container.querySelectorAll("a")) assert.ok(!/\/(create|grant)/.test(a.getAttribute("href") ?? ""), a.outerHTML); }, o); });
});

describe("what is in it", () => {
  it("an empty one says that practice money can't come out", () => out((p) => { has(p, PRACTICE, "This account is empty."); hasNot(p, "This is real"); assert.equal(p.find("Where is it going?"), null); }, { set: () => { engine.look = async () => nothing(); } }));
  it("what could not be read is neither nothing nor real", () => out((p) => { has(p, "I couldn't read all of it.", "That is not zero."); hasNot(p, "This is real", "This account is empty."); }, { set: () => { engine.look = async () => found({ balances: [], nativeRecoverableWei: 0n, unreadable: ["USDG"] }); } }));
});

describe("an install of one's own", () => {
  it("looks and sends with the key it keeps for Perps: every request names that wallet, for without the name it would empty the main account", () => {
    const holds = { smartAccount: HUT, explorer: "https://robinhoodchain.blockscout.com", chainId: 4663, balances: [{ symbol: "USDG", amount: "11.4" }], unreadable: [], classVault: null, classHoldings: [], classVaults: [], needsGas: false, hasEth: true };
    return out(async (p) => {
      has(p, "Everything I can send from here.", "USDG", "11.4"); assert.equal(engine.looks.length, 0, "not through this browser"); await toPaper(p); has(p, "This goes", ...fours(TO)); const asks = () => p.sent.filter((x) => x.url.startsWith("/api/recover")), sweeps = () => asks().filter((x) => (x.body as { mode?: string } | null)?.mode === "sweep"); assert.equal(sweeps().length, 0, "not before the bow");
      await p.tap(/^Send (it all|these)$/); has(p, "Gone.", ...fours(TO)); assert.equal(sweeps().length, 1); assert.equal(String((sweeps()[0]!.body as { to: string }).to).toLowerCase(), TO); assert.ok(asks().every((x) => x.url === "/api/recover?wallet=perps"), JSON.stringify(asks())); assert.equal(sent(), 0);
    }, { wallet: null, standing: { hosted: false }, more: { "GET /api/recover": () => json({ ...holds, hasStoredKey: true, hasBundler: true }), "POST /api/recover": ({ body }) => json(body?.mode === "sweep" ? { ...holds, txHash: TX, to: body.to, skipped: [] } : holds) } });
  });
});

describe("the bow", () => {
  it("only it sends, once, to that address, from the Perps wallet", () => out(async (p) => { await toPaper(p); has(p, "This goes", "USDG", "11.4", ...fours(TO), "This is real. It can't be undone."); assert.equal(sent(), 0); const bow = p.find("Send it all")!; await p.tap("Send it all"); await act(async () => { bow.click(); bow.click(); }); await p.settle(); assert.equal(sent(), 1); assert.equal(engine.sends[0]!.to.toLowerCase(), TO); assert.equal(engine.sends[0]!.wallet.smartAccount, HUT); has(p, "Gone."); }));
  it("Not yet, and one step back, are a no", async () => {
    await out(async (p) => { await toPaper(p); await p.tap("Not yet"); hasNot(p, "This goes"); assert.equal(sent(), 0); });
    await out(async (p) => { await toPaper(p); await p.back(); hasNot(p, "This goes", "Signing."); assert.equal(sent(), 0); });
  });
  it("an address in the browser's line opens no paper and sends nothing", async () => { for (const at of [`${AT}#say`, `${AT}#where`]) await out((p) => { hasNot(p, "This goes", "Read it back"); assert.equal(sent(), 0); }, { at }); });
  it("is held until something came back, also when the login changes meanwhile", () => { let land: (r: object) => void = () => {}; return out(async (p) => { await toPaper(p); await p.tap("Send it all"); has(p, "Signing."); await p.become({ signedIn: false }); has(p, "Signing."); await act(async () => land(went(TO))); await p.settle(); has(p, "Gone."); assert.equal(sent(), 1); }, { set: () => { engine.send = () => new Promise((r) => { land = r as never; }); } }); });
  it("a lost answer: nobody knows, and there is no second bow before a look", () => out(async (p) => { await toPaper(p); await p.tap("Send it all"); has(p, "I don't know if it went."); hasNot(p, "Gone.", "Nothing was sent"); assert.ok(!p.find(/Send/)); assert.equal(sent(), 1); }, { set: () => { engine.send = async () => { throw new Error("Timed out while waiting for User Operation"); }; } }));
  it("refused before anything left says so", () => out(async (p) => { await toPaper(p); await p.tap("Send it all"); has(p, "Nothing was sent."); hasNot(p, "Gone."); }, { set: () => { engine.send = async () => { throw new Error("the site would not issue a recovery ticket"); }; } }));
});
