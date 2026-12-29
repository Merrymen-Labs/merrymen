/**
 * TAKE MONEY OUT, PLAYED THROUGH: who may open it, what is in it and what is not, where it goes, all of it said back, and the
 * truth afterwards. Above all what never happens: nothing leaves without the bow, and nothing leaves twice.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chainSays, engine, found, GRUB, inVault, KEY, MOSS, TO, TX, USDG, VAULT, went } from "./stand-in-engine";
import { act } from "react";
import { encodeFunctionResult, HttpRequestError, pad, toHex } from "viem";
import { GRANT_TRENCHER, TRENCHER_VAULT_ABI } from "@merrymen/core";
import { wait } from "../../kit/test-hand";
import { asked, privy } from "./stand-in-privy";
import { giveKey, takeKey } from "./key-over";
import { BOX, GRANT, ME, open, settle, type Standing } from "./stand-in";

type Page = Awaited<ReturnType<typeof open>>; const OTHER = "0x2222222222222222222222222222222222222222", FOURS = TO.slice(2).match(/.{4}/g)!;
const out = async (s: Standing, look: (p: Page) => void | Promise<void>, o: Parameters<typeof open>[2] & { wallet?: string | null; /** The sign-in service has not said yet what is here. */ late?: boolean; at?: string } = {}) => {
  engine.reset(); if (set) { set(); set = null; } privy.set({ wallet: o.wallet === undefined ? ME : o.wallet, walletsReady: !o.late }); const p = await open(o.at ?? "/withdraw#all", s, o); await settle(8); try { await look(p); } finally { await p.done(); }
};
/** What the engine shall do in the next test, said after it was reset. */
let set: (() => void) | null = null; const when = (fn: () => void) => { set = fn; };
const has = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`); };
const hasNot = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(!p.text().includes(w), `"${w}" is in: ${p.text()}`); };
const sent = () => engine.sends.length;
/** From the bag to the paper that says it all back. */
const toPaper = async (p: Page, to = TO) => { await p.tap("Where is it going?"); await p.tap("My own wallet"); await p.write("An address on Robinhood Chain that you control", to); await p.tap("Read it back to me"); await settle(6); };
const stopped = (last: Record<string, unknown> | null): Standing => ({ status: { exists: false, grant: undefined, ...(last ? { last } : {}) }, stopped: { figures: { book: "live", equityUsdg: 21.4, equityAt: 1 } } });

describe("what is in it", () => {
  it("is looked at once, by itself, and that sends nothing", () => out({}, (p) => {
    assert.equal(engine.looks.length, 1); assert.equal(engine.looks[0]!.smartAccount, BOX); assert.equal(engine.looks[0]!.ownerAccount?.address, ME); assert.equal(sent(), 0); assert.ok(!asked.includes("signMessage"), "no signature for a look");
    has(p, "Everything I can send from here.", "USDG", "11.4", "MOSS", "88,200.123456789", "ETH", "0.000984", "0.000216 ETH stays, to pay for it.", "Where is it going?"); hasNot(p, "launch vault", "Not in this bag", "couldn't read");
  }));
  it("a look that failed says so and leaves a press for the next one: whoever has no key to give once stood before nothing to press", () => {
    when(() => { engine.look = async () => { throw new Error("the chain did not answer"); }; });
    return out({}, async (p) => {
      assert.equal(engine.looks.length, 1); hasNot(p, "This account is empty", "Everything I can send"); assert.equal(p.container.querySelectorAll("input").length, 0, "and no key is asked of somebody who has none"); assert.ok(p.find("I have a recovery key"));
      engine.look = async () => found(); await p.tap("Try again"); await settle(8); assert.equal(engine.looks.length, 2); has(p, "Everything I can send from here.", "11.4"); assert.equal(sent(), 0);
    });
  });
  it("every digit that leaves stands there, and none that doesn't count", () => { when(() => { engine.look = async () => found({ balances: [{ symbol: "PEPE", address: MOSS, decimals: 18, amount: "1063408.500000000000000001" }, { symbol: "USDG", address: USDG.address, decimals: 6, amount: "20.000000" }] }); }); return out({}, (p) => has(p, "1,063,408.500000000000000001", "USDG20")); });
  it("a separate vault is emptied with it, and that is said", () => { when(() => { engine.look = async () => found(inVault()); }); return out({}, (p) => has(p, "In a separate vault of yours", "GRUB", "512,000", "It is emptied into the account first. That makes two transactions.")); });
  it("what lies in yet another vault is named as not in this bag", () => {
    when(() => { const v = inVault() as { classVaults: object[] }; engine.look = async () => found({ ...v, classVaults: [...v.classVaults, { vault: OTHER, version: 1, holdings: [{ symbol: "FROG", token: MOSS, amount: "9000" }], note: null }] }); });
    return out({}, (p) => { has(p, "Not in this bag: 9,000 FROG.", "It lies in another vault of yours. Take money out once more afterwards."); });
  });
  it("what could not be read is never a nought, and never everything", () => { when(() => { engine.look = async () => found({ unreadable: ["PEPE", "gas price"] }); }); return out({}, async (p) => { has(p, "I couldn't read PEPE, the network fee. That is not zero.", "Try again"); await toPaper(p); has(p, "I couldn't read PEPE, the network fee.", "Send these"); assert.ok(!p.find("Send it all")); }); });
  it("savings are shares, and it says that shares go", () => { when(() => { engine.look = async () => found({ balances: [{ symbol: "vault", address: OTHER, decimals: 18, amount: "7.9", note: "Morpho vault shares, shown at their USDG value. The shares move; redeem them at your leisure." }] }); }); return out({}, async (p) => { has(p, "Savings", "7.9", "The shares go, not the dollars."); await toPaper(p); has(p, "The shares go, not the dollars."); }); });
  it("a vault whose past could not be read in full may hold more, so the bow doesn't say all", () => { when(() => { engine.look = async () => found(inVault("512000", "the vault's history could not be read in full, so this list may be short — there may be more in the vault than it shows")); }); return out({}, async (p) => { has(p, "There may be more in it than I show."); await toPaper(p); assert.ok(p.find("Send these")); assert.ok(!p.find("Send it all")); }); });
  it("nothing in it is said only when all of it was read", () => { when(() => { engine.look = async () => found({ balances: [], nativeRecoverableWei: 0n }); }); return out({}, (p) => { has(p, "There is nothing here to send.", "The little ETH in there is only enough for a fee."); assert.ok(!p.find("Where is it going?")); }); });
  it("nothing read is not an empty account", () => { when(() => { engine.look = async () => found({ balances: [], nativeRecoverableWei: 0n, unreadable: ["USDG", "PEPE"] }); }); return out({}, (p) => { has(p, "I couldn't read all of it.", "That is not zero."); hasNot(p, "empty", "nothing here"); assert.ok(!p.find("Where is it going?")); }); });
  it("without ETH nothing can be sent: the address, whole, and no way to a bow", () => { when(() => { engine.look = async () => found({ gasWei: 0n, needsGas: true, nativeRecoverableWei: 0n, nativeReserveWei: 0n }); }); return out({}, (p) => { has(p, "Taking money out costs a little ETH, and there is none.", "ETH only, on Robinhood Chain.", ...BOX.slice(2).match(/.{4}/g)!); assert.ok(!p.find("Where is it going?")); assert.equal(sent(), 0); }); });
  it("a network that doesn't answer is said in one sentence, not in the words of the library", () => { when(() => { engine.look = async () => { throw new HttpRequestError({ url: "https://rpc.example.org/v1", body: { method: "eth_chainId" }, details: "Failed to fetch" }); }; }); return out({}, (p) => { has(p, "The network can't be reached just now.", "Try again"); hasNot(p, "HTTP", "rpc.example", "eth_chainId", "viem"); }); });
  it("one more coin, by its address, is looked for too", () => out({}, async (p) => { await p.tap("A coin is missing?"); await p.write("The coin's address", GRUB); await p.tap("Look for it too"); await settle(6); assert.equal(engine.looks.length, 2); assert.ok(engine.looks[1]!.grantTokens?.some((t) => t.toLowerCase() === GRUB)); has(p, "I looked for one more coin."); assert.equal(sent(), 0); }));
});

describe("when Merrymen pays the network fee", () => {
  const paid = (more: Record<string, unknown> = {}) => found({ balances: [USDG], gasWei: 0n, needsGas: false, nativeRecoverableWei: 0n, nativeReserveWei: 0n, feePaidTo: [ME], ...more });
  it("nobody is told to fetch ETH: it goes to their own wallet with one press for the address, and the paper says who pays", () => {
    when(() => { engine.look = async () => paid(); });
    return out({}, async (p) => {
      has(p, "Merrymen pays the network fee to your own wallet.", "11.4"); hasNot(p, "ETH");
      await p.tap("Where is it going?"); await p.tap("My own wallet"); await p.tap(/^Send it to 0x3f5c/); await p.tap("Read it back to me"); await settle(6);
      has(p, "This goes", "Merrymen pays the network fee."); hasNot(p, "stays, to pay for it"); assert.equal(sent(), 0);
      await p.tap("Send it all"); await settle(8); assert.deepEqual(engine.sends.map((s) => [s.to, s.paid]), [[ME, true]]);
    });
  });
  it("to any other address it needs ETH of its own: that is said, and there is no way to the paper", () => { when(() => { engine.look = async () => paid(); }); return out({}, async (p) => { await toPaper(p); has(p, "Merrymen pays the network fee only to your own wallet. For any other address this account needs a little ETH first."); hasNot(p, "This goes"); assert.equal(sent(), 0); }); });
  it("with ETH in it any address will do, and pays for itself as before", () => { when(() => { engine.look = async () => paid({ gasWei: 1_200_000_000_000_000n, nativeRecoverableWei: 984_000_000_000_000n, nativeReserveWei: 216_000_000_000_000n }); }); return out({}, async (p) => { await toPaper(p); has(p, "0.000216 ETH stays, to pay for it."); hasNot(p, "Merrymen pays"); await p.tap("Send it all"); await settle(8); assert.deepEqual(engine.sends.map((s) => [s.to, s.paid]), [[TO, undefined]]); }); });
  it("and to their own wallet all of the ETH goes along", () => { when(() => { engine.look = async () => paid({ gasWei: 1_200_000_000_000_000n, nativeRecoverableWei: 984_000_000_000_000n, nativeReserveWei: 216_000_000_000_000n }); }); return out({}, async (p) => { await toPaper(p, ME); has(p, "0.0012", "Merrymen pays the network fee."); hasNot(p, "stays, to pay for it"); }); });
  it("what costs ETH to fetch stays and is named, on both pages, and the bow doesn't say all", () => {
    when(() => { engine.look = async () => paid({ ...inVault(), balances: [USDG, { symbol: "MOSS", address: MOSS, decimals: 18, amount: "5" }] }); });
    return out({}, async (p) => {
      const said = "Not in this bag: 5 MOSS, 512,000 GRUB. Bringing it costs a little ETH, and there isn't enough in here."; has(p, said); hasNot(p, "In a separate vault of yours");
      await toPaper(p, ME); has(p, said); assert.ok(p.find("Send these")); assert.ok(!p.find("Send it all"));
      await p.tap("Send these"); await settle(8); assert.deepEqual([sent(), engine.sends[0]!.vault], [1, undefined]);
    });
  });
  it("whoever has such a coin sold first needs no ETH for it: the agent is asked in their own chat, and nothing is sent", async () => {
    const drafts: string[] = [], shell = { mine: { name: "Robin", slug: "robin", equity: 21.4, positions: [] }, setChatDraft: (t: string) => { drafts.push(t); } }; when(() => { engine.look = async () => paid({ balances: [USDG, { symbol: "MOSS", address: MOSS, decimals: 18, amount: "5" }] }); });
    await out({ shell }, async (p) => { has(p, "Not in this bag: 5 MOSS."); await p.tap("Ask Robin to sell first"); assert.deepEqual(drafts, ["Please sell everything you hold, so that I can take the money out."]); assert.equal(sent(), 0); });
    when(() => { engine.look = async () => paid(); }); await out({ shell }, (p) => assert.ok(!p.find("Ask Robin to sell first"), "dollars alone need no sale"));
  });
  it("the page about ETH no longer asks for it to take money out, only while that is paid for", async () => {
    await out({ status: { gasSponsored: true, withdrawalPaid: true } }, (p) => { has(p, "Merrymen pays it, and the one for sending dollars to a wallet you linked too. Renewing still needs a little ETH."); }, { at: "/deposit#ether" });
    await out({ status: { gasSponsored: true } }, (p) => { has(p, "Renewing and taking money out still need a little ETH."); }, { at: "/deposit#ether" });
  });
  it("it was not paid after all: nothing was sent, in plain words, with the old way beside it", () => {
    when(() => { engine.look = async () => paid(); engine.send = async () => { throw new Error("refusing to recover: nobody paid the network fee (the sponsor would not pay this time), and there is not enough ETH in your account to pay it. Nothing was sent."); }; });
    return out({}, async (p) => { await toPaper(p, ME); await p.tap("Send it all"); await settle(8); has(p, "The network fee wasn't paid this time, and there isn't enough ETH in here to pay it. Nothing was sent.", "Try again"); hasNot(p, "sponsor", "refusing"); assert.ok(p.find("Add a little")); });
  });
  const ETH = { gasWei: 1_200_000_000_000_000n, nativeRecoverableWei: 984_000_000_000_000n, nativeReserveWei: 216_000_000_000_000n };
  const no = (end: string) => async () => { throw new Error(`refusing to recover: nobody paid the network fee (the sponsor would not pay this time), and ${end}. Nothing was sent.`); };
  it("it was not paid, and the ETH in there can pay it: one press away, over a new paper that says what stays, and never by itself", () => {
    when(() => { engine.look = async () => paid(ETH); engine.send = no("the ETH in your account can pay it"); });
    return out({}, async (p) => {
      await toPaper(p, ME); await p.tap("Send it all"); await settle(8); has(p, "Merrymen couldn't pay the network fee this time. Nothing was sent. The ETH in here can pay it.", "Try again"); assert.ok(!p.find("Add a little")); assert.equal(sent(), 1);
      engine.send = async (_w, to) => went(to); await p.tap("Pay it with the ETH in here"); await settle(8);
      has(p, "This goes", "0.000216 ETH stays, to pay for it."); hasNot(p, "Merrymen pays the network fee"); assert.equal(sent(), 1, "a paper is no yes");
      await p.tap("Send it all"); await settle(8); assert.deepEqual(engine.sends.map((s) => [s.to, s.paid]), [[ME, true], [ME, undefined]]);
    });
  });
  it("it was not paid, and how much ETH there is could not be read: that is said, not that there is none", () => { when(() => { engine.look = async () => paid(); engine.send = no("the ETH in your account could not be read"); }); return out({}, async (p) => { await toPaper(p, ME); await p.tap("Send it all"); await settle(8); has(p, "I couldn't read the ETH in here. Nothing was sent."); hasNot(p, "isn't enough"); }); });
  it("ETH that could not be read is not none: the dollars go home, the rest is named, and to another address it looks again", () => {
    when(() => { engine.look = async () => paid({ ...inVault(), unreadable: ["eth"] }); });
    return out({}, async (p) => {
      has(p, "Not in this bag: 512,000 GRUB.", "I couldn't read the ETH"); hasNot(p, "there isn't enough in here");
      await toPaper(p, ME); await p.tap("Send these"); await settle(8); assert.deepEqual(engine.sends.map((s) => [s.to, s.paid, s.vault]), [[ME, true, undefined]]);
    });
  });
  it("a speck of ETH is none: the dollars still go home, and what needs ETH to fetch is named", () => {
    when(() => { engine.look = async () => paid({ ...inVault(), gasWei: 1000n }); });
    return out({}, async (p) => { has(p, "Not in this bag: 512,000 GRUB."); await toPaper(p, ME); await p.tap("Send these"); await settle(8); assert.deepEqual(engine.sends.map((s) => [s.to, s.paid, s.vault]), [[ME, true, undefined]]); });
  });
  it("nobody pays, and why, with what mends it", async () => {
    const none = (feeNot?: string) => when(() => { engine.look = async () => paid({ needsGas: true, feePaidTo: undefined, ...(feeNot ? { feeNot } : {}) }); }), on: Standing = { status: { withdrawalPaid: true } };
    for (const [why, words, press] of [["wallet", "Merrymen pays the network fee to a wallet of yours, once you have linked it here.", "Link a wallet"], ["signin", "Merrymen pays the network fee once you are signed in.", null], ["today", "After midnight UTC it pays again.", null], ["little", "Merrymen pays the network fee from about one dollar up.", null]] as const) {
      none(why); await out(on, (p) => { has(p, words); if (press) assert.match(p.find(press)!.getAttribute("href") ?? "", /\/money#other-wallet$/); });
    }
    none("unheard"); await out(on, async (p) => {
      has(p, "I couldn't ask who pays the network fee."); hasNot(p, "Merrymen pays");
      engine.look = async () => paid(); await p.tap("Look again"); await settle(8); has(p, "Merrymen pays the network fee to your own wallet."); assert.equal(sent(), 0);
    });
    none("unheard"); await out({}, (p) => hasNot(p, "I couldn't ask who pays"));
    none(); await out({}, (p) => hasNot(p, "Merrymen pays", "I couldn't ask"));
  });
});

describe("what lies in the launch vault", () => {
  const LAUNCH = "0x7e57000000000000000000000000000000007e57", FROG = "0x9d440000000000000000000000000000000033ef", LABEL = "0x9d44…33ef", inLaunch = (more: Record<string, unknown> = {}) => found({ newCoinVault: { vault: LAUNCH, note: null, holdings: [{ symbol: LABEL, address: FROG, raw: 5n, decimals: 9, amount: "1063408.120000" }, { ...USDG, amount: "2.500000", raw: 1n }], ...more } });
  const named: Standing = { status: { grant: { ...GRANT, grantFeatures: ["tradeable-v2", GRANT_TRENCHER], trencherVaultAddress: LAUNCH, trencherFactoryAddress: "0x7e57000000000000000000000000000000007e58" } } };
  const books = (more: Standing = {}): Standing => ({ ...named, ...more, shell: { mine: { name: "Robin", slug: "robin", equity: 21.4, positions: [{ token: FROG, symbol: "FROG" }] }, ...more.shell } });
  it("goes along: each coin with every digit, what it takes, the way to have it sold first, and all of it again before the bow", async () => {
    const drafts: string[] = []; when(() => { engine.look = async () => inLaunch(); });
    await out(books(), async (p) => {
      assert.equal((engine.looks[0] as { newCoinVault?: { vault?: string } }).newCoinVault?.vault, LAUNCH, "the look is told where it is");
      has(p, "In Robin's launch vault", "FROG", "1,063,408.12", "2.5", "It is emptied into the account first. That makes two transactions."); hasNot(p, "stay in Robin's launch vault", "Only Robin can sell");
      await toPaper(p); has(p, "From the launch vault", "FROG1,063,408.12", "From the account", "What lies in a vault goes into the account first. That makes 2 transactions."); assert.ok(p.find("Send it all"), "nothing is known to stay"); assert.equal(sent(), 0);
    });
    when(() => { engine.look = async () => inLaunch(); }); await out(books({ shell: { setChatDraft: (t: string) => { drafts.push(t); } } }), async (p) => { await p.tap("Ask Robin to sell first"); assert.match(drafts[0]!, /sell everything in your launch vault/); });
    when(() => { engine.look = async () => inLaunch({ holdings: [{ ...USDG, amount: "2.5", raw: 1n }] }); }); await out(books(), (p) => { has(p, "In Robin's launch vault"); assert.ok(!p.find("Ask Robin to sell first"), "dollars need no sale"); });
  });
  it("with a separate vault beside it: three transactions, each vault under its own name", () => { when(() => { engine.look = async () => ({ ...inLaunch(), ...inVault() }); }); return out(books(), async (p) => { has(p, "In a separate vault of yours", "In Robin's launch vault", "What lies in a vault goes into the account first. That makes 3 transactions."); await toPaper(p); has(p, "From the separate vault", "From the launch vault", "From the account", "That makes 3 transactions."); }); });
  it("alone in there, with an empty account: it is something to take out", () => { when(() => { engine.look = async () => ({ ...inLaunch(), balances: [], nativeRecoverableWei: 0n }); }); return out(books(), (p) => { has(p, "Everything I can send from here.", "FROG"); hasNot(p, "nothing here", "empty."); assert.ok(p.find("Where is it going?")); }); });
  it("nobody could find it: that is said once, and the rest can go", () => { when(() => { engine.look = async () => ({ ...inLaunch({ vault: null, holdings: [], note: "no answer" }), unreadable: ["the vault for new coins"] }); }); return out(books(), async (p) => { has(p, "I couldn't look in the launch vault. Something may stay there."); hasNot(p, "That is not zero"); await toPaper(p); assert.ok(p.find("Send these")); assert.ok(!p.find("Send it all")); }); });
  it("one coin in it that nobody could read has its name and its place", () => { when(() => { engine.look = async () => ({ ...inLaunch(), unreadable: [`${LABEL} in the vault for new coins`] }); }); return out(books(), (p) => has(p, "I couldn't read FROG in the launch vault. That is not zero.")); });
  it("the vault is no address to send to, also where only the look found it", () => { when(() => { engine.look = async () => inLaunch({ vault: OTHER }); }); return out({}, async (p) => { await p.tap("Where is it going?"); await p.tap("My own wallet"); await p.write("An address on Robinhood Chain that you control", OTHER); assert.ok(p.find("Read it back to me")!.getAttribute("aria-disabled") === "true" || (p.find("Read it back to me") as HTMLButtonElement).disabled); }); });
  it("afterwards what stayed is named: what doesn't let itself be moved, and what can come next time, with the way to it", () => {
    const at = `It is still in the vault ${LAUNCH}.`; when(() => { engine.look = async () => inLaunch(); engine.send = async (_w, to) => went(to, { skipped: [{ symbol: LABEL, reason: `this coin does not let itself be moved out of the vault. ${at}` }, { symbol: "USDG", reason: `the vault for new coins did not give it back (busy). Take money out once more for it. ${at}` }] }); });
    return out(books(), async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(8); assert.deepEqual((engine.sends[0]!.wallet as { newCoinVault?: { vault?: string; shown?: string[] } }).newCoinVault, { ...(engine.looks[0] as { newCoinVault?: object }).newCoinVault, shown: [FROG, USDG.address] }, "the engine hears what was shown there"); has(p, "Gone.", "Left behind, they refused to move: FROG.", "Left behind this time: USDG. Take money out once more to bring that too.", "The exact words"); hasNot(p, "another vault"); const looks = engine.looks.length; await p.tap("Take that out too"); await settle(8); assert.ok(engine.looks.length > looks, "looked at again, from the beginning"); assert.equal(sent(), 1); });
  });
  it("what nobody could look for when the rest was sent is not lost without a word", () => { when(() => { engine.look = async () => inLaunch(); engine.send = async (_w, to) => went(to, { unreadable: ["the vault for new coins"], newCoinVault: { vault: null, holdings: [], note: "no answer" } }); }); return out(books(), async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(8); has(p, "Gone.", "Left behind this time: FROG, USDG."); }); });
  it("nothing went, and it can still be fetched: no coin is said to have refused", () => { when(() => { engine.look = async () => inLaunch(); engine.send = async (_w, to) => went(to, { txHash: null, balances: [], skipped: [{ symbol: LABEL, reason: "the vault for new coins did not give it back (busy). Take money out once more for it. It is still in the vault." }] }); }); return out(books(), async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(8); has(p, "Nothing moved.", "It didn't work this time. It is all still here.", "FROG It didn't go this time. Take money out once more for it."); hasNot(p, "refused"); }); });
  it("the first step has no answer yet: nothing went to that address, and only a look comes next", () => { when(() => { engine.look = async () => inLaunch(); engine.send = async () => { throw new Error(`a first step was sent, operation ${TX}, and no answer has come yet. Nothing has left your account and nothing else was sent. Open recovery again in a few minutes.`); }; }); return out(books(), async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(8); has(p, "Nothing went to that address.", "A first step is on its way: it brings coins out of a vault of yours into the account.", "Look again in a few minutes."); hasNot(p, "I don't know if it went"); assert.ok(p.find("Look again")); assert.ok(!p.find("Try again")); assert.equal(sent(), 1); }); });
});

describe("what stays in the launch vault, where the look says nothing about it", () => {
  const LAUNCH = "0x7e57000000000000000000000000000000007e57", named: Standing = { status: { grant: { ...GRANT, grantFeatures: ["tradeable-v2", GRANT_TRENCHER], trencherVaultAddress: LAUNCH, trencherFactoryAddress: "0x7e57000000000000000000000000000000007e58" } } };
  const chain = (coins: number, usdg: bigint) => (_u: string, init?: RequestInit) => {
    const q = JSON.parse(String(init?.body ?? "null")) as { id: number; method: string; params: { to?: string; data?: `0x${string}` }[] } | null; if (!q?.method) return null; const good = (result: string) => Response.json({ jsonrpc: "2.0", id: q.id, result });
    if (q.method === "eth_getCode") return good("0x60"); if (q.method !== "eth_call") return null; const { to, data } = q.params[0]!;
    if (to?.toLowerCase() === LAUNCH) return good(encodeFunctionResult({ abi: TRENCHER_VAULT_ABI, functionName: "tokens", result: Array.from({ length: coins }, (_, i) => pad(toHex(i + 1), { size: 20 })) })); return data?.startsWith("0x70a08231") ? good(pad(toHex(usdg), { size: 32 })) : null;
  };
  it("is named beside the bag, with the way to have it sold, and again before the bow", async () => {
    const drafts: string[] = []; await out({ ...named, shell: { setChatDraft: (t: string) => { drafts.push(t); } } }, async (p) => { await settle(8); has(p, "3 coins stay in Robin's launch vault. Only Robin can sell them.", "$4.10 in dollars lies there too."); await toPaper(p); has(p, "3 coins stay in Robin's launch vault."); assert.ok(p.find("Send these")); assert.ok(!p.find("Send it all")); await p.tap("Not yet"); await settle(6); await p.tap("Back"); await settle(6); await p.tap("Ask Robin to sell first"); assert.equal(drafts.length, 1); assert.equal(sent(), 0); }, { answer: chain(3, 4_100_000n) });
  });
  it("empty: nothing is said about it, and the bow may say all", () => out(named, async (p) => { await settle(8); hasNot(p, "launch vault"); await toPaper(p); assert.ok(p.find("Send it all")); }, { answer: chain(0, 0n) }));
  it("nobody could look: that is said, and is not nothing", () => out(named, async (p) => { await settle(8); await wait(1200); has(p, "I couldn't look in the launch vault. Something may stay there."); await toPaper(p); assert.ok(p.find("Send these")); assert.ok(!p.find("Send it all")); }, { answer: () => new Response("busy", { status: 400 }) }));
});

describe("an install of one's own", () => {
  const holds = { smartAccount: BOX, explorer: "https://robinhoodchain.blockscout.com", chainId: 4663, balances: [{ symbol: "USDG", amount: "11.4" }], unreadable: [], classVault: null, classHoldings: [], classVaults: [], needsGas: false, hasEth: true };
  const server = (asked: { method: string; body: Record<string, unknown> | null }[], more: Record<string, unknown> = {}) => (url: string, init?: RequestInit) => {
    if (!url.endsWith("/api/recover")) return null; const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : null; asked.push({ method: init?.method ?? "GET", body });
    return Response.json(!body ? { ...holds, hasStoredKey: true, hasBundler: true, ...more } : body.mode === "plan" ? holds : { ...holds, txHash: TX, to: body.to, skipped: [] });
  };
  it("the key it keeps opens the chest without a question, and only the bow sends", async () => {
    const calls: { method: string; body: Record<string, unknown> | null }[] = [];
    await out({ hosted: false, signedIn: true }, async (p) => { await settle(8); has(p, "Everything I can send from here.", "USDG", "11.4"); assert.ok(calls.every((c) => c.body?.mode !== "sweep")); assert.equal(engine.looks.length, 0, "not through this browser"); await toPaper(p); assert.ok(calls.every((c) => c.body?.mode !== "sweep"));
      await p.tap(/^Send (it all|these)$/); await settle(8); const sweeps = calls.filter((c) => c.body?.mode === "sweep"); assert.equal(sweeps.length, 1); assert.equal(String(sweeps[0]!.body!.to).toLowerCase(), TO); has(p, "Gone.", ...FOURS); assert.equal(sent(), 0); }, { wallet: null, answer: server(calls) });
  });
  it("that could not read the account says so, and never that it is empty", () => out({ hosted: false, signedIn: true }, async (p) => { await settle(8); has(p, "I couldn't read all of it.", "I couldn't read the account. That is not zero."); hasNot(p, "empty", "nothing here", "Nothing at"); assert.ok(!p.find("Where is it going?")); }, { wallet: null, answer: (url) => (url.endsWith("/api/recover") ? Response.json({ hasStoredKey: true, hasBundler: true, chainId: 4663, error: "the chain did not answer" }) : null) }));
  it("that cannot send says why, and where that is mended", () => out({ hosted: false, signedIn: true }, async (p) => { await settle(8); has(p, "Everything I can send from here.", "This install needs its own sending key first."); assert.equal(p.find("Add it in Settings")?.getAttribute("href"), "/settings"); await p.tap("Where is it going?"); assert.ok(!p.find("My own wallet"), "the way there is shut"); }, { wallet: null, answer: server([], { hasBundler: false }) }));
});

describe("where it goes", () => {
  const where = (fn: (p: Page) => Promise<void>) => out({}, async (p) => { await p.tap("Where is it going?"); await fn(p); assert.equal(sent(), 0); });
  it("one wrong letter is found before anybody signs", () => where(async (p) => { await p.tap("My own wallet"); await p.write(/that you control/, "0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bF"); has(p, "One letter in it is wrong. Copy it once more."); await p.tap("Read it back to me"); hasNot(p, "This goes"); }));
  it("pasted without its 0x, with spaces, or from a picture code, it is that address: said back whole, and paid to exactly it", async () => {
    // Somebody with 1,010 dollars pasted what their exchange had copied, forty letters without the 0x, and found a dead button and not a word.
    const REAL = "0x7060B218E0B11F37450A8835664fa748dB1FcC1E";
    for (const typed of [REAL, REAL.slice(2), ` ${REAL}\n`, ` ${REAL.slice(2)} `, `ethereum:${REAL}`, `ethereum:${REAL}?value=0`]) await out({}, async (p) => {
      await p.tap("Where is it going?"); await p.tap("My own wallet"); await p.write(/that you control/, typed); has(p, "That is a full address."); await p.tap("Read it back to me"); await settle(6);
      has(p, "This goes", ...REAL.slice(2).match(/.{4}/g)!); await p.tap("Send it all"); await settle(6); assert.deepEqual(engine.sends.map((x) => x.to), [REAL], JSON.stringify(typed));
    });
  });
  it("half an address, the account itself and a coin are no destination", () => where(async (p) => { await p.tap("My own wallet"); for (const [typed, said] of [["0x1111", "That isn't a full address yet."], [BOX.toLowerCase(), "That is where the money already is."], [USDG.address, "That is the address of a coin, not of a wallet."]] as const) { await p.write(/that you control/, typed); has(p, said); await p.tap("Read it back to me"); hasNot(p, "This goes"); } }));
  it("to an exchange only after they said yes themselves", () => where(async (p) => { await p.tap("An exchange app"); has(p, "Ask them first: do you take USDG and these coins on Robinhood Chain? If not, this money can be lost."); await p.write(/they gave you/, TO); await p.tap("Read it back to me"); hasNot(p, "This goes"); await p.tap("They told me yes"); await p.tap("Read it back to me"); await settle(6); has(p, "This goes"); }));
  it("going from the exchange to the own wallet and back asks again", () => where(async (p) => { await p.tap("An exchange app"); await p.tap("They told me yes"); await p.tap("My own wallet"); await p.tap("An exchange app"); await p.write(/they gave you/, TO); await p.tap("Read it back to me"); hasNot(p, "This goes"); }));
});

describe("said back, and the bow", () => {
  it("everything that goes, how much, and the whole address stand there before anything is signed", () => { when(() => { engine.look = async () => found(inVault()); }); return out({}, async (p) => { await toPaper(p); has(p, "This goes", "GRUB", "512,000", "USDG", "11.4", "MOSS", "88,200.123456789", "0.000984", "0.000216 ETH stays", ...FOURS, "This is real. It can't be undone.", "Send it all"); assert.equal(sent(), 0); }); });
  it("what lies in the vault is named on it beside the account's own, to the last digit: the biggest thing somebody had once stood in the half nobody named", () => {
    // Measured on a real account: 1,063,408 of a coin and some dollars in the vault, 20 dollars in the account, and the question named the 20.
    const DOGGOS = "0x15e498ff2dbca95e8648a1f025cbbd12c2525461", holdings = [{ symbol: "DOGGOS", token: DOGGOS, amount: "1063408.141815" }, { symbol: "USDG", token: USDG.address, amount: "5.785344" }];
    when(() => { engine.look = async () => found({ balances: [{ ...USDG, amount: "20.000000" }], classVault: VAULT, classHoldings: holdings, classVaults: [{ vault: VAULT, version: 2, holdings, note: null }], nativeRecoverableWei: 828_820_000_000_000n, nativeReserveWei: 171_180_000_000_000n }); });
    return out({}, async (p) => {
      has(p, "In a separate vault of yours", "DOGGOS", "1,063,408.141815", "USDG", "5.785344", "It is emptied into the account first."); await toPaper(p);
      assert.deepEqual([...p.container.querySelectorAll(".mny-goes li")].map((li) => (li.textContent ?? "").replace(/\s+/g, " ").trim()), ["From the separate vault", "DOGGOS1,063,408.141815", "USDG5.785344", "From the account", "USDG20", "ETHabout 0.00082882"]);
      has(p, "0.00017118 ETH stays", "What lies in a vault goes into the account first. That makes 2 transactions.", "This is real. It can't be undone."); assert.equal(sent(), 0);
      await p.tap("Send it all"); await settle(6); assert.deepEqual(engine.sends[0]!.vault, { vault: VAULT, tokens: [DOGGOS, USDG.address] });
    });
  });
  it("the bow sends once, to that address, with the vault that was shown", () => { when(() => { engine.look = async () => found(inVault()); }); return out({}, async (p) => { await toPaper(p); const bow = p.find("Send it all")!; await p.tap("Send it all"); await act(async () => { bow.click(); bow.click(); }); await settle(6); assert.equal(sent(), 1); assert.equal(engine.sends[0]!.to.toLowerCase(), TO); assert.deepEqual(engine.sends[0]!.vault, { vault: VAULT, tokens: [GRUB] }); assert.equal(engine.sends[0]!.wallet.smartAccount, BOX); }); });
  it("Not yet is a no, and the bag is there again", () => out({}, async (p) => { await toPaper(p); await p.tap("Not yet"); await settle(6); hasNot(p, "This goes"); assert.equal(sent(), 0); }));
  it("one step back is a no", () => out({}, async (p) => { await toPaper(p); await act(async () => { p.dom.window.history.back(); await new Promise((r) => setTimeout(r, 30)); }); await settle(6); hasNot(p, "This goes", "Signing."); assert.equal(sent(), 0); }));
  it("an address in the browser's line opens no paper and sends nothing", async () => { for (const at of ["/withdraw#say", "/withdraw#where"]) await out({}, (p) => { has(p, "Everything I can send from here."); hasNot(p, "This goes", "Read it back"); assert.equal(sent(), 0); }, { at }); });
  it("while it is signed the page stays, and nothing else is offered", async () => {
    let land: (r: object) => void = () => {}; when(() => { engine.send = () => new Promise((r) => { land = r as never; }); });
    await out({}, async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(4); has(p, "Signing.", "Leave this page open."); assert.ok(!p.find("Back")); assert.ok(!p.find(/Send/));
      // Another reading, even another login, does not take it away.
      await p.become({ signedIn: false }); has(p, "Signing."); await act(async () => { p.dom.window.history.back(); await new Promise((r) => setTimeout(r, 30)); }); has(p, "Signing."); await act(async () => land(went(TO))); await settle(6); has(p, "Gone."); assert.equal(sent(), 1); });
  });
});

describe("and afterwards the truth", () => {
  it("the ether that went along is told, whether a browser counted it or a server wrote its digits", async () => { for (const wei of [984_000_000_000_000n, "984000000000000"]) { when(() => { engine.send = async (_w, to) => went(to, { nativeSweptWei: wei }); }); await out({}, async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(6); has(p, "Gone.", "0.000984"); }); } });
  it("gone: to where, what, with the chain's own page, and the account is read again", async () => { let read = 0; await out({ shell: { refreshAccount: () => { read++; } } }, async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(6); has(p, "Gone.", "Gone to", ...FOURS, "USDG", "11.4", "0.000984", "I may still trade anything you send here, unless you stop me."); assert.ok(p.find("See it on the chain")?.getAttribute("href")?.endsWith(`/tx/${TX}`)); assert.equal(read, 1); assert.ok(!p.find(/Send/)); }); });
  it("what refused to move is named beside what went", () => { when(() => { engine.send = async (_w, to) => went(to, { skipped: [{ symbol: "MOSS", reason: "it would not move" }], balances: [USDG] }); }); return out({}, async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(6); has(p, "Gone.", "Left behind, they refused to move: MOSS."); }); });
  it("nothing moved is not called gone", () => { when(() => { engine.send = async (_w, to) => went(to, { txHash: null, skipped: [{ symbol: "MOSS", reason: "it would not move" }] }); }); return out({}, async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(6); has(p, "Nothing moved.", "Every coin refused to be sent.", "MOSS", "it would not move"); hasNot(p, "Gone"); }); });
  it("nothing left to send is no refusal", () => { when(() => { engine.send = async (_w, to) => went(to, { txHash: null, balances: [] }); }); return out({}, async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(6); has(p, "Nothing moved.", "When I came to send, there was nothing left in it."); hasNot(p, "refused"); }); });
  it("a lost answer: nobody knows, and there is no way to send again before a look", () => { when(() => { engine.send = async () => { throw new Error("Timed out while waiting for User Operation"); }; }); return out({}, async (p) => {
    await toPaper(p); await p.tap("Send it all"); await settle(6); has(p, "I don't know if it went.", "Look before you try again."); hasNot(p, "Nothing was sent", "Gone."); assert.ok(!p.find("Try again")); assert.ok(!p.find(/Send/)); assert.ok(p.find("Look on the chain")?.getAttribute("href")?.toLowerCase().includes(BOX.toLowerCase()));
    // Not even after the page was told something new.
    await p.become({ equity: 3 }); has(p, "I don't know if it went."); const looks = engine.looks.length; await p.tap("I looked. Show me what is in it"); await settle(6); assert.equal(engine.looks.length, looks + 1); has(p, "Everything I can send from here."); assert.equal(sent(), 1);
  }); });
  it("not long ago, and nobody knows whether it went: the bag says so, and where to, until ten minutes are over", async () => {
    const KEY = `merrymen.out.sent.${BOX.toLowerCase()}`, line = "Not long ago you said yes to sending all of this to", twice = "Look again before you send it once more.";
    when(() => { engine.send = async () => { throw new Error("fetch failed"); }; }); await out({}, async (p) => { hasNot(p, line); await toPaper(p); await p.tap("Send it all"); await settle(6); await p.tap("I looked. Show me what is in it"); await settle(6); has(p, "Everything I can send from here.", line, FOURS[0]!, twice); const looks = engine.looks.length; await p.tap("Look again"); await settle(6); assert.equal(engine.looks.length, looks + 1); });
    // It went, or nothing did: then it is known, and nothing is kept of it.
    await out({}, async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(6); has(p, "Gone."); assert.equal(p.dom.window.localStorage.getItem(KEY), null); });
    when(() => { engine.send = async () => { throw new Error("the site would not issue a recovery ticket"); }; }); await out({}, async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(6); has(p, "Nothing was sent."); assert.equal(p.dom.window.localStorage.getItem(KEY), null); });
  });
  it("a look that fails after a lost answer still doesn't open the way to a second send", () => { when(() => { engine.send = async () => { throw new Error("fetch failed"); }; }); return out({}, async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(6); engine.look = async () => { throw new Error("the chain did not answer"); }; await p.tap("I looked. Show me what is in it"); await settle(6); has(p, "I don't know if it went.", "I couldn't look again."); await p.tap("The exact words"); has(p, "the chain did not answer"); assert.ok(!p.find("Where is it going?")); assert.equal(sent(), 1); }); });
  it("refused before anything left: that is said, and trying again reads all of it back again", () => { when(() => { engine.send = async () => { throw new Error("the site would not issue a recovery ticket"); }; }); return out({}, async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(6); has(p, "Nothing was sent.", "Merrymen didn't open the way out just now."); await p.tap("Try again"); await settle(6); has(p, "This goes", ...FOURS); assert.equal(sent(), 1, "a second try needs a second bow"); }); });
  it("the separate vault didn't open: nothing went there, and only a look comes next", () => { when(() => { engine.look = async () => found(inVault()); engine.send = async () => { throw new Error("refusing to continue: the class vault sweep you approved failed (timed out). The account sweep has NOT been attempted, so nothing has moved. Your tokens are still in the vault."); }; }); return out({}, async (p) => {
    await toPaper(p); await p.tap("Send it all"); await settle(6); has(p, "Nothing went to that address.", "Emptying the separate vault didn't go through"); assert.ok(!p.find("Try again")); assert.ok(!p.find(/Send/)); const looks = engine.looks.length; await p.tap("Look again"); await settle(6); assert.equal(engine.looks.length, looks + 1); assert.equal(sent(), 1);
  }); });
  it("the chain refused it: said as that, with what it may have cost", () => { when(() => { engine.send = async () => { throw new Error(`recovery UserOp reverted on-chain: ${TX}`); }; }); return out({}, async (p) => { await toPaper(p); await p.tap("Send it all"); await settle(6); has(p, "The chain refused it.", "Nothing went to that address. A small fee may be spent."); hasNot(p, "Gone."); assert.ok(!p.find("Try again")); }); });
  it("more lies in another vault: that is offered, from the beginning", () => {
    when(() => { const v = inVault() as { classVaults: object[] }; engine.look = async () => found({ ...v, classVaults: [...v.classVaults, { vault: OTHER, version: 1, holdings: [{ symbol: "FROG", token: MOSS, amount: "9000" }], note: null }] }); });
    return out({}, async (p) => { await toPaper(p); assert.ok(p.find("Send these")); await p.tap("Send these"); await settle(6); has(p, "More of yours lies in another vault."); const looks = engine.looks.length; await p.tap("Take that out too"); await settle(8); assert.equal(engine.looks.length, looks + 1); has(p, "Everything I can send from here."); assert.equal(sent(), 1); });
  });
});

/**
 * The way out once knew an account only when this browser had saved it. Whoever signed in somewhere new was told that this
 * browser doesn't hold that wallet, about their own money, with a million of a coin one press away.
 */
describe("an account nobody named", () => {
  const nothing = () => when(() => { engine.look = async () => found({ balances: [], gasWei: 0n, nativeRecoverableWei: 0n, nativeReserveWei: 0n }); }), WORKED = "Nobody named this account for me, so I worked it out. A coin you added yourself may be missing here.";
  it("is worked out from the sign-in: which one it is stands there, and what may be missing", () => out(stopped(null), (p) => { assert.equal(engine.looks.length, 1, p.text()); assert.equal(engine.looks[0]!.smartAccount.toLowerCase(), BOX.toLowerCase()); assert.equal(engine.looks[0]!.ownerAccount?.address, ME); has(p, "Everything I can send from here.", "The account of this sign-in:", WORKED); assert.ok(p.text().toLowerCase().includes(BOX.toLowerCase()), "whole"); hasNot(p, "this key opens"); assert.equal(sent(), 0); }, { answer: chainSays }));
  it("and holds nothing: that is said of the account of this sign-in, or of this key, and not of all they have", async () => {
    nothing(); await out(stopped(null), (p) => { has(p, "Nothing at the account this sign-in owns.", WORKED, "I have a recovery key"); hasNot(p, "This account is empty.", "this key owns"); }, { answer: chainSays });
    nothing(); await out({ signedIn: false }, async (p) => { await p.tap("I have a recovery key"); await settle(6); await p.write("Your recovery key", KEY); await p.tap("Take a look"); await settle(8); has(p, "Nothing at the account this key owns.", "The account this key opens:", WORKED); hasNot(p, "This account is empty.", "this sign-in owns"); }, { wallet: null, answer: chainSays });
  });
  it("one that the server names is said to be neither", () => { nothing(); return out({ status: { balances: { ethWei: "0", cashUsdg: "0", vaultUsdg: "0" } } }, (p) => { has(p, "This account is empty."); hasNot(p, WORKED, "this sign-in owns", "this key owns"); }); });
  it("the server can't be read: the permission saved in this browser names it, and the sign-in signs", () => {
    const SAVED = "0x05a198A677Fbcd8f5c168d397Fa7ef5eB6D65487";
    return out({ failed: true }, (p) => { assert.equal(engine.looks.length, 1, p.text()); assert.equal(engine.looks[0]!.smartAccount, SAVED); assert.equal(engine.looks[0]!.ownerAccount?.address, ME); has(p, "Everything I can send from here."); hasNot(p, WORKED); assert.equal(p.container.querySelectorAll("input[type=password]").length, 0, "whoever signed in is asked for no key"); }, { answer: (url) => (url.endsWith("/api/recover") ? Response.json({ hasStoredKey: false, hasBundler: false, clientSide: true, chainId: 4663 }) : null), before: (w) => w.localStorage.setItem("merrymen.grant.v1", JSON.stringify({ smartAccount: SAVED, owner: ME, chainId: 4663, grantTokens: [GRUB], caps: { perTradeUsdg: 10, dailyUsdg: 50 }, binding: { version: "privy-did-owner-v1" } })) });
  });
  it("nobody answers at all: nothing was sent, it can be asked again, and a key that is here goes to nobody", () => out({ failed: true }, async (p) => {
    has(p, "I can't look into the account just now. Nothing was sent.", "I can't reach Merrymen just now."); await p.tap("Try again"); await settle(6); has(p, "Nothing was sent."); assert.equal(engine.looks.length, 0);
    const reads = p.sent.filter((x) => x.url.endsWith("/api/recover")); assert.ok(reads.length > 1, "asked again"); assert.ok(p.sent.every((x) => x.method === "GET" && x.body === null), JSON.stringify(p.sent)); assert.ok(!JSON.stringify(p.sent).includes(KEY.slice(2, 40)));
  }, { wallet: null, before: () => giveKey(KEY, 4663) }));
});

describe("whose hand signs", () => {
  it("a stopped owner, with the account the server still names", () => out(stopped({ smartAccount: BOX, chainId: 4663, owner: ME }), async (p) => { assert.equal(engine.looks[0]?.smartAccount, BOX); has(p, "Everything I can send from here."); await toPaper(p); await p.tap("Send it all"); await settle(6); has(p, "Gone."); hasNot(p, "I may still trade"); assert.equal(sent(), 1); }));
  it("a new browser: signed in with us, and the wallet isn't here", () => out({}, (p) => { has(p, "Connect once more, so I can sign.", "The same email or X brings it.", "I have a recovery key"); assert.equal(engine.looks.length, 0); assert.equal(p.container.querySelectorAll("input,textarea").length, 0); }, { wallet: null }));
  it("while the sign-in service is still coming, nobody is asked to connect again; after four seconds they are", () => out({}, async (p) => { await act(async () => privy.set({ walletsReady: false })); has(p, "Looking for your wallet in this browser."); hasNot(p, "Connect once more"); await wait(4100); has(p, "Connect once more, so I can sign."); }, { wallet: null, late: true }));
  it("the wallet comes while they wait: the look begins by itself", () => out({}, async (p) => { has(p, "Looking for your wallet"); assert.equal(engine.looks.length, 0); await act(async () => privy.set({ walletsReady: true, wallet: ME })); await settle(8); assert.equal(engine.looks.length, 1); has(p, "Everything I can send from here."); }, { wallet: null, late: true }));
  it("an account made with another email or X: both are named, and no key is asked for", () => out({}, (p) => { has(p, "This money belongs to another sign-in.", ...ME.slice(2).match(/.{4}/g)!, ...OTHER.slice(2).match(/.{4}/g)!, "Sign out, and take the other"); assert.equal(engine.looks.length, 0); assert.equal(p.container.querySelectorAll("input,textarea").length, 0); }, { wallet: OTHER }));
  it("nobody signed in is asked first which way they have", () => out({ signedIn: false }, async (p) => { has(p, "First show me that it is yours.", "Sign in", "I have a recovery key"); assert.equal(engine.looks.length, 0); assert.equal(p.container.querySelectorAll("input,textarea").length, 0); }, { wallet: null }));
  it("the holder of a bare key: it opens only when they press, stays in this browser, and says which account it was", async () => {
    await out({ signedIn: false }, async (p) => {
      await p.tap("I have a recovery key"); await settle(6); const field = p.container.querySelector<HTMLInputElement>("input[type=password]"); assert.ok(field, "the key is not shown while it is typed"); await p.write("Your recovery key", "0x1234"); await p.tap("Take a look"); assert.equal(engine.looks.length, 0);
      await p.write("Your recovery key", KEY); assert.equal(engine.looks.length, 0, "not before they ask for it"); await p.tap("Take a look"); await settle(8); assert.equal(engine.looks.length, 1); assert.equal(engine.looks[0]!.ownerKey, KEY); has(p, "The account this key opens:");
      assert.ok(!JSON.stringify(p.sent).includes(KEY.slice(2, 40)), "the key goes to nobody"); assert.ok(!p.dom.window.location.href.includes(KEY.slice(2, 40))); assert.ok(!JSON.stringify({ ...p.dom.window.localStorage, ...p.dom.window.sessionStorage }).includes(KEY.slice(2, 40)), "and is not kept");
    }, { wallet: null, answer: chainSays });
  });
  it("a key handed over by the page that keeps it is only filled in, with its own network: the owner still looks, and only the bow sends", async () => {
    await out({ signedIn: false }, async (p) => {
      has(p, "Its key is here already.", "Nothing is signed by that."); assert.equal(p.container.querySelectorAll("input,textarea").length, 0, "no empty field where a key is known"); assert.ok(!p.container.innerHTML.includes(KEY.slice(2, 40)), "and it is not shown"); assert.equal(engine.looks.length, 0, "opening looks at nothing"); assert.equal(sent(), 0); assert.equal(takeKey(), null, "taken once"); assert.ok(!p.dom.window.location.href.includes(KEY.slice(2, 40)));
      await p.tap("Take a look"); await settle(8); assert.equal(engine.looks.length, 1); assert.equal(engine.looks[0]!.ownerKey, KEY); assert.equal(engine.looks[0]!.chainId, 46630); assert.equal(sent(), 0); assert.ok(!JSON.stringify(p.sent).includes(KEY.slice(2, 40)), "the key goes to nobody");
    }, { wallet: null, answer: chainSays, before: () => giveKey(KEY, 46630) });
  });
  it("whoever wants another key than the one that came along gets the empty field", () => out({ signedIn: false }, async (p) => { await p.tap("Another key"); await settle(6); assert.ok(p.container.querySelector("input[type=password]")); has(p, "Which key opens it?"); assert.equal(engine.looks.length, 0); }, { wallet: null, answer: chainSays, before: () => giveKey(KEY, 4663) }));
  it("a permission made with a recovery key asks for that key and names the account, also where an email or X is signed in", async () => { for (const wallet of [null, ME]) for (const binding of [undefined, { version: "legacy-wallet-owner-v1" }]) await out({ status: { grant: { ...GRANT, binding, owner: OTHER } } }, (p) => { has(p, "Which key opens it?", "This account was made with a recovery key.", ...BOX.slice(2).match(/.{4}/g)!); assert.ok(p.container.querySelector("input[type=password]")); assert.equal(engine.looks.length, 0, "and the sign-in does not try to sign for it"); }, { wallet }); });
});
