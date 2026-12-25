/**
 * $MERRYMEN AND THE BOWL. The one word about its price is that nobody promises any; what nobody could read is never a nought and never "you hold none";
 * a height says only what it gives today; and a wallet is linked by its signature and by nothing else.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CIRCLE_TIERS, ENERGY } from "@merrymen/core";
import { open, NOW, type Standing } from "./stand-in";
import { toldBy } from "../../kit/test-hand";
import { givesAt, levelOf } from "./oak";

const TIER = { why: "ok", tokens: 104_300, holderTokens: 98_000, agentTokens: 6_300, agentAccount: null, energyGate: true, tierId: "merryman", tierName: "Merry Man", bonusStrategies: true, needTokens: 100_000, wallet: null, source: "login" }, COLD = "0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed", SIG = `0x${"ab".repeat(65)}`;
type Page = Awaited<ReturnType<typeof open>>; type Server = { tier?: object; holder?: object; link?: () => Response; s?: Standing; at?: string; eth?: object };
const has = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`); }, hasNot = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(!p.text().includes(w), `"${w}" is in: ${p.text()}`); };
const writes = (p: Page) => p.sent.filter((x) => !["GET", "PATCH"].includes(x.method)), here = (p: Page) => p.container.querySelector("[aria-current=true] b")?.textContent ?? null;
const coin = async (w: Server, look: (p: Page) => void | Promise<void>) => {
  const p = await open(w.at ?? "/money#merrymen", w.s ?? {}, { before: (win) => { (win as unknown as { ethereum?: object }).ethereum = w.eth; (globalThis as { ethereum?: object }).ethereum = w.eth; }, answer: (url, init) => { const u = new URL(url, "https://app.example.test"), how = init?.method ?? "GET"; if (u.pathname === "/api/tier") return w.tier === undefined ? Response.json(TIER) : Response.json({ ...TIER, ...w.tier }); if (u.pathname !== "/api/holder") return null; if (how === "PATCH") return Response.json({ linked: null, reads: "login", proof: null, ...w.holder }); if (how === "GET") return Response.json({ message: `Link ${u.searchParams.get("holder")}. This moves no funds.`, nonce: "n7" }); return w.link?.() ?? Response.json({ ok: true }); } });
  try { await look(p); } finally { Reflect.deleteProperty(globalThis, "ethereum"); await p.done(); }
};
const PRICE = /price|worth|profit|return|invest|moon|pump|cheap/i, NONE = "That is all it gives. Nobody promises you anything about its price.";

describe("what a height gives", () => {
  it("is read off the table the service goes by", () => { assert.deepEqual(CIRCLE_TIERS.map((_, i) => givesAt(i, true)), ["all", "nothing", "both", "nothing"]); assert.deepEqual(CIRCLE_TIERS.map((_, i) => givesAt(i, false)), ["all", "nothing", "ways", "nothing"]); assert.equal(CIRCLE_TIERS[2]!.minTokens, ENERGY.fullTokens); });
  it("one short of a height is the height below", () => assert.deepEqual([0, 9_999, 10_000, 99_999, 100_000, 1_000_000].map(levelOf), [0, 0, 1, 1, 2, 3]));
});

describe("how many there are", () => {
  it("the sum, its two parts, and one's own height", () => coin({}, (p) => { has(p, "You hold 104,300.", "98,000", "In Robin's account", "6,300", "A full day of thinking, two more ways to trade, and what the scout finds"); assert.equal(here(p), "100,000"); assert.equal(p.find("ways to trade")?.getAttribute("href"), "/settings#way"); assert.equal(p.find("scout")?.getAttribute("href"), "/alpha"); assert.equal(writes(p).length, 0); }));
  it("that nobody promises anything about its price stands under every tree, counted or not, and it is all that is said of one", async () => {
    const none = { tokens: null, holderTokens: null, agentTokens: null, source: null };
    for (const w of [{}, { tier: { tokens: 0, holderTokens: 0, agentTokens: 0 } }, { tier: { why: "unreadable", ...none } }, { s: { signedIn: false }, tier: { why: "sign-in", ...none } }] as Server[]) await coin(w, (p) => { assert.equal(p.text().split(NONE).length, 2, p.text()); assert.doesNotMatch(p.text().replace(NONE, ""), PRICE); });
  });
  it("where nothing is measured by them, thinking is not offered as something to buy", () => coin({ tier: { energyGate: false } }, (p) => { hasNot(p, "day of thinking"); has(p, "Two more ways to trade"); }));
  it("one short of it: the height below, and not a word that it is reached", () => coin({ tier: { tokens: 99_999, holderTokens: 99_999, agentTokens: 0 } }, (p) => assert.equal(here(p), "10,000")));
  it("nobody could count: no nought, no height, and a way to ask again", () => coin({ tier: { why: "unreadable", tokens: null, holderTokens: null, agentTokens: null, source: null } }, (p) => { has(p, "We couldn't count.", "That is our read, not your wallet."); hasNot(p, "You hold", "You are here"); assert.equal(here(p), null); assert.ok(p.find("Try again")); }));
  it("a wallet that counts for somebody else is not called empty", () => coin({ tier: { tokens: 0, holderTokens: null, agentTokens: 0, source: null }, holder: { reads: "none" } }, (p) => { has(p, "None counts here yet.", "The wallet you sign in with counts for another Merrymen account right now"); hasNot(p, "You hold none"); }));
  it("really none is said as that", () => coin({ tier: { tokens: 0, holderTokens: 0, agentTokens: 0 } }, (p) => { has(p, "You hold none yet."); assert.equal(here(p), "0"); }));
  it("on one's own machine without a wallet: nothing to read is not nought", () => coin({ s: { hosted: false }, tier: { tokens: null, holderTokens: null, agentTokens: null, source: null } }, (p) => { has(p, "No wallet of yours counts just now.", "holderAddress"); hasNot(p, "You hold", "You are here"); assert.ok(!p.find("Mine are in another wallet")); }));
  it("nobody signed in: how it works, and a way in", () => coin({ s: { signedIn: false }, tier: { why: "sign-in", tokens: null, holderTokens: null, agentTokens: null, source: null } }, (p) => { has(p, "Sign in, and we count yours.", "1,000,000"); hasNot(p, "You hold", "You are here"); assert.equal(p.find("Sign in")?.getAttribute("href"), "/you"); }));
  it("what comes later says that nothing is collected today, and that a voice decides nothing", () => coin({}, async (p) => { hasNot(p, "10%"); await p.tap("And later"); has(p, "10%, 25% or 50% off the fee", "No fee is collected today.", "It is advice, and decides nothing by itself."); }));
  it("Back goes to where they came from", async () => { await coin({}, (p) => assert.equal(p.find("Back")?.getAttribute("href"), "/money")); await coin({ at: "/you#merrymen" }, (p) => assert.equal(p.find("Back")?.getAttribute("href"), "/you")); });
});

describe("the ones in another wallet", () => {
  const at = "/you#other-wallet";
  it("half an address asks for nothing", () => coin({ at }, async (p) => { await p.write("Its address", "0x1234"); await p.tap("Go on"); assert.ok(toldBy(p.find("Go on")!).length > 3); assert.ok(!p.sent.some((x) => x.url.includes("holder="))); }));
  it("the wallet signs only at the bow, the exact words, and is counted only at the plank", async () => {
    const asked: { method: string; params?: unknown[] }[] = [], names = () => asked.map((a) => a.method).join(), eth = { request: async (a: { method: string; params?: unknown[] }) => { asked.push(a); return a.method === "personal_sign" ? SIG : [COLD]; } };
    await coin({ at, eth }, async (p) => {
      await p.write("Its address", COLD); await p.tap("Go on"); has(p, "Sign this with your wallet.", "It moves no funds."); assert.equal(names(), ""); await p.tap("The exact words"); has(p, `Link ${COLD}. This moves no funds.`); assert.equal(names(), "");
      await p.tap("Sign with my wallet"); assert.equal(names(), "eth_requestAccounts,personal_sign"); assert.deepEqual(asked[1]!.params, [`Link ${COLD}. This moves no funds.`, COLD]); assert.equal(writes(p).length, 0);
      await p.tap("Count it"); assert.deepEqual(writes(p).map((x) => [x.method, x.body]), [["POST", { holder: COLD, signature: SIG, nonce: "n7" }]]); has(p, "Linked."); assert.equal(p.sent.filter((x) => x.url.endsWith("/api/tier")).length, 2, "and it is counted again");
    });
  });
  it("without a signature nothing can be counted, and it says so", () => coin({ at }, async (p) => { await p.write("Its address", COLD); await p.tap("Go on"); await p.tap("Count it"); assert.match(toldBy(p.find("Count it")!), /Sign first, or paste a signature\./); assert.equal(writes(p).length, 0); }));
  it("a signature made elsewhere can be pasted; the service's no is shown in its own words", () => coin({ at, link: () => Response.json({ error: "that signature is from a different wallet than the one named" }, { status: 400 }) }, async (p) => { await p.write("Its address", COLD); await p.tap("Go on"); await p.write("Or paste its signature", SIG); await p.tap("Count it"); has(p, "that signature is from a different wallet than the one named"); hasNot(p, "Linked."); }));
  it("each standing of a linked wallet, and what can be done about it", async () => {
    const linked = { address: COLD, at: 1 };
    await coin({ at, holder: { linked, proof: "counting" } }, (p) => { has(p, "This wallet counts for you."); assert.ok(!p.find("Sign once more")); assert.ok(!p.find("Move it here")); assert.ok(p.find("Unlink it")); });
    await coin({ at, holder: { linked, proof: "unclaimed" } }, async (p) => { has(p, "it doesn't count yet"); await p.tap("Sign once more"); has(p, "Sign this with your wallet."); assert.equal(writes(p).length, 0); });
    await coin({ at, holder: { linked, proof: "claimed-elsewhere" } }, (p) => { has(p, "right now it counts for another Merrymen account"); assert.ok(p.find("Move it here")); });
    await coin({ at, holder: { linked, proof: null } }, (p) => { has(p, "Nobody could say just now whether it counts."); hasNot(p, "counts for you"); });
  });
  it("letting it go is one press and one request", () => coin({ at, holder: { linked: { address: COLD, at: 1 }, proof: "counting" } }, async (p) => { await p.tap("Unlink it"); assert.deepEqual(writes(p).map((x) => x.method), ["DELETE"]); }));
});

describe("the bowl", () => {
  const e = (over: object = {}) => ({ v: 1, gated: true, mode: "enforce", level: "low", spent: false, resetsAt: NOW / 1000 + 36_000, needTokens: 100_000, holderTokens: 62_400, agentTokens: 0, holderCounted: true, day: "2027-01-13", reviews: { used: 12, allowed: 40 }, entries: { used: 1, allowed: 2 }, buy: "ready", estimateUsdg: 12.4, at: NOW / 1000 - 60, ...over });
  const bowl = (over: object | null, look: (p: Page) => void | Promise<void>, status: object = {}) => coin({ at: "/money#energy", s: { status: { energy: over && e(over), ...status } } }, look);
  it("low: how much there is, how much is missing, and that the sell rules run all the same", () => bowl({}, (p) => { has(p, "I think less than I could.", "about a tenth", "My sell rules and your orders run all the same.", "12 of 40 reviews by the AI", "1 of 2 new trades", "100,000 $MERRYMEN between your wallet and my account.", "There are 62,400. Still missing: 37,600.", "0x"); hasNot(p, "done my thinking"); assert.doesNotMatch(p.text(), PRICE); }));
  it("spent: when it goes on, and what still runs", () => bowl({ spent: true, entries: { used: 2, allowed: 2 } }, (p) => has(p, "I've done my thinking for today.", "I go on from", "My sell rules and your orders still run.", "Only my own looks at what I hold come less often too.", "Or change nothing.")));
  it("not read: our read, no number, nothing missing", () => bowl({ level: "unread", holderTokens: null, agentTokens: null }, (p) => { has(p, "I can't see it.", "That is our read, not your wallet."); hasNot(p, "are missing", "There are", "What helps"); }));
  it("one part not read: no sum and nothing said to be missing", () => bowl({ agentTokens: null }, (p) => { has(p, "We couldn't count all of them"); assert.doesNotMatch(p.text(), /\d are missing/); }));
  it("nothing limited is said as that; no report as that", async () => { await bowl({ level: "full" }, (p) => { has(p, "Nothing holds my thinking back."); hasNot(p, "What helps"); }); await bowl({ gated: false }, (p) => has(p, "Nothing holds my thinking back.")); await bowl(null, (p) => { has(p, "I have no word about today's thinking."); hasNot(p, "Nothing holds"); }); });
  it("yesterday's report is not told as today's", () => bowl({ resetsAt: NOW / 1000 - 60, spent: true }, (p) => { hasNot(p, "done my thinking", "are missing"); has(p, "I have no word about today's thinking."); }));
  it("asking for it only writes the message", () => bowl({}, async (p) => { has(p, "about $12.40 of your dollars", "You see the amount before anything is bought."); await p.tap("Or let me get it"); assert.equal(writes(p).length, 0); assert.equal(p.dom.window.location.pathname, "/agent"); }));
  it("on practice money it isn't offered; with an older key it is renewed first", async () => { await bowl({ buy: "paper" }, (p) => { has(p, "I'm on practice money"); assert.ok(!p.find("Or let me get it")); }); await bowl({ buy: "resign" }, (p) => { assert.ok(!p.find("Or let me get it")); assert.equal(p.find("Renew it")?.getAttribute("href"), "/grant#renew"); }); });
  it("on another network the address is not shown at all", () => bowl({ buy: "not-mainnet" }, (p) => { has(p, "$MERRYMEN sent there would not count."); hasNot(p, "7a1F"); }));
});

it("a wallet nobody knows opens nothing", async () => { const p = await open("/withdraw?wallet=other"); try { has(p, "Unknown wallet selection.", "No wallet controls were opened."); hasNot(p, "Take money out", "0x"); assert.equal(p.sent.length, 0); assert.equal(p.find("To Home")?.getAttribute("href"), "/home"); } finally { await p.done(); } });
