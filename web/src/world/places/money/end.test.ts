/**
 * THE FOUR ENDS, PLAYED THROUGH: what each leaves behind is said before there is anything to press, each sends its own thing
 * and nothing of another, and none of them is done by an address, by a line that is opened, or by going away.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HASH, held, KEY, KEY_OWNER, signing } from "./stand-in-signing";
import { act } from "react";
import { BOX, GRANT, ME, settle, type Standing } from "./stand-in";
import { has, hasNot, nothing, OTHER, paper, signedGrant, when, writes, type Page, type Server } from "./stand-in-papers";
import { key, toldBy, wait } from "../../kit/test-hand";
import { CONSENT } from "./consents";

const at = "/grant#permission-security", WAYS = ["Stop", "End it on the chain", "Discard & start over", "Stop all of mine"], fours = (a: string) => a.slice(2).match(/.{4}/g)!;
const end = (s: Standing, look: (p: Page) => void | Promise<void>, o: Parameters<typeof paper>[2] = {}) => paper(s, look, { at, ...o });
/** A line of the four, by its name. */
const line = (words: string) => new RegExp(`^${words}`);
const ways = (p: Page) => [...p.container.querySelectorAll(".mw-row-t")].map((e) => e.textContent);
const hoops = (p: Page) => [...p.container.querySelectorAll(".mw-hoop")].map((e) => e.getAttribute("data-state"));
const HELD: Standing = { status: { exists: false, grant: undefined }, stopped: { figures: { book: "live", equityUsdg: 0, equityAt: 1 } } }, EMPTY: Standing = { equity: 0, status: { balances: { ethWei: "1200000000000000", cashUsdg: "0", vaultUsdg: "0" } } };
const none = () => { signing.funds = async () => ({ gasWei: 1_200_000_000_000_000n, usdg: 0, usdgUnits: 0n }); }, some = () => { signing.funds = async () => ({ gasWei: 1_200_000_000_000_000n, usdg: 11.4, usdgUnits: 11_400_000n }); }, blind = () => { signing.funds = async () => { throw new Error("no answer"); }; };

describe("the four ways", () => {
  it("stand there with their names, one question above them, and the way to the money", () => end({}, (p) => { has(p, "How should it end?", "Your money doesn't move, whichever you take."); assert.deepEqual(ways(p), WAYS); assert.equal(p.find("Take money out")?.getAttribute("href"), "/withdraw"); nothing(p); }));
  it("to open the page, or any line of it, sends nothing", async () => { for (const w of WAYS.slice(1)) await end({}, async (p) => { await p.tap(line(w)); await settle(6); nothing(p); }); });
  it("Stop goes to the rope and does nothing by itself", () => end({}, async (p) => { await p.tap(line("Stop")); assert.equal(p.dom.window.location.pathname + p.dom.window.location.hash, "/home#stop"); nothing(p); }));
  it("while the books are checked they are all there", () => end({ recovery: { state: "checking" } }, (p) => { assert.deepEqual(ways(p), WAYS); nothing(p); }));
  it("somebody stopped isn't stopped again", async () => end(HELD, (p) => { has(p, "Robin is stopped already."); assert.deepEqual(ways(p), WAYS.slice(1)); nothing(p); }, { browser: await signedGrant(), grant: null, as: KEY_OWNER, wallet: KEY_OWNER }));
  it("stopped, and in a browser that kept nothing: nothing to discard here", () => end(HELD, (p) => { assert.deepEqual(ways(p), ["End it on the chain", "Stop all of mine"]); nothing(p); }, { grant: null }));
  it("with no permission there is nothing to end, but all of a login can still be stopped", () => end({ status: { exists: false, grant: undefined }, equity: null }, (p) => { has(p, "There is nothing to end here."); assert.deepEqual(ways(p), ["Stop all of mine"]); nothing(p); }, { grant: null }));
  it("what nobody could read is not nothing", () => end({ failed: true }, (p) => { has(p, "I can't check your permission just now."); hasNot(p, "nothing to end"); assert.deepEqual(ways(p), ["Stop all of mine"]); nothing(p); }, { down: true }));
  it("nobody signed in is asked to sign in", () => end({ signedIn: false }, (p) => { has(p, "Sign in to see your permission."); assert.deepEqual(ways(p), []); nothing(p); }, { wallet: null }));
});

