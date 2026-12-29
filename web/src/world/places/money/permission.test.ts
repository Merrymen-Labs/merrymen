/**
 * THE PERMISSION, PLAYED THROUGH: what stands there for whom, what is said before anything is signed, in which order it is
 * signed, and what still holds when it breaks. Above all what never happens: nothing is signed by opening a page.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { held, KEY, KEY_OWNER, signing } from "./stand-in-signing";
import { act } from "react";
import { BOX, GRANT, ME, NOW, settle, type Standing } from "./stand-in";
import { has, hasNot, nothing, OTHER, paper, sec, signedGrant, when, writes, type Page, type Server } from "./stand-in-papers";
import { key, toldBy, wait } from "../../kit/test-hand";
import { GRANT_V4_ADAPTER, WALL_TOO_WIDE } from "@merrymen/core";
import { CONSENT } from "./consents";
import { MONEY } from "./words";

const tick = (p: Page, words: string = CONSENT.renew) => p.tap(words), NEXT = "/grant#renew", at = { at: NEXT };

describe("what stands there", () => {
  it("the numbers and the end, what the account refuses and what our software counts, never as one", () => paper({}, (p) => {
    has(p, "I may spend $10 on one buy and $50 in a day, until 23 January.", "The account itself says no", "to more than $10 on one buy", "Our software counts the rest", "At most 24 trades in 24 hours.", "once I'm 5% below my best I buy nothing more"); assert.ok(p.find("Renew it")); assert.ok(p.find("Edit signed limits")); nothing(p);
  }));
  it("what is on the list is one touch away, with the key and the network", () => paper({}, async (p) => { hasNot(p, "Every stock coin we know."); await p.tap("What is on the list"); has(p, "Every stock coin we know.", "Taking money out is not on it.", "The key I trade with", "Signed for Robinhood Chain."); }));
  it("the contract for Uniswap v4 that was sealed stands there whole; and what renewing would do about it is said, also where it can do nothing", async () => {
    const sealed = "0x0000000000000000000000000000000000000abc", v4 = { ...GRANT, grantFeatures: [...(GRANT.grantFeatures ?? []), GRANT_V4_ADAPTER], v4AdapterAddress: sealed }, list = (more: object, settings: object, words: string[], not: string[] = []) => paper({ status: { grant: { ...GRANT, ...more } } }, async (p) => { await p.tap("What is on the list"); has(p, ...words); hasNot(p, ...not); nothing(p); }, { grant: { ...GRANT, ...more }, settings });
    await list(v4, { v4AdapterAddress: sealed }, ["Uniswap v4, through a contract made for it. I check that it exists before I use it.", "The contract for Uniswap v4", ...sealed.slice(2).match(/.{4}/g)!], ["Settings names another contract"]);
    await list(v4, { v4AdapterAddress: OTHER }, ["Settings names another contract for Uniswap v4 by now. Renewing takes that one. Check first that it is the one you mean."]);
    await list({}, { v4AdapterAddress: OTHER }, ["it is not in this permission yet. Renewing adds it."]);
    await list({}, {}, ["Uniswap v4 is not on it. Renewing adds it only once Settings names a contract for it."]);
  });
  it("one that doesn't hold says what is wrong with it, and its numbers only as the last ones", async () => {
    for (const [rule, words, href] of [["expired", "My permission has ended", null], ["dead-policy", "I need a new permission.", null], ["grant-too-wide", "My permission covers too much.", null], ["wrong-chain", "My permission is for another network.", "/grant?chain=4663#resign"]] as const) await paper(rule === "expired" ? { status: { grant: { ...GRANT, expiresAt: sec(NOW) - 3600 } } } : { rule }, (p) => { has(p, rule === "expired" ? "My permission ended on" : words, "This is what you signed last: I may spend $10 on one buy"); const renew = p.find("Renew it"); assert.ok(renew, rule); if (href) assert.equal(renew.getAttribute("href"), href); hasNot(p, "in the last 24 hours"); nothing(p); });
  });
  it("just signed: nobody is asked to sign again, and whoever comes by an old address is told what that would cost", async () => {
    const s: Standing = { rule: "not-armed", status: { grant: { ...GRANT, grantedAt: sec(NOW) - 60 } } }; await paper(s, (p) => { has(p, "Being picked up. Don't sign again."); assert.ok(!p.find("Renew it")); assert.ok(!p.find("Edit signed limits")); nothing(p); });
    await paper(s, (p) => { has(p, "The last one is still being picked up. Signing again ends it and costs another fee."); nothing(p); }, { at: "/grant#resign" });
  });
  it("what is ours to fix offers no signature", () => paper({ rule: "no-executor" }, (p) => { has(p, "That is Merrymen's to fix."); assert.ok(!p.find("Renew it")); nothing(p); }));
  it("while the books are checked there is nothing to sign, wherever the address points", async () => { for (const where of ["/grant", "/grant#resign", "/grant#renew", "/grant#limits"]) await paper({ recovery: { state: "checking" } }, (p) => { has(p, "Nothing to sign while the books are checked."); assert.ok(!p.find("Renew it")); assert.ok(!p.find("Sign it")); assert.ok(!p.find("Edit signed limits")); assert.equal(p.container.querySelectorAll("input").length, 0); nothing(p); }, { at: where }); });
  it("a part nobody read is a dash", () => paper({ status: { grant: { smartAccount: BOX, owner: ME, chainId: 4663 } } }, (p) => { has(p, "I may spend – on one buy and – in a day, until –."); hasNot(p, "$0", "NaN", "undefined", "1970"); }, { grant: { smartAccount: BOX, owner: ME, chainId: 4663, caps: {} } }));
  it("stopped, and no permission here any more: how to start again, and the way to the money", () => paper({ status: { exists: false, grant: undefined }, stopped: { figures: { book: "live", equityUsdg: 21.4, equityAt: 1 } } }, (p) => { has(p, "Robin is stopped, and there is no permission here any more."); assert.equal(p.find(MONEY.startAgain)?.getAttribute("href"), "/home#start"); assert.equal(p.find("Take money out")?.getAttribute("href"), "/withdraw"); assert.ok(!p.find("Sign it")); nothing(p); }, { grant: null }));
  it("nobody signed in, nobody met yet, and nothing read are three different things", async () => {
    await paper({ signedIn: false }, (p) => { has(p, "Sign in to see your permission."); hasNot(p, "no permission yet", "$"); }, { wallet: null });
    await paper({ status: { exists: false, grant: undefined }, equity: null }, (p) => { has(p, "There is no permission yet. Meet yours first."); assert.ok(!p.find("Sign it")); }, { grant: null });
    await paper({ failed: true }, async (p) => { has(p, "I can't check your permission just now. That is our read, not your money."); hasNot(p, "no permission"); assert.equal(p.find("Take money out")?.getAttribute("href"), "/withdraw"); nothing(p); }, { down: true });
  });
  it("signed here, and not at our service yet: it is finished where it was begun, wherever this page was opened, and never ended and signed anew", async () => {
    const own = await signedGrant();
    for (const at of ["/grant", "/grant#resign", "/grant?chain=4663#resign", "/grant#renew", "/limits"]) await paper({ status: { exists: false, grant: undefined }, equity: null }, (p) => {
      has(p, "You began one here before.", "Finish it, and nothing has to be made twice."); hasNot(p, "There is no permission yet", "Meet yours first", "First I stop"); assert.equal(p.find("Finish it")?.getAttribute("href"), "/create", at); assert.equal(p.find("Take money out")?.getAttribute("href"), "/withdraw"); assert.ok(!p.find("Sign it")); assert.ok(!p.find("Renew it")); nothing(p);
    }, { as: KEY_OWNER, browser: own, grant: null, at });
  });
  // Two windows side by side: this one never sleeps, so nothing but the frame notices that somebody else signed in.
  it("whoever signs in next in the same browser never reads the former one's permission, account or end", async () => {
    const theirs = { ...GRANT, smartAccount: `0x${"4d".repeat(20)}`, owner: OTHER, caps: { ...GRANT.caps, perTradeUsdg: 25, dailyUsdg: 200 } }, o: Server & { at?: string } = {}, mine = BOX.slice(2).match(/.{4}/g)!;
    for (const at of ["/grant", "/grant#renew", "/you#keys", "/grant#permission-security"]) {
      o.at = at; o.as = undefined; o.grant = GRANT;
      await paper({}, async (p) => {
        const before = p.text(); o.as = OTHER; o.grant = theirs; await p.become({ reading: true }); await p.become({ as: OTHER, status: { grant: theirs } }); await settle(8);
        const after = p.text(); if (at === "/grant") { assert.match(before, /\$10 on one buy and \$50 in a day/); has(p, "I may spend $25 on one buy and $200 in a day"); }
        assert.ok(!mine.every((four) => after.includes(four)), `${at} still names the former account: ${after}`); hasNot(p, "$10 on one buy"); nothing(p);
      }, o);
    }
  });
  it("coins that are in the basket and not on the list are named, and what is only watched as that", () => paper({}, (p) => { has(p, "WISP: in your basket, but not on this list. I don't buy what I couldn't sell again. Renewing adds it."); }, { settings: { customTokens: [{ address: "0x77aa000000000000000000000000000000000077", symbol: "WISP", decimals: 18, enabled: true }], basketSymbols: ["WISP"] } }));
});

describe("nothing is signed", () => {
  it("by opening it, by an address, by touching a number or a set, or by the box alone", async () => { for (const where of ["/grant", "/grant#resign", "/grant?chain=4663#resign", "/limits", NEXT, "/grant#limits"]) await paper({}, async (p) => {
    if (!p.find(CONSENT.renew)) return nothing(p); await p.tap(/^The most on one buy:/); await p.tap("$25"); if (!p.find(/^\$50 and \$500/)) await p.tap("Edit signed limits"); await p.tap(/^\$50 and \$500/); await tick(p); nothing(p); assert.equal(p.dom.window.localStorage.getItem("merrymen.grant.v1"), null);
  }, { at: where }); });
  it("without the box, and it says so", () => paper({}, async (p) => { await p.tap("Sign it"); nothing(p); assert.match(toldBy(p.find("Sign it")!), /Tick the box first\./); assert.ok(p.text().includes(CONSENT.renew)); }, at));
  it("with a number that cannot be signed", () => paper({}, async (p) => { await tick(p); await p.tap(/^The most on one buy:/); await p.write("Another amount", "0"); await p.tap("Sign it"); nothing(p); assert.match(toldBy(p.find("Sign it")!), /One of the numbers can't be signed like this\./); }, at));
  it("by Enter in a field", () => paper({}, async (p) => { await tick(p); await p.tap(/^The most on one buy:/); await p.write("Another amount", "12"); for (const t of ["keydown", "keyup"] as const) await act(async () => { await key(p.dom, p.container.querySelector<HTMLInputElement>("input:not([type=checkbox])")!, t, "Enter"); }); nothing(p); has(p, "$12"); }, at));
  it("from the test network to the real one without its own box", () => paper({ status: { grant: { ...GRANT, chainId: 46630 } } }, async (p) => {
    await tick(p); await p.tap(/^Sign it for Robinhood Chain/); has(p, "This is for real money.", CONSENT.toReal, "Test money doesn't come along."); await p.tap("Sign it"); nothing(p); assert.match(toldBy(p.find("Sign it")!), /Tick the box about real money first\./);
    await tick(p, CONSENT.toReal); await p.tap("Sign it"); await settle(12); assert.deepEqual(signing.did, ["fee 46630", "fee 4663", "trial", "stop", "end 46630", "end 4663", "make"]); assert.equal(signing.made[0]!.chainId, 4663);
  }, { ...at, grant: { ...GRANT, chainId: 46630 } }));
  it("with another email or X than the one it was made with: both are named", () => paper({}, (p) => { has(p, "This money belongs to another sign-in.", ...OTHER.slice(2).match(/.{4}/g)!); assert.ok(!p.find("Sign it")); nothing(p); }, { ...at, wallet: OTHER }));
  it("while the wallet is still coming into this browser; after four seconds they may sign in", () => paper({}, async (p) => { has(p, "Looking for your wallet in this browser."); assert.ok(!p.find("Sign it")); await wait(4100); has(p, "To renew it I need the wallet it was made with.", "There is no key to paste."); nothing(p); }, { ...at, wallet: null, late: true }));
  it("with a recovery key that isn't here", () => paper({ status: { grant: { ...GRANT, binding: undefined, owner: OTHER } } }, (p) => { has(p, "that key isn't in this browser", "If you have it nowhere, don't put money into this account."); assert.equal(p.find("Bring it here")?.getAttribute("href"), "/you#old-wallet"); assert.ok(!p.find("Sign it")); nothing(p); }, { ...at, grant: { ...GRANT, binding: undefined, owner: OTHER }, wallet: null }));
});

describe("said before the bow", () => {
  it("that I stop first, that the old one ends before the new one, and that the money stays reachable", () => paper({}, (p) => has(p, "First I stop. Then the old one is ended on the chain, and only then you sign the new one.", "If a step doesn't work I stay stopped, and the way to your money stays open."), at));
  it("everything that changes, from what to what", () => paper({}, async (p) => {
    has(p, "The limits stay. It runs for 30 days more."); await p.tap(/^The most on one buy:/); await p.tap("$25"); await p.tap(/^It ends by itself after:/); await p.tap("60 days"); has(p, "This changes", "On one buy: $10, then $25", "It runs: 30 days, then 60 days"); hasNot(p, "In one day:", "The limits stay");
    has(p, "The account itself keeps to this. Your money doesn't move when it ends."); await p.tap(/^The most in one day:/); has(p, "Our software keeps to this."); nothing(p);
  }, at));
  it("who keeps to each number, the account itself or only our software; and what a higher loss limit lets happen", () => paper({}, async (p) => {
    for (const [touch, says] of [[/^The most on one buy:/, MONEY.kpWall], [/^The most in one day:/, MONEY.kpBelt], [/^It ends by itself after:/, MONEY.kpDays], [/^Buy nothing more this far below my best:/, MONEY.kpLoss]] as const) { await p.tap(touch); has(p, says); }
    // Raised after a loss, it wins nothing back: an owner must not take it for a cure.
    assert.match(MONEY.kpLoss, /^Our software keeps to this\. I can still sell then\. A higher number lets more be lost before I stop buying\. It wins nothing back\.$/); nothing(p);
  }, at));
  it("more on one buy than in a whole day is said, in plain words", () => paper({}, async (p) => { await p.tap(/^The most on one buy:/); await p.tap("$200"); has(p, "That is more on one buy than in a whole day, so the day decides."); }, at));
  it("the fee, and the whole address it is paid from", () => paper({}, (p) => { has(p, "Ending the old one costs a little ETH, also where Merrymen pays for my trades.", "There is 0.0012 ETH here now.", ...BOX.slice(2).match(/.{4}/g)!); }, at));
  it("from one network to the other: the fee is due on both, each stands there with the whole address to send it to, and test ETH has its tap", () => paper({ status: { grant: { ...GRANT, chainId: 46630 } } }, async (p) => {
    const one = "Ending the old one costs a little ETH"; has(p, one, MONEY.rnFaucet); await p.tap(/^Sign it for Robinhood Chain/); has(p, "It is ended on both networks, and each costs a little ETH of its own. Money doesn't move between them."); hasNot(p, one);
    const to = [...p.container.querySelectorAll(".mny-to")].map((e) => e.textContent!.replace(/\s/g, "")); assert.equal(to.length, 2); for (const t of to) assert.ok(t.toLowerCase().includes(BOX.toLowerCase()), t);
    assert.deepEqual([...p.container.querySelectorAll(".mny-to a")].map((a) => a.getAttribute("href")), ["https://faucet.testnet.chain.robinhood.com"]); assert.ok(p.container.querySelector(".mny-to")!.querySelector("a"), "the tap stands at the test network, which is ended first");
  }, { ...at, grant: { ...GRANT, chainId: 46630 } }));
  it("no ETH read is not no ETH", async () => { await paper({ status: { balances: null } }, (p) => { has(p, "Ending the old one costs a little ETH"); hasNot(p, "ETH here"); }, at); await paper({ status: { balances: { ethWei: "0", cashUsdg: "11400000", vaultUsdg: "0" } } }, (p) => has(p, "There is no ETH here yet."), at); });
  it("a key that was made here and that nobody wrote down comes first", () => paper({}, async (p) => {
    has(p, "First keep your recovery key.", MONEY.kyWhy, CONSENT.saved); hasNot(p, KEY, KEY.slice(2, 6).repeat(2)); assert.ok(!p.find("Sign it")); await p.tap("Go on"); has(p, "First keep your recovery key."); assert.equal(p.dom.window.localStorage.getItem("merrymen.grant.backedup.v1"), null);
    await p.tap("Show it"); has(p, KEY.slice(2, 6)); assert.ok(!JSON.stringify(p.sent).includes(KEY.slice(2, 30)), "the key goes to nobody"); await tick(p, CONSENT.saved); await p.tap("Go on"); assert.equal(p.dom.window.localStorage.getItem("merrymen.grant.backedup.v1"), "1"); assert.ok(p.find("Sign it")); nothing(p);
  }, { ...at, hosted: false, wallet: null, browser: { ...GRANT, binding: undefined, owner: KEY_OWNER, demoOwnerPrivateKey: KEY }, grant: { ...GRANT, binding: undefined, owner: KEY_OWNER } }));
});

describe("the bow", () => {
  it("signs what stands there, once, in the order it was told: fee, trial, stop, the old one ended, the new one made", () => paper({}, async (p) => {
    await p.tap(/^The most on one buy:/); await p.tap("$25"); await tick(p); const bow = p.find("Sign it")!; await p.tap("Sign it"); await act(async () => { bow.click(); bow.click(); }); await settle(14);
    assert.deepEqual(signing.did, ["fee 4663", "trial", "stop", "end 4663", "make"]); assert.equal(signing.made.length, 1); assert.deepEqual(signing.made[0]!.caps, { ...GRANT.caps, perTradeUsdg: 25 }); assert.equal(signing.made[0]!.expectAccount, BOX);
    const w = writes(p); assert.equal(w.length, 1); assert.equal(w[0]!.method, "DELETE"); assert.deepEqual(w[0]!.body, { purpose: "permission-replacement", expectedTenant: ME, expectedAccount: BOX, expectedSession: GRANT.sessionKeyAddress });
    has(p, "Renewed. It runs for 30 days.", "Don't sign again."); assert.ok(!p.find("Sign it")); assert.equal(p.find("Take me home")?.getAttribute("href"), "/home"); assert.ok(!p.find("Take me back"), "nobody sent them here");
  }, at));
  it("whoever was asked about a coin and went to sign is led back to that question", () => paper({}, async (p) => { await tick(p); await p.tap("Sign it"); await settle(14); has(p, "Renewed."); assert.equal(p.find("Take me back")?.getAttribute("href"), "/home#wants"); assert.equal(p.find("Take me home")?.getAttribute("href"), "/home"); assert.ok(p.find("Edit permissions again")); }, { ...at, before: (w) => w.sessionStorage.setItem("merrymen:signing-from", JSON.stringify({ href: "/home#wants", at: NOW - 60_000 })) }));
  it("lights a hoop for each step when it happens, and none before", async () => {
    const trial = held<void>(), stop = held<Response>(), end = held<{ transactionHash: string; validNonceFrom: number }>(), make = held<void>(); when(() => { signing.trial = () => trial.wait; const old = signing.make; signing.end = async (_w, say) => { say("Preparing an owner-authorized revocation. This transaction uses network fees."); return end.wait; }; signing.make = async (o) => { o.onStatus("sealing the permission grant…"); await make.wait; o.onStatus("handing the grant to the worker…"); return old(o); }; });
    await paper({}, async (p) => {
      const hoops = () => [...p.container.querySelectorAll(".mw-hoops li, .mw-hoop")].map((e) => e.getAttribute("data-state")).filter(Boolean); await tick(p); await p.tap("Sign it"); await settle(6); has(p, "Renewing.", "Nothing has changed yet.", "Leave this page open."); assert.deepEqual(hoops(), ["now", "todo", "todo", "todo", "todo"]); assert.ok(!p.find("Back")); assert.ok(!p.find("Sign it"));
      await act(async () => trial.go()); await settle(6); assert.deepEqual(signing.did, ["fee 4663", "trial", "stop"]); await act(async () => stop.go(Response.json({ ok: true }))); await settle(6); has(p, "Your wallet ends the old one now."); assert.deepEqual(hoops(), ["done", "done", "now", "todo", "todo"]);
      await act(async () => { p.dom.window.history.back(); await new Promise((r) => setTimeout(r, 30)); }); has(p, "Renewing."); await p.become({ signedIn: false }); await act(async () => end.go({ transactionHash: "0x1", validNonceFrom: 2 })); await settle(6); assert.deepEqual(hoops(), ["done", "done", "done", "now", "todo"]); await act(async () => make.go()); await settle(8); has(p, "Renewed. It runs for 30 days.");
    }, { ...at, stop: () => stop.wait });
  });
});

describe("when it breaks, what still holds is said, and the whole reason", () => {
  const broken = (words: string[], fn: () => void, o: Server = {}, did?: string[]) => { when(fn); return paper({}, async (p) => { await tick(p); await p.tap("Sign it"); await settle(12); has(p, ...words); hasNot(p, "Renewed."); if (did) assert.deepEqual(signing.did, did); }, { ...at, ...o }); };
  it("no ETH for the fee: nothing was changed, nothing was stopped", () => broken(["Nothing was changed.", "This attempt kept your existing permission unchanged. There is no ETH."], () => { signing.fee = async () => { throw new Error("There is no ETH."); }; }, {}, ["fee 4663"]));
  it("the trial says no: nothing was changed, nothing was stopped", () => broken(["Nothing was changed.", "This attempt kept your existing permission unchanged. That wallet is another account."], () => { signing.trial = async () => { throw new Error("That wallet is another account."); }; }, {}, ["fee 4663", "trial"]));
  it("Settings could not be read: nothing is signed from what stood here before", () => broken(["Nothing was changed.", "Could not refresh your trading settings."], () => {}, { settings: null }, ["fee 4663"]));
  it("the stop got no answer: it didn't go through, and nothing after it was tried", () => broken(["That didn't go through.", "The service did not confirm the stop request"], () => {}, { stop: () => new Response("{}", { status: 502 }) }, ["fee 4663", "trial", "stop"]));
  it("not ended on the chain: I'm stopped, and nothing new was signed", () => broken(["I'm stopped, and nothing new was signed.", "The service accepted the stop request. The owner said no."], () => { signing.end = async () => { throw new Error("The owner said no."); }; }, {}, ["fee 4663", "trial", "stop", "end 4663"]));
  it("ended, and the new one was not signed", () => broken(["The old one is ended. There is no new one yet.", "Earlier permissions were revoked, but a replacement was not activated. Not signed."], () => { signing.make = async (o) => { o.onStatus("sealing the permission grant…"); throw new Error("Not signed."); }; }));
  it("signed, and our service didn't take it", () => broken(["Signed, but our service didn't take it.", "the daily limit is above what is allowed"], () => { const old = signing.make; signing.make = async (o) => ({ ...await old(o), handoff: { ok: false, error: "the daily limit is above what is allowed" } }); }));
  it("too long for the account: fewer coins, not smaller amounts", () => broken(["Nothing was changed.", "Smaller amounts don't make it shorter. Fewer of the coins you added do.", "Take some coins out"], () => { signing.trial = async () => { throw new Error(`${WALL_TOO_WIDE}: it needs 9000000 gas.`); }; }));
  it("what they chose is still there for the next try", () => { when(() => { signing.fee = async () => { throw new Error("There is no ETH."); }; }); return paper({}, async (p) => { await p.tap(/^The most on one buy:/); await p.tap("$25"); await tick(p); await p.tap("Sign it"); await settle(12); has(p, "Nothing was changed.", "On one buy: $10, then $25"); signing.fee = async () => {}; signing.did.length = 0; if (!(p.find(CONSENT.renew) as HTMLInputElement).checked) await tick(p); await p.tap("Sign it"); await settle(14); has(p, "Renewed."); assert.equal(signing.made[0]!.caps.perTradeUsdg, 25); }, at); });
});
