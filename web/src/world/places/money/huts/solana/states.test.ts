/**
 * THE SOLANA HUT IN EVERY STATE: what it says, what it sends, and above all what it never does. Not read is never nothing,
 * practice is never real, a price is only ever taken by the bow, and what was signed is only ever sent again as it was.
 */
// First of all: it puts the wallet made by hand where the real one would be loaded.
import { HOUR, json, NOW, open, signer, type Opening, type Page } from "../stand-in";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deferred } from "@/terminal/test-dom";
import { SOLANA_PRICE_MOVED, SOLANA_TOO_SMALL } from "../../../../logic/useSolanaDesk";
import { cashAccount, DUST, LIMITS, LIVE, OWNER, ownerDoes, PAPER, permission, REAL, SIG, solana, WSOL, type Room } from "./stand-in";

const hut = async (w: Room, look: (p: Page) => void | Promise<void>, o: Opening & { at?: string } = {}) => { const p = await open(o.at ?? "/solana", { ...o, server: solana(w, o.server) }); try { await look(p); } finally { await p.done(); } };
const has = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`); };
const hasNot = (p: Page, ...words: (string | RegExp)[]) => { for (const w of words) assert.ok(typeof w === "string" ? !p.text().includes(w) : !w.test(p.text()), `"${w}" is in: ${p.text()}`); };
const there = (p: Page, words: string) => assert.ok(p.find(words), `nothing to press called "${words}" in: ${p.text()}`), gone = (p: Page, words: string) => assert.equal(p.find(words), null, `"${words}" can still be pressed in: ${p.text()}`);
const deaf = (p: Page, words: string) => { const e = p.find(words); assert.ok(e, `nothing called "${words}" in: ${p.text()}`); return e.getAttribute("aria-disabled") === "true" || (e as HTMLButtonElement).disabled === true; };
type Sent = Record<string, unknown> & { intent: Record<string, unknown>; limits: Record<string, unknown>; strategy: Record<string, unknown> };
const bodies = (p: Page) => p.asks().map((a) => a.body as Sent), paths = (p: Page) => p.asks().map((a) => a.url.replace("/api/solana/", ""));
/** A sum in dollars or coins. */
const SUM = /\d[\d.,]* (USDG|SOL)\b/;

describe("what is in it", () => {
  it("practice money: both sums, how far it may go, and that nothing trades by itself", () => hut({}, (p) => { has(p, "Practice money", "I hold 981.42 USDG and 0.0987 SOL.", "It began with 1,000 USDG. Closed trades brought 1.24 USDG so far, before network fees and account rent.", "Its limits last until 18 January.", "It does not trade by itself."); there(p, "Get money out of Solana"); hasNot(p, /real money/i, "Its permission", "Add money"); }));
  it("real money says so on the door, and what is in it comes from the chain", () => hut({ mode: "live" }, (p) => { has(p, "Real money", "I hold 41.20 USDG and 0.0612 SOL."); hasNot(p, /practice/i, "981"); there(p, "Get money out of Solana"); }));
  it("nothing in it is said only when it was read", async () => {
    await hut({ paper: PAPER({ cashRaw: "0", positions: [] }) }, (p) => has(p, "There is nothing in it."));
    await hut({ mode: "live", live: LIVE({ balances: null, tradable: null }) }, (p) => { has(p, "I couldn't read what is in it. That is not zero."); hasNot(p, "There is nothing in it.", "If you never signed"); });
    await hut({ mode: "live", live: LIVE({ balances: null, tradable: null, session: null, ready: false }) }, (p) => has(p, "I couldn't read what is in it. That is not zero.", "If you never signed a permission here, there is no vault yet."));
  });
  it("an account that could not be read is not an empty one", async () => {
    await hut({ status: () => json({ error: "The account could not be read." }, 502) }, (p) => { has(p, "I couldn't read your Solana account.", "I can't tell yet"); hasNot(p, "There is nothing", "Practice money", "Real money", "Set up", SUM); there(p, "Look again"); });
    await hut({ status: () => json({ error: "Your Solana account was refreshed too often. Wait a moment." }, 429) }, (p) => { has(p, "refreshed too often"); hasNot(p, "There is nothing", SUM); });
    const slow = deferred<Response>(); await hut({ status: () => slow.promise }, (p) => { has(p, "One moment.", "I can't tell yet"); hasNot(p, "There is nothing", SUM); });
  });
  it("is read when somebody comes and when they ask, never by the clock", () => hut({}, async (p) => { const reads = () => p.sent.filter((s) => s.url.startsWith("/api/solana/status")).length; assert.equal(reads(), 1); await p.later(10 * 60_000); assert.equal(reads(), 1); await p.tap("Look again"); assert.equal(reads(), 2); }));
});

describe("buying and selling", () => {
  const ask = async (p: Page, much: string) => { await p.write("USDG to spend", much); await p.tap("What do I get?"); };
  it("asks what it would bring, says the least of it, and only the bow takes it", () => hut({}, async (p) => {
    await ask(p, "10"); assert.deepEqual(bodies(p).map((b) => b.action), ["preview"]); const first = bodies(p)[0]!; assert.deepEqual([first.mode, first.intent.mode, first.intent.amountRaw, first.intent.outputMint], ["paper", "paper", "10000000", WSOL]);
    has(p, "10 USDG for at least 0.00995 SOL.", "Good for 20 more seconds."); hasNot(p, /real money/i, "Written down");
    await p.draw("Buy SOL"); const second = bodies(p)[1]!; assert.deepEqual([second.action, second.intent.requestId, second.intent.minOutAmount], ["trade", first.intent.requestId, "9950000"], "exactly what was shown, for exactly that request"); assert.equal(bodies(p).length, 2); has(p, "It is written down.");
  }));
  it("Enter in the amount only asks, and an offer has no Enter at all", () => hut({}, async (p) => { await p.write("USDG to spend", "10"); const form = p.container.querySelector("form")!; form.requestSubmit(); await p.settle(); assert.deepEqual(bodies(p).map((b) => b.action), ["preview"]); assert.equal(p.container.querySelector("form"), null); }));
  it("a price that ran out can't be taken any more", () => hut({}, async (p) => { await ask(p, "10"); await p.later(21_000); has(p, "That price ran out."); assert.equal(p.container.querySelector(".mw-bow"), null, "no bow is left"); assert.equal(bodies(p).length, 1); await p.tap("Ask again"); assert.deepEqual(bodies(p).map((b) => b.action), ["preview", "preview"]); has(p, "10 USDG for at least 0.00995 SOL."); }));
  it("a price that moved is asked about anew, with both numbers, and nothing was sent", () => {
    let n = 0; return hut({}, async (p) => {
      const intent = p.server["POST /api/solana/intent"]!; p.server["POST /api/solana/intent"] = (a) => (a.body!.action === "trade" && n++ === 0 ? json({ error: SOLANA_PRICE_MOVED, freshMinOutAmount: "9810000" }, 409) : intent(a));
      await ask(p, "10"); await p.draw("Buy SOL"); has(p, "The price moved, so nothing was sent.", "Now it is 10 USDG for at least 0.00981 SOL. Before, it was at least 0.00995 SOL."); hasNot(p, "It is written down."); assert.equal(bodies(p).length, 2);
      await p.later(1_000); await p.draw("Take the new price"); const [, was, now] = bodies(p); assert.deepEqual([now!.intent.minOutAmount, now!.intent.requestId], ["9810000", was!.intent.requestId]); assert.equal(bodies(p).length, 3); has(p, "It is written down.");
    });
  });
  it("after a lost answer the same trade is asked for again, never a second one", () => {
    let n = 0; return hut({}, async (p) => {
      const intent = p.server["POST /api/solana/intent"]!; p.server["POST /api/solana/intent"] = (a) => { if (a.body!.action === "trade" && n++ === 0) throw new TypeError("Failed to fetch"); return intent(a); };
      await ask(p, "10"); await p.draw("Buy SOL"); has(p, "Saying yes again asks for this same trade, never for a second one."); hasNot(p, "It is written down."); await p.later(3_000); assert.equal(bodies(p).length, 2, "nothing is sent again by itself");
      await p.draw("Buy SOL"); const [, one, two] = bodies(p); assert.deepEqual(two!.intent, one!.intent); has(p, "It is written down.");
    });
  });
  it("real money says so right above the bow, and sent is not bought", () => hut({ mode: "live" }, async (p) => { await ask(p, "10"); has(p, "This is real money."); assert.equal(bodies(p)[0]!.mode, "live"); await p.draw("Buy SOL"); has(p, "It is on its way. Sent is not bought yet."); hasNot(p, "The chain has settled it.", /\bbought\b(?! yet)/i); }));
  it("a sum can be touched: it fills in all of it and sends nothing", () => hut({}, async (p) => { await p.tap("Sell all of it: 0.0987 SOL"); assert.equal(p.container.querySelector<HTMLInputElement>(".hut-amount input")!.value, "0.0987"); assert.equal(p.asks().length, 0); }));
  it("where it may not buy it still sells", () => hut({ mode: "live", live: LIVE({ ready: false, blockers: ["Buying is paused after the drawdown limit."] }) }, async (p) => { has(p, "Buying is paused after the drawdown limit."); assert.equal(deaf(p, "What do I get?"), true); await p.tap("Sell all of it: 0.0612 SOL"); assert.equal(deaf(p, "What do I get?"), false); await p.tap("What do I get?"); assert.equal(bodies(p)[0]!.intent.inputMint, WSOL); }));
  it("without limits, or when they ended, nothing is even asked", async () => {
    await hut({ limits: { ...LIMITS, expiresAtMs: NOW - HOUR } }, (p) => { has(p, "Its limits ended at", "I trade again once you renew them. The same limits, seven more days."); gone(p, "What do I get?"); there(p, "Renew for 7 days"); });
  });
});

describe("its limits", () => {
  it("are sent as they stand there, against what was read, and never with a yes nobody gave", () => hut({}, async (p) => {
    gone(p, "Keep these limits"); await p.tap(/^10 USDG$/); await p.write("Another amount", "25"); assert.equal(p.asks().length, 0, "typing keeps nothing"); await p.tap("Keep these limits");
    const b = bodies(p)[0]!; assert.deepEqual([paths(p)[0], b.mode, b.revision, b.liveConsent, b.limits.perTradeUsdg, b.limits.dailyUsdg], ["settings", "paper", 4, false, "25000000", "50000000"]); assert.equal(p.asks().length, 1);
  }, { at: "/solana#limits" }));
  it("say nothing of real money to somebody it isn't open for", () => hut({}, (p) => { hasNot(p, /real money/i, "I authorize", "Live limits"); }, { at: "/solana#limits" }));
  it("the box for real money is never ticked for anybody, and nothing is kept without it", () => hut({ onList: true, limits: { ...LIMITS, dailyUsdg: "25000000" } }, async (p) => {
    await p.tap(/^Real money/); const box = p.container.querySelector<HTMLInputElement>("input[type=checkbox]")!; assert.equal(box.checked, false); has(p, "I authorize real Solana trades within these limits after registering the permission with my wallet."); assert.equal(deaf(p, "Keep this"), true); await p.tap("Keep this"); assert.equal(p.asks().length, 0); has(p, "Tick the box first.");
    await p.tap(/^I authorize real Solana trades/); await p.tap("Keep this"); const b = bodies(p)[0]!; assert.deepEqual([b.mode, b.liveConsent], ["live", true]);
  }, { at: "/solana#limits" }));
  it("more than this place allows is not even sent, and the reason stands there", () => hut({ onList: true }, async (p) => { await p.tap(/^Real money/); await p.tap(/^I authorize real Solana trades/); await p.tap("Keep this"); assert.equal(p.asks().length, 0); assert.match(p.container.querySelector("[role=alert]")!.textContent!, /25 USDG/); }, { at: "/solana#limits" }));
  it("an account that trades real money is asked for its yes again every time", () => hut({ mode: "live" }, (p) => { assert.equal(p.container.querySelector<HTMLInputElement>("input[type=checkbox]")!.checked, false); }, { at: "/solana#limits" }));
});

describe("the permission for real money", () => {
  const at = "/solana#permission", none = LIVE({ ready: false, session: null, blockers: ["Register a trading permission with your wallet before live trading."] });
  it("is read before it is signed: preparing opens no wallet", () => hut({ mode: "live", live: none }, async (p) => { has(p, "It can't trade with real money yet."); await p.tap("Prepare the permission"); assert.deepEqual(paths(p), ["setup"]); has(p, "Read this before you sign.", "Nothing has been signed yet. Sign within about 45 seconds, or start again.", "At most 10 USDG in a trade and 25 USDG in 24 hours."); assert.deepEqual(signer.asked, []); there(p, "Sign it with my wallet"); }, { at }));
  it("one that says something else than the page is refused before the wallet is asked", () => hut({ mode: "live", live: none }, async (p) => { await p.tap("Prepare the permission"); has(p, "The prepared permission does not match the saved limits shown on this page. Nothing was signed."); gone(p, "Sign it with my wallet"); assert.deepEqual(signer.asked, []); assert.equal(p.asks().length, 1); }, { at, server: { "POST /api/solana/setup": ({ body }) => permission(body, REAL, true) } }));
  it("is thrown away when it was not signed in time", () => hut({ mode: "live", live: none }, async (p) => { await p.tap("Prepare the permission"); await p.later(46_000); gone(p, "Sign it with my wallet"); has(p, "The prepared permission was not signed in time, so it was thrown away. Nothing was signed."); assert.deepEqual(signer.asked, []); }, { at }));
  it("is signed once, and only the same signature is ever sent again, also from another page of the hut", () => hut({ mode: "live", live: none }, async (p) => {
    await p.tap("Prepare the permission"); await p.draw("Sign it with my wallet"); assert.deepEqual(signer.asked, ["sign"]); has(p, "Signed. It waits for the chain."); hasNot(p, "It may trade with real money.");
    await p.go("#trades"); await p.go("#permission"); has(p, "Signed. It waits for the chain."); await p.tap("Go on with it"); assert.deepEqual(signer.asked, ["sign"]); const sent = bodies(p).filter((b) => b.stage === "submit"); assert.equal(sent.length, 2); assert.equal(sent[0]!.signedTransactionBase64, sent[1]!.signedTransactionBase64);
  }, { at }));
  it("a wallet that says no signed nothing, and nothing is sent", () => hut({ mode: "live", live: none }, async (p) => { await p.tap("Prepare the permission"); signer.sign = async () => { throw new Error("The wallet did not sign."); }; await p.draw("Sign it with my wallet"); has(p, "The wallet did not sign."); hasNot(p, "Signed. It waits"); there(p, "Sign it with my wallet"); assert.deepEqual(paths(p), ["setup"]); }, { at }));
  it("is no page for practice money", () => hut({}, (p) => { has(p, "I hold 981.42 USDG"); hasNot(p, /permission/i); }, { at }));
});

describe("getting money out", () => {
  const at = "/solana#out";
  it("what was only ever practice says so", () => hut({}, (p) => { has(p, "There is nothing real to take out.", "All of it is practice money."); gone(p, "Take it out"); }, { at }));
  it("what was prepared must be what was asked for, or the wallet is never opened", () => hut({ mode: "live" }, async (p) => {
    await p.write("How much USDG", "41.2"); await p.tap("Take it out"); assert.deepEqual([bodies(p)[0]!.stage, bodies(p)[0]!.action, bodies(p)[0]!.amountRaw], ["prepare", "withdraw", "41200000"]); gone(p, "Sign it with my wallet"); assert.ok(p.container.querySelector("[role=alert]")); assert.deepEqual(signer.asked, []); assert.equal(p.asks().length, 1);
  }, { at, server: { "POST /api/solana/owner": () => ownerDoes({ action: "withdraw-sol", amountRaw: "41200000" }) } }));
  it("SOL: signed once, sent again as it was, through only when it is final", () => {
    let last = "pending"; return hut({ mode: "live" }, async (p) => {
      await p.tap("SOL"); await p.write("How much SOL", "0.001"); await p.tap("Take it out"); await p.draw("Sign it with my wallet"); assert.deepEqual(signer.asked, ["sign"]); has(p, "It is on its way. Sent is not out yet."); hasNot(p, "It is through.");
      last = "finalized"; await p.tap("Look what became of it"); assert.deepEqual(signer.asked, ["sign"]); const sent = bodies(p).filter((b) => b.stage === "submit"); assert.equal(sent.length, 2); assert.equal(sent[0]!.signedTransactionBase64, sent[1]!.signedTransactionBase64); has(p, "It is through. The chain has settled it.");
    }, { at, server: { "POST /api/solana/owner": ({ body }) => (body!.stage === "prepare" ? ownerDoes(body) : json({ result: { signature: SIG, status: last } })) } });
  });
  it("is open when buying is closed, off the list, and in an account that went back to practice", async () => {
    for (const w of [{ mode: "live", live: LIVE({ ready: false, blockers: ["Buying is closed for this account."] }) }, { mode: "live", onList: false }, { mode: "paper", live: LIVE({ ready: false }) }] as Room[]) await hut(w, async (p) => { await p.write("How much USDG", "1"); assert.equal(deaf(p, "Take it out"), false); assert.equal(deaf(p, "Revoke all of it"), false); }, { at });
  });
  it("is open where the amounts can't be read, and says that they aren't zero", () => hut({ mode: "live", live: LIVE({ balances: null, tradable: null }) }, async (p) => { has(p, "I couldn't read what is in it. That is not zero. You can still take out what you know is there."); await p.write("How much USDG", "5"); assert.equal(deaf(p, "Take it out"), false); }, { at }));
  it("taking back the permission is never held up by a withdrawal that is on its way", () => hut({ mode: "live", live: LIVE({ ownerTransaction: { kind: "withdraw", signature: SIG, status: "pending", createdAtMs: NOW - 60_000 } }) }, async (p) => { await p.write("How much USDG", "1"); assert.equal(deaf(p, "Take it out"), true); assert.equal(deaf(p, "Revoke all of it"), false); await p.tap("Revoke all of it"); assert.deepEqual(bodies(p).map((b) => b.action), ["revoke"]); has(p, "Read this before you sign."); assert.deepEqual(signer.asked, []); }, { at }));
});

describe("a coin nobody buys", () => {
  const lot = { mint: DUST, amountRaw: "12000000", decimals: 6 }, w = { paper: PAPER({ positions: [lot] }) }, no = { "POST /api/solana/intent": () => json({ error: SOLANA_TOO_SMALL }, 400) };
  it("is written off only after the market was asked, and after a question that says it can't be undone", () => hut(w, async (p) => {
    gone(p, "Write it off"); await p.tap("Can it be sold?"); assert.deepEqual(bodies(p).map((b) => b.action), ["preview"]); has(p, "Nobody buys all of it back"); await p.tap("Write it off"); has(p, "Write off all of it?", "This can't be undone."); assert.equal(p.asks().length, 1);
    await p.tap("Keep it"); assert.equal(p.asks().length, 1); await p.tap("Can it be sold?"); await p.tap("Write it off"); await p.tap("Write it off at zero"); assert.deepEqual(paths(p), ["intent", "intent", "paper/write-off"]); assert.equal(bodies(p)[2]!.mint, DUST);
  }, { server: no }));
  it("one that somebody buys is not written off", () => hut(w, async (p) => { await p.tap("Can it be sold?"); has(p, "A route still buys this whole lot back"); gone(p, "Write it off"); }));
});

describe("trading by itself", () => {
  const at = "/solana#auto", s = { enabled: true, targetSolBps: 5000, rebalanceBps: 500, tradeUsdgRaw: "1000000", intervalSeconds: 60 };
  it("starts with a bow and nothing else", () => hut({}, async (p) => { has(p, "Shall it trade by itself?"); await p.later(60_000); assert.equal(p.asks().length, 0); await p.draw("Trade by itself"); assert.deepEqual(paths(p), ["strategy"]); assert.equal(bodies(p)[0]!.strategy.enabled, true); assert.equal(p.asks().length, 1); }, { at }));
  it("kept is not running: without its worker it should, and doesn't", async () => { await hut({ strategy: s }, (p) => { has(p, "It should keep 50% in SOL.", "so right now nobody trades"); hasNot(p, "It keeps 50% in SOL, by itself.", "is running"); }, { at }); await hut({ strategy: s, worker: true }, (p) => { has(p, "It keeps 50% in SOL, by itself.", "The Solana worker is running."); hasNot(p, "nobody trades"); }, { at }); await hut({ strategy: s }, (p) => { has(p, "It should trade by itself, but the Solana worker is not there right now."); hasNot(p, "It trades by itself."); }); });
  it("stops with one touch", () => hut({ strategy: s, worker: true }, async (p) => { await p.tap("Stop trading by itself"); assert.equal(bodies(p)[0]!.strategy.enabled, false); assert.equal(p.asks().length, 1); }, { at }));
});

describe("who it is", () => {
  const two = (loginHasAccount: boolean): Room => ({ status: () => json({ error: "Your Merrymen sign-in and your wallet sign-in are different logins.", signIn: { problem: "mismatch", account: { provider: "twitter", handle: "robin" }, loginHasAccount } }, 403) });
  it("signed out: how to sign in, and nothing about any money", () => { signer.set({ authenticated: false, did: null, address: null, login: null }); return hut({}, (p) => { has(p, "Solana is a hut of its own.", "Sign in with the same account you use for Robinhood Chain."); hasNot(p, SUM, "There is nothing"); assert.equal(p.asks().length, 0); }, { signedIn: false }); });
  it("two different sign-ins are both named, and nothing switches by itself", () => { signer.set({ login: "email" }); return hut(two(true), async (p) => { has(p, "Two different sign-ins.", "X (@robin)", "email", "Using the wallet sign-in opens the Merrymen account of email, everywhere on the site."); await p.later(5 * 60_000); assert.deepEqual(signer.asked, []); assert.equal(p.asks().length, 0); await p.tap("Sign in with X"); assert.deepEqual(signer.asked, ["signOut"]); }); });
  it("says before the press when the other one would start empty", () => { signer.set({ login: "email" }); return hut(two(false), (p) => has(p, "Using the wallet sign-in starts a new, empty Merrymen account for email. The account you're signed in to now stays as it is.")); });
  it("another wallet than the proven one signs nothing", () => { signer.set({ address: "11111111111111111111111111111112" }); return hut({ mode: "live", live: LIVE({ ready: false, session: null, blockers: ["Register a trading permission with your wallet before live trading."] }) }, (p) => { assert.equal(deaf(p, "Prepare the permission"), true); }, { at: "/solana#permission" }); });
});

describe("the first time", () => {
  it("one bow does all of it, in its order, and practice money is all it starts with", () => hut({ none: true }, async (p) => {
    has(p, "A Solana hut of your own?", "You approve one signature, to prove that it is yours"); hasNot(p, "I hold"); assert.equal(p.asks().length, 0); await p.later(60_000); assert.deepEqual([p.asks().length, signer.asked.length], [0, 0]);
    let made = 0; const bound = { tenant: "t", did: "did:privy:t", chain: "solana", owner: OWNER, requestedMode: "paper", limits: null, strategy: null, revision: 1 };
    Object.assign(p.server, { "GET /api/solana/bind": () => json({ nonce: "n1", message: "prove it" }), "POST /api/solana/bind": () => json({ binding: bound }), "POST /api/solana/settings": () => json({ binding: { ...bound, limits: LIMITS, revision: 2 } }), "POST /api/solana/paper": () => { made++; return json({ paper: PAPER() }); } });
    await p.draw("Set up my account"); assert.deepEqual(paths(p), ["bind", "settings", "paper"]); assert.deepEqual(signer.asked, ["signBinding"], "one signature, and it is no transaction"); assert.equal(made, 1); assert.deepEqual([bodies(p)[1]!.mode, bodies(p)[1]!.liveConsent], ["paper", false]);
  }));
  it("a stone turns green when the server has answered its step, and not before", () => hut({ none: true }, async (p) => {
    const bound = { tenant: "t", did: "did:privy:t", chain: "solana", owner: OWNER, requestedMode: "paper", limits: null, strategy: null, revision: 1 }, bind = deferred<Response>(), limits = deferred<Response>(), paper = deferred<Response>();
    Object.assign(p.server, { "GET /api/solana/bind": () => json({ nonce: "n1", message: "prove it" }), "POST /api/solana/bind": () => bind.promise, "POST /api/solana/settings": () => limits.promise, "POST /api/solana/paper": () => paper.promise });
    const stones = () => [...p.container.querySelectorAll<HTMLElement>(".mw-stone")].map((e) => e.dataset.state === "done"), next = () => p.container.querySelector(".mw-stone-at .mw-stone-b")!.textContent;
    await p.draw("Set up my account"); assert.deepEqual([stones(), next()], [[true, false, false, false], "Your signature"]);
    bind.resolve(json({ binding: bound })); await p.settle(); assert.deepEqual([stones(), next()], [[true, true, false, false], "Limits"]);
    limits.resolve(json({ binding: { ...bound, limits: LIMITS, revision: 2 } })); await p.settle(); assert.deepEqual([stones(), next()], [[true, true, true, false], "1,000 practice USDG"]);
    paper.resolve(json({ error: "The portfolio could not be opened." }, 400)); await p.settle(); assert.deepEqual(stones(), [true, false, false, false], "what is there is what the account says when it is read again"); has(p, "The portfolio could not be opened.");
  }));
});

describe("what never happens by itself", () => {
  it("no address sends or signs anything, with practice money or real money", async () => { for (const w of [{}, { mode: "live" }, { none: true }] as Room[]) for (const h of ["", "#limits", "#auto", "#trades", "#out", "#permission", "#deposit", "#key", "#solana-trade", "#nothing-like-that"]) await hut(w, async (p) => { await p.later(30_000); assert.deepEqual([p.asks(), signer.asked], [[], []], h); }, { at: `/solana${h}` }); });
  it("an address to send money to is only shown where the page worked out the same one itself", async () => {
    const at = "/solana#deposit", mine = await cashAccount();
    await hut({ mode: "live", live: LIVE({ cashTokenAccount: mine }) }, (p) => { has(p, "Send USDG on Solana to this address."); hasNot(p, "There is no address"); }, { at });
    await hut({ mode: "live", live: LIVE({ cashTokenAccount: DUST }) }, (p) => { has(p, "There is no address to send to yet."); hasNot(p, "Send USDG on Solana", "4kXq"); }, { at });
    await hut({ mode: "live", live: LIVE({ cashTokenAccount: mine, ready: false }) }, (p) => { has(p, "Buying is paused for this account, so no deposit address is shown"); hasNot(p, "Send USDG on Solana", mine.slice(0, 4)); }, { at });
  });
});