describe("ending it on the chain", () => {
  const go = line("End it on the chain"), tick = (p: Page) => p.tap(CONSENT.revoke);
  it("says what is dead then, what stays, how to come back, and what it costs", () => end({}, async (p) => { when(() => {}); await p.tap(go); has(p, "I stop first, at my next check.", "Every key I had for Robinhood Chain is dead then, and every copy of it.", "Your money stays, and so does your way to take it out.", "To come back you sign a new permission.", "Ending the old one costs a little ETH, also where Merrymen pays for my trades.", ...fours(BOX)); nothing(p); }));
  it("waits for the box, and for the bow", () => end({}, async (p) => { await p.tap(go); await p.tap("End it"); assert.match(toldBy(p.find("End it")!), /Tick the box first\./); nothing(p); await tick(p); await settle(6); nothing(p); }));
  it("Enter held down on the box draws nothing", () => end({}, async (p) => { await p.tap(go); const box = p.container.querySelector<HTMLInputElement>("input[type=checkbox]")!; for (let i = 0; i < 3; i++) for (const t of ["keydown", "keyup"] as const) await act(async () => { await key(p.dom, box, t, "Enter"); }); nothing(p); }));
  it("one bow: the stop, then the chain, each once, with the account it is about", () => end({}, async (p) => {
    await p.tap(go); await tick(p); const bow = p.find("End it")!; await p.tap("End it"); await act(async () => { bow.click(); bow.click(); }); await settle(10); assert.deepEqual(signing.did, ["stop", "end 4663"]);
    const w = writes(p); assert.equal(w.length, 1); assert.deepEqual([w[0]!.method, w[0]!.body], ["DELETE", { purpose: "permission-replacement", expectedTenant: ME, expectedAccount: BOX, expectedSession: GRANT.sessionKeyAddress }]);
    has(p, "It is ended on the chain.", "No old key for Robinhood Chain works any more, and no copy of one. Your money is where it was."); assert.deepEqual(hoops(p), ["done", "done"]); assert.equal(p.find("See it on the chain")?.getAttribute("href"), `https://robinhoodchain.blockscout.com/tx/${HASH}`); assert.ok(!p.find("End it")); assert.equal(p.find("Start again")?.getAttribute("href"), "/grant#renew");
  }));
  it("stopped and ended light up one after the other; nobody leaves meanwhile", async () => {
    const stop = held<Response>(), over = held<{ transactionHash: string; validNonceFrom: number }>(); when(() => { signing.end = async (_w, say) => { say("Waiting for the revocation receipt. Your wallet and recovery access are kept."); return over.wait; }; });
    await end({}, async (p) => {
      await p.tap(go); await tick(p); await p.tap("End it"); await settle(6); has(p, "Ending it.", "First I stop.", "Leave this page open."); hasNot(p, "It is ended"); assert.deepEqual(hoops(p), ["now", "todo"]); assert.ok(!p.find("Back"));
      await act(async () => { p.dom.window.history.back(); await new Promise((r) => setTimeout(r, 30)); }); has(p, "Ending it."); await act(async () => stop.go(Response.json({ ok: true }))); await settle(6); assert.deepEqual(hoops(p), ["done", "now"]); hasNot(p, "It is ended");
      await act(async () => over.go({ transactionHash: HASH, validNonceFrom: 2 })); await settle(6); assert.deepEqual(hoops(p), ["done", "done"]); has(p, "It is ended on the chain.");
    }, { stop: () => stop.wait });
  });
  it("a stop that got no answer doesn't keep the owner from the chain, and is not called one", () => end({}, async (p) => {
    await p.tap(go); await tick(p); await p.tap("End it"); await settle(10); assert.deepEqual(signing.did, ["stop", "end 4663"]); assert.deepEqual(hoops(p), ["failed", "done"]); has(p, "It is ended on the chain.", "The service stop was not confirmed:");
  }, { stop: () => new Response("{}", { status: 502 }) }));
  it("the chain says no: stopped, and the old key still works until it ends", async () => {
    when(() => { signing.end = async () => { throw new Error("The owner said no."); }; });
    await end({}, async (p) => { await p.tap(go); await tick(p); await p.tap("End it"); await settle(10); has(p, "It isn't ended on the chain.", "I'm stopped, but the old key would still work until it ends.", "The owner said no."); hasNot(p, "It is ended"); assert.deepEqual(hoops(p), ["done", "failed"]); await p.tap("End it"); await settle(10); assert.deepEqual(signing.did, ["stop", "end 4663", "stop", "end 4663"]); });
  });
  it("neither: then nobody says I'm stopped", async () => {
    when(() => { signing.end = async () => { throw new Error("The network is lost."); }; });
    await end({}, async (p) => { await p.tap(go); await tick(p); await p.tap("End it"); await settle(10); has(p, "It isn't ended on the chain.", "The network is lost."); hasNot(p, "I'm stopped", "It is ended"); assert.deepEqual(hoops(p), ["failed", "failed"]); }, { stop: () => new Response("{}", { status: 502 }) });
  });
  it("whose hand is missing is said, and nothing can be drawn", async () => {
    await end({}, async (p) => { await p.tap(go); has(p, "This money belongs to another sign-in.", ...fours(OTHER)); assert.ok(!p.find("End it")); nothing(p); }, { wallet: OTHER });
    await end({}, async (p) => { await p.tap(go); has(p, "Looking for your wallet in this browser."); assert.ok(!p.find("End it")); await wait(4100); has(p, "To end it I need the wallet it was made with."); nothing(p); }, { wallet: null, late: true });
    const other = { ...GRANT, binding: undefined, owner: OTHER }; await end({ status: { grant: other } }, async (p) => { await p.tap(go); assert.equal(p.find("Bring it here")?.getAttribute("href"), "/you#old-wallet"); assert.ok(!p.find("End it")); nothing(p); }, { grant: other });
  });
  it("somebody stopped can still end the old key, and is told that they are stopped", async () => end(HELD, async (p) => { await p.tap(go); has(p, "I'm stopped. My permission is still in this browser."); hasNot(p, "I stop first"); await tick(p); await p.tap("End it"); await settle(10); assert.deepEqual(signing.did, ["stop", "end 4663"]); has(p, "It is ended on the chain."); }, { browser: await signedGrant(), grant: null, as: KEY_OWNER, wallet: KEY_OWNER }));
  it("a browser that doesn't know the old permission says so", () => end(HELD, async (p) => { await p.tap(go); has(p, "The old permission isn't in this browser.", "It also ends by itself, on the day that stood in it."); assert.ok(!p.find("End it")); nothing(p); }, { grant: null }));
  it("no ETH is said, and no ETH read is not no ETH", async () => {
    when(() => { signing.funds = async () => ({ gasWei: 0n, usdg: 11.4, usdgUnits: 11_400_000n }); }); await end({}, async (p) => { await p.tap(go); has(p, "There is no ETH here yet."); });
    when(blind); await end({ status: { balances: null } }, async (p) => { await p.tap(go); hasNot(p, "ETH here"); });
  });
});

