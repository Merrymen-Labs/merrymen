/**
 * $MERRYMEN IN ANOTHER WALLET, PRESSED ON THE PAGE: what is asked of the service and of the wallet, in which order, what
 * is said when either refuses, and why a linked wallet counts or not. That is said per cause, because the remedies are
 * opposite: one sentence once stood for every wallet that did not count, "it already powers another account. Unlink it
 * there." For a proof that nobody claims (linked before claims existed, or left by an unlink that failed half-way) there is
 * no other account, and the one thing that mends it, signing again, was the thing it steered people from.
 *
 * The straight way through (half an address, the bow, the plank, the count that follows) is in token.test.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act } from "react";
import { unlinkedNote, type ProofStanding } from "../../logic/useHolderLink";
import { open } from "./stand-in";

const COLD = "0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed", MESSAGE = "Merrymen: this wallet counts for my account.\n\nIt moves no funds.", PRICE = /\bprice|\breturns?\b|profit|invest/i;
const TIER = { why: "ok", tokens: 104_300, holderTokens: 98_000, agentTokens: 6_300, agentAccount: null, energyGate: true, tierId: "merryman", tierName: "Merry Man", bonusStrategies: true, needTokens: 100_000, wallet: null, source: "login" };
type Page = Awaited<ReturnType<typeof open>>; type Holding = { linked?: { address: string; at: number } | null; reads?: string | null; proof?: ProofStanding };
/** The page at the other wallet. `now` is what the service answers to each look, one after the other; the last one stays. */
const other = async (w: { now?: Holding[]; post?: () => Response; del?: () => Response; eth?: (method: string) => unknown }, look: (p: Page, asked: { method: string; params?: unknown[] }[]) => Promise<void>) => {
  const now = [...(w.now ?? [{}])], asked: { method: string; params?: unknown[] }[] = [], eth = w.eth && { request: async (a: { method: string; params?: unknown[] }) => { asked.push(a); const r = w.eth!(a.method); if (r instanceof Error) throw r; return r; } };
  const p = await open("/you#other-wallet", {}, { before: (win) => { (win as unknown as { ethereum?: object }).ethereum = eth; (globalThis as { ethereum?: object }).ethereum = eth; }, answer: (url, init) => {
    const u = new URL(url, "https://app.example.test"), how = init?.method ?? "GET"; if (u.pathname === "/api/tier") return Response.json(TIER); if (u.pathname !== "/api/holder") return null;
    if (how === "PATCH") return Response.json({ linked: null, reads: "login", proof: null, ...(now.length > 1 ? now.shift() : now[0]) }); if (how === "POST") return w.post?.() ?? Response.json({ ok: true }); if (how === "DELETE") return w.del?.() ?? Response.json({ ok: true }); return Response.json({ message: MESSAGE, nonce: "n-1" });
  } });
  try { await look(p, asked); } finally { Reflect.deleteProperty(globalThis, "ethereum"); await p.done(); }
};
const has = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`); }, hasNot = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(!p.text().includes(w), `"${w}" is in: ${p.text()}`); };
const asks = (p: Page) => p.sent.filter((x) => x.url.startsWith("/api/holder")).map((x) => x.method), messages = (p: Page) => p.sent.filter((x) => x.url.includes("holder=")).map((x) => x.url);
const said = (p: Page, role: "alert" | "status") => p.container.querySelector(`p.mny-told[role=${role}]`)?.textContent ?? null, pasted = (p: Page) => [...p.container.querySelectorAll<HTMLInputElement>("input")].at(-1)!.value;
const linked = (proof: ProofStanding, reads: string | null = "linked"): Holding => ({ linked: { address: COLD, at: 1 }, reads, proof }), named = async (p: Page, address = COLD) => { await p.write("Its address", address); await p.tap("Go on"); };

describe("why a linked wallet counts, or doesn't", () => {
  it("it counts: it proved it with its signature, and there is nothing to mend", () => other({ now: [linked("counting")] }, async (p) => { has(p, "This wallet counts for you. It proved it with a signature."); hasNot(p, "doesn't count", "another Merrymen account"); assert.equal(p.find("Sign once more") ?? p.find("Move it here"), null); }));
  it("nobody claims it: not yet, and one more signature mends it; nobody else is blamed", () => other({ now: [linked("unclaimed")] }, async (p) => { has(p, "it doesn't count yet. One more signature from it, and it does."); hasNot(p, "another Merrymen account"); await p.tap("Sign once more"); assert.deepEqual(messages(p), [`/api/holder?holder=${COLD}`], "a fresh message, for the same wallet"); }));
  it("another account has it: a fresh signature moves it here, and before that press it is said how often it can move and that it can always go back", () => other({ now: [linked("claimed-elsewhere")] }, async (p) => {
    // A rolling 24 hours from the last move, not a calendar day; and one that was tricked into moving is not locked out for a day.
    has(p, "right now it counts for another Merrymen account. A fresh signature from it moves it here.", "It can move once in 24 hours, and always back to the account it was with last"); hasNot(p, "once a day", "midnight", "Unlink it there"); await p.tap("Move it here"); assert.deepEqual(messages(p), [`/api/holder?holder=${COLD}`]); has(p, "signing moves it here");
  }));
  it("nobody could look: only what is known", () => other({ now: [linked(null, null)] }, async (p) => { has(p, "This wallet is linked. Nobody could say just now whether it counts."); hasNot(p, "counts for you", "doesn't count", "another Merrymen account"); }));
  it("each of them can be let go, and none speaks of a price", async () => { for (const s of ["counting", "unclaimed", "claimed-elsewhere", null] as const) await other({ now: [linked(s)] }, async (p) => { has(p, COLD.slice(0, 6)); assert.ok(p.find("Unlink it")); assert.doesNotMatch(p.text(), PRICE); }); });
});

describe("linking one", () => {
  it("the message is asked for a whole address, stands there whole, and names the wallet that has to sign it", () => other({}, async (p) => { await named(p, ` ${COLD.slice(0, 41)} `); assert.deepEqual(messages(p), [], "one letter short is no address"); await named(p, ` ${COLD} `); assert.deepEqual(messages(p), [`/api/holder?holder=${COLD}`]); await p.tap("The exact words"); assert.equal(p.container.querySelector(".mny-raw")!.textContent, MESSAGE); has(p, "Only this one can sign it"); assert.ok(p.text().replace(/\s/g, "").toLowerCase().includes(COLD), p.text()); }));
  it("a signature made anywhere else is taken without its blanks; a wallet that left another account for this one is told as that", () => other({ now: [{}, linked("counting")], post: () => Response.json({ moved: true }) }, async (p) => {
    await named(p); await p.tap("Sign with my wallet"); assert.equal(said(p, "status"), "No wallet extension found here — sign the message elsewhere and paste it below."); await p.write("Or paste its signature", " 0xpasted "); await p.tap("Count it"); assert.deepEqual(p.sent.find((x) => x.method === "POST")!.body, { holder: COLD, signature: "0xpasted", nonce: "n-1" }); assert.match(said(p, "status")!, /moved here from another merrymen account, where it no longer counts/); has(p, "This wallet counts for you.");
  }));
  it("a refusal keeps the message and the signature, in the service's own words, and nothing is taken as changed", () => other({ post: () => Response.json({ error: "That signature is not from this wallet." }, { status: 400 }) }, async (p) => { await named(p); await p.write("Or paste its signature", "0xwrong"); await p.tap("Count it"); assert.equal(said(p, "alert"), "That signature is not from this wallet."); has(p, "Sign this with your wallet."); assert.equal(pasted(p), "0xwrong"); assert.deepEqual(asks(p), ["PATCH", "GET", "POST"]); }));
  it("a wallet that says no is no fault, and any other failure says what to try; nothing is sent", async () => {
    let no: unknown = new Error("User rejected the request."); await other({ eth: (m) => (m === "personal_sign" ? no : [COLD]) }, async (p, asked) => { await named(p); await p.tap("Sign with my wallet"); assert.equal(said(p, "alert"), "That request was rejected in your wallet."); assert.deepEqual(asked, [{ method: "eth_requestAccounts" }, { method: "personal_sign", params: [MESSAGE, COLD] }]); no = new Error("unknown account"); await act(async () => { await new Promise((ok) => setTimeout(ok, 1200)); }); await p.tap("Sign with my wallet"); assert.match(said(p, "alert")!, /check it is set to the wallet you named, or paste a signature below/); assert.ok(!asks(p).includes("POST")); });
  });
  it("not now throws the message away, and the next try gets a new one", () => other({}, async (p) => { await named(p); await p.tap("Not now"); hasNot(p, "Sign this with your wallet."); await p.tap("Go on"); assert.equal(messages(p).length, 2); }));
  it("the words are copied exactly, and a browser that doesn't let it breaks nothing", () => other({}, async (p) => {
    const copied: string[] = [], give = (value: unknown) => { for (const n of new Set([navigator, p.dom.window.navigator])) Object.defineProperty(n, "clipboard", { configurable: true, value }); }; await named(p); await p.tap("The exact words"); give({ writeText: async (v: string) => { copied.push(v); } }); await p.tap("Copy the words"); assert.deepEqual(copied, [MESSAGE]); give(undefined); await p.tap("Copy the words"); has(p, "Sign this with your wallet.");
  }));
});

describe("letting it go", () => {
  it("what counts then comes from the look that follows, not from hope", () => other({ now: [linked("counting"), { linked: null, reads: "none", proof: null }] }, async (p) => { await p.tap("Unlink it"); assert.deepEqual(asks(p), ["PATCH", "DELETE", "PATCH"]); assert.match(said(p, "status")!, /^Unlinked\. The wallet you sign in with powers another merrymen account right now/); has(p, "A signature from it brings it back."); }));
  it("a refused one is none: it is still linked, and the reason is said", () => other({ now: [linked("counting")], del: () => Response.json({ error: "Try again in a minute." }, { status: 503 }) }, async (p) => { await p.tap("Unlink it"); assert.equal(said(p, "alert"), "Try again in a minute."); assert.deepEqual(asks(p), ["PATCH", "DELETE"]); has(p, "This wallet counts for you."); }));
  it("the wallet of the sign-in counts again", () => assert.equal(unlinkedNote("login"), "Unlinked. Your tier reads the wallet you sign in with again."));
  it("or none does, because that one counts for another account: said as it is, with what brings it back", () => {
    // It once said that the sign-in's wallet counts again while the hint above said that it powers another account.
    const t = unlinkedNote("none"); assert.doesNotMatch(t, /reads the wallet you sign in with again/); assert.match(t, /powers another merrymen account right now/); assert.match(t, /reads no wallet/); assert.match(t, /link it below with a signature from it/); assert.doesNotMatch(t, /once a day|24 hours/, "the account that signs in with it is never held to the limit");
  });
  it("or nobody could look: nothing is claimed. None of them speaks of a price", () => { assert.equal(unlinkedNote(null), "Unlinked."); for (const r of ["login", "none", "linked", null] as const) assert.doesNotMatch(unlinkedNote(r), PRICE); });
});