describe("discarding it", () => {
  const go = line("Discard & start over"), HOLDS = "This wallet still holds 11.40 USDG.", MOVES = "Discarding it here does NOT move the funds — they stay in the smart account and can only be reached with THIS wallet's owner key.", FORGETS = "Starting over forgets the signed key, and your account address does not change.";
  const sent = (p: Page) => writes(p).map((s) => [s.method, new URL(s.url, "https://app.example.test").pathname, s.body]);
  it("money inside: the way out comes first, and nothing is thrown away by going on", async () => { when(some); await end({}, async (p) => {
    await p.tap(go); has(p, "There is still money in here.", "Discarding doesn't move it."); assert.equal(p.find("Take it out first")?.getAttribute("href"), "/withdraw"); assert.ok(!p.find("Discard it")); await p.tap("Discard anyway");
    has(p, "I stop, and our service and this browser forget the permission.", "A copy of the old key would still work until it ends. End it on the chain is what stops those.", "Your account keeps its address.", "What I remember may be lost."); nothing(p);
  }); });
  it("a Perps wallet of this login goes with it: that is said before the bow, also where it could not be read, and to nobody who has none", async () => {
    for (const perpsWallet of ["held", "unread"]) { when(none); await end({ ...EMPTY, shell: { perpsWallet } }, async (p) => { await p.tap(go); has(p, "A Perps wallet of this login loses its permission too."); assert.ok(p.find("Discard it")); nothing(p); }); }
    when(none); await end({ ...EMPTY, shell: { perpsWallet: "none" } }, async (p) => { await p.tap(go); has(p, "I stop, and our service and this browser forget the permission."); hasNot(p, "Perps wallet"); });
  });
  it("coins are money too, also when no dollar lies there", async () => { when(none); await end({ equity: 4.2, status: { balances: { ethWei: "0", cashUsdg: "0", vaultUsdg: "0" } } }, async (p) => { await p.tap(go); has(p, "There is still money in here."); }); });
  it("what nobody could read may be money", async () => { when(blind); await end({ equity: null, status: { balances: null } }, async (p) => { await p.tap(go); has(p, "There may be money in here.", "I don't know just now, and that is not the same as nothing."); assert.ok(p.find("Take it out first")); nothing(p); }); });
  it("after the bow both questions stand there whole, and only a second yes sends it, once", async () => { when(some); await end({}, async (p) => {
    await p.tap(go); await p.tap("Discard anyway"); await p.tap("Discard it"); await settle(6); has(p, HOLDS, MOVES, "Discard anyway?"); nothing(p); await p.tap("Yes, go on"); await settle(6); has(p, FORGETS, "Start over anyway?"); hasNot(p, HOLDS); nothing(p);
    await p.tap("Yes, go on"); await settle(10); assert.deepEqual(sent(p), [["POST", "/api/grants/discard", { expectedTenant: ME }]]); assert.deepEqual(signing.did, ["discard"]); has(p, "It is discarded."); assert.equal(p.find("Start over")?.getAttribute("href"), "/create"); assert.equal(p.dom.window.localStorage.getItem("merrymen.grant.v1"), null);
  }); });
  it("no to either question keeps it", async () => { for (const yes of [0, 1]) { when(some); await end({}, async (p) => { await p.tap(go); await p.tap("Discard anyway"); await p.tap("Discard it"); await settle(6); for (let i = 0; i < yes; i++) { await p.tap("Yes, go on"); await settle(6); } await p.tap("No, keep it"); await settle(6); nothing(p); assert.ok(p.find("Discard it")); }); } });
  it("whoever goes away while it is asked said no", async () => { when(some); let kept: Page | null = null; await end({}, async (p) => { kept = p; await p.tap(go); await p.tap("Discard anyway"); await p.tap("Discard it"); await settle(6); has(p, "Discard anyway?"); await act(async () => { p.dom.window.location.hash = ""; }); }); await settle(6); nothing(kept!); });
  it("an empty account of this browser's own key: its key is what opens it, and one question less", async () => { const mine = { ...GRANT, binding: undefined, owner: KEY_OWNER, demoOwnerPrivateKey: KEY }; when(none); await end(EMPTY, async (p) => {
    await p.tap(go); has(p, "The next one gets another address. This account is opened by its recovery key alone, so keep that."); assert.equal(p.find("Keys")?.getAttribute("href"), "/you#keys"); nothing(p); await p.tap("Discard it"); await settle(10); assert.deepEqual(signing.did, ["discard"]); has(p, "It is discarded."); assert.equal(p.dom.window.localStorage.getItem("merrymen.grant.v1"), null);
  }, { hosted: false, wallet: null, browser: mine, kept: true, grant: { ...mine, demoOwnerPrivateKey: undefined } }); });
  it("the service says no: the reason whole, and it is still there", async () => { when(none); await end(EMPTY, async (p) => { await p.tap(go); await p.tap("Discard it"); await settle(6); await p.tap("Yes, go on"); await settle(10); has(p, "Perps would not stop, so nothing was discarded."); hasNot(p, "It is discarded."); assert.ok(p.find("Discard it")); }, { discard: () => Response.json({ error: "Perps would not stop, so nothing was discarded." }, { status: 503 }) }); });
  it("what the service adds about it is said", async () => { when(none); await end(EMPTY, async (p) => { await p.tap(go); await p.tap("Discard it"); await settle(6); await p.tap("Yes, go on"); await settle(10); has(p, "It is discarded.", "this Start over found no running agent"); }, { discard: () => Response.json({ ok: true, paperReset: "no-agent" }) }); });
});

describe("stopping all of mine", () => {
  const go = line("Stop all of mine");
  it("says what ends and what is lost, and whose login it is; one touch on the red board sends it once", () => end({}, async (p) => {
    await p.tap(go); has(p, "Spot, Perps and Solana for this login will stop managing positions.", "re-signing does not restore that memory", ...fours(ME)); nothing(p); await p.tap("Stop all now"); await settle(8);
    const w = writes(p); assert.equal(w.length, 1); assert.deepEqual([w[0]!.method, w[0]!.body], ["DELETE", { purpose: "delete-agent", expectedTenant: ME }]); has(p, "Stop request accepted for Spot, Perps and Solana."); assert.ok(!p.find("Stop all now"));
  }));
  it("going back from it sends nothing", () => end({}, async (p) => { await p.tap(go); await p.tap("Keep going"); await settle(4); nothing(p); assert.deepEqual(ways(p), WAYS); }));
  it("no answer is not a stop", () => end({}, async (p) => { await p.tap(go); await p.tap("Stop all now"); await settle(8); has(p, "did not confirm the stop"); hasNot(p, "Stop request accepted"); }, { all: () => new Response("{}", { status: 502 }) }));
});

it("no way sends what belongs to another", async () => {
  const kinds: Record<string, string[]> = {}, o: Server = {};
  when(none); await end(EMPTY, async (p) => { await p.tap(line("End it on the chain")); await p.tap(CONSENT.revoke); await p.tap("End it"); await settle(10); kinds.chain = [...signing.did]; }, o);
  when(none); await end(EMPTY, async (p) => { await p.tap(line("Discard & start over")); await p.tap("Discard it"); await settle(6); await p.tap("Yes, go on"); await settle(10); kinds.thrown = [...signing.did]; }, o);
  when(none); await end(EMPTY, async (p) => { await p.tap(line("Stop all of mine")); await p.tap("Stop all now"); await settle(8); kinds.all = [...signing.did]; }, o);
  assert.deepEqual(kinds, { chain: ["stop", "end 4663"], thrown: ["discard"], all: ["stop all"] });
});
