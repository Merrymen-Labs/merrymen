/**
 * MY ACCOUNT, THE KEYS AND THE WALLETS FROM BEFORE, for everybody who can stand before them. A key is shown to nobody who
 * did not ask; a sign-in that is the key is never asked for one; and nothing here signs, stops or sends by being opened.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { held, KEY, KEY_OWNER, signing } from "./stand-in-signing";
import { act } from "react";
import { WALL_TOO_WIDE } from "@merrymen/core";
import { BOX, GRANT, ME, settle, type Standing } from "./stand-in";
import { has, hasNot, nothing, OTHER, paper, when, writes, type Page } from "./stand-in-papers";
import { asked, privy } from "./stand-in-privy";
import { toldBy } from "../../kit/test-hand";
import { CONSENT, restoreConsent } from "./consents";

type More = Parameters<typeof paper>[2] & { user?: object };
const at = (where: string) => (s: Standing, look: (p: Page) => void | Promise<void>, { user, ...o }: More = {}) => paper(s, async (p) => { if (user) { await act(async () => privy.set({ user })); await settle(); } await look(p); }, { at: where, ...o });
const you = at("/you"), keys = at("/you#keys"), old = at("/you#old-wallet"), MAIL = { email: { address: "somebody@example.com" } }, fours = (a: string) => a.slice(2).match(/.{4}/g)!;
const rows = (p: Page) => [...p.container.querySelectorAll(".mw-row-t")].map((e) => e.textContent), NONE: Standing = { status: { exists: false, grant: undefined }, equity: null }, KEYED = { ...GRANT, owner: KEY_OWNER, binding: undefined, demoOwnerPrivateKey: KEY };
/** The key is on the page nowhere: not as a word, not in a field, not in a name for a reader. */
const noKey = (p: Page) => { assert.ok(!p.container.innerHTML.includes(KEY.slice(2, 12))); };
/** A wallet from before, as this browser keeps it. */
const KEPT = { smartAccount: OTHER, owner: KEY_OWNER, chainId: 4663, demoOwnerPrivateKey: KEY, caps: GRANT.caps, grantedAt: 1, expiresAt: 2, sessionKeyAddress: "0x9f00000000000000000000000000000000000009", serialized: "" };
const withKept = (more: object = {}) => ({ keep: (w: Window) => { w.localStorage.setItem("merrymen.grant.archive.v1.1", JSON.stringify({ ...KEPT, ...more })); } });

describe("my account", () => {
  it("the letter is addressed to them, as they signed in", async () => {
    await you({}, (p) => { has(p, "This is you.", "You sign in with this email.", "somebody@example.com"); assert.deepEqual(rows(p).slice(0, 4), ["Keys", "$MERRYMEN", "Bring back an old wallet", "Dress Robin"]); nothing(p); }, { user: MAIL });
    await you({}, (p) => { has(p, "You sign in with this name on X.", "@robin_hood"); hasNot(p, "email"); }, { user: { twitter: { username: "robin_hood" } } });
    await you({}, (p) => { has(p, "You sign in with a wallet.", "Your own wallet"); hasNot(p, "@", "email"); });
  });
  it("the address of the sign-in is behind a word, and is not where money goes", () => you({}, async (p) => { hasNot(p, fours(ME)[0]!); await p.tap("The address of your sign-in"); has(p, ...fours(ME), "It only says who you are.", "Money for Robin goes to another address: Add money."); assert.equal(p.find("Add money")?.getAttribute("href"), "/deposit"); }, { user: MAIL }));
  it("signing out says what it doesn't do, asks once, and only then does it", () => you({}, async (p) => {
    has(p, "That doesn't stop Robin."); await p.tap("Sign out"); has(p, "Sign out?", "That doesn't stop me. To stop me, use Stop first."); nothing(p); assert.ok(!asked.includes("logout")); hasNot(p, "stays in this browser");
    await p.tap("Stay signed in"); hasNot(p, "Sign out?"); await p.tap("Sign out"); await p.tap("Sign out"); await settle(8); assert.ok(asked.includes("logout")); assert.deepEqual(writes(p).map((s) => [s.method, s.url]), [["POST", "/api/auth/logout"]]); assert.deepEqual(signing.did, []);
  }, { user: MAIL }));
  it("whoever keeps a key here is told that it stays, before they sign out", () => you({}, async (p) => { await p.tap("Sign out"); has(p, "Your recovery key stays in this browser. Whoever uses it next can find it."); noKey(p); nothing(p); }, { browser: KEYED, grant: { ...KEYED, demoOwnerPrivateKey: undefined }, kept: true }));
  it("nobody signed in: a way in, no letter, nothing to sign out of", () => you({ signedIn: false }, (p) => { has(p, "Sign in to see your account."); hasNot(p, "This is you.", "Sign out"); assert.deepEqual(rows(p), []); nothing(p); }, { wallet: null }));
  it("without an agent: a way to one, and no agent's name anywhere", () => you(NONE, (p) => { assert.deepEqual(rows(p), ["Meet yours", "Keys", "$MERRYMEN", "Bring back an old wallet"]); hasNot(p, "That doesn't stop", "Dress"); nothing(p); }, { grant: null, user: MAIL }));
  it("what nobody could read is said, and the keys of this browser are there all the same", () => you({ failed: true }, (p) => { hasNot(p, "This is you.", "Sign in to see"); assert.deepEqual(rows(p), ["Keys"]); assert.ok(p.find("Try again")); nothing(p); }, { down: true }));
  it("on one's own machine nobody is signed in or out", () => you({ hosted: false }, (p) => { has(p, "This install is yours."); hasNot(p, "Sign out", "The address of your sign-in"); nothing(p); }, { hosted: false, wallet: null }));
});

describe("what opens the money", () => {
  it("a sign-in: no key to write down, and none is asked for", () => keys({}, (p) => { has(p, "Your email is the key.", "We have no copy and can't replace it.", ...fours(BOX)); assert.equal(p.container.querySelector("input"), null); nothing(p); }, { user: MAIL }));
  it("with X it says X", () => keys({}, (p) => { has(p, "Your X account is the key."); hasNot(p, "email"); }, { user: { twitter: { username: "robin_hood" } } }));
  it("another sign-in than this one: which it was, whole", () => keys({}, (p) => { has(p, "Another sign-in is the key.", ...fours(ME), ...fours(BOX)); hasNot(p, "Your sign-in is the key."); nothing(p); }, { wallet: OTHER }));
  it("a recovery key lies here: shown only when asked, and put away again", () => keys({}, async (p) => { has(p, "A recovery key opens your account."); noKey(p); await p.tap("Show it"); has(p, ...fours(KEY)); await p.tap("Hide it"); noKey(p); nothing(p); }, { browser: KEYED, grant: { ...KEYED, demoOwnerPrivateKey: undefined }, kept: true, user: MAIL }));
  it("one that nobody wrote down yet: that comes before anything else", () => keys({}, (p) => { assert.ok(p.container.querySelector(".mny-key,.mw-tick,[type=checkbox]")); hasNot(p, "is the key."); noKey(p); nothing(p); }, { browser: KEYED, grant: { ...KEYED, demoOwnerPrivateKey: undefined } }));
  it("a key that is somewhere else: said so, with what that means for more money, and the way to bring it", () => keys({}, (p) => { has(p, "that key isn't in this browser.", "If you have it nowhere, don't put money into this account."); assert.equal(p.find("Bring it here")?.getAttribute("href"), "/you#old-wallet"); assert.equal(p.find("Take money out")?.getAttribute("href"), "/withdraw"); hasNot(p, "is the key."); nothing(p); }, { grant: { ...KEYED, demoOwnerPrivateKey: undefined } }));
  it("nobody could read it: no word that there is none", () => keys({ failed: true }, (p) => { has(p, "I can't say which key opens your account."); hasNot(p, "is the key.", "There is no"); assert.ok(p.find("Try again")); nothing(p); }, { down: true }));
});

describe("the wallets this browser still keeps", () => {
  const before = (more: object = {}) => ({ before: withKept(more).keep, user: MAIL });
  it("each with its whole address and what lies there; its key only when asked", async () => {
    when(() => { signing.funds = async (a) => (a.toLowerCase() === OTHER ? { gasWei: 400_000_000_000_000n, usdg: 7.5, usdgUnits: 7_500_000n } : { gasWei: 0n, usdg: 0, usdgUnits: 0n }); });
    await keys({}, async (p) => { has(p, ...fours(OTHER), "$7.50", "0.0004"); noKey(p); await p.tap("Show its recovery key"); has(p, ...fours(KEY)); nothing(p); }, before());
  });
  it("what couldn't be read is not empty, and its money can still be taken out", async () => { when(() => { signing.funds = async () => { throw new Error("no answer"); }; }); await keys({}, (p) => { has(p, "That does not mean it is empty."); hasNot(p, "No dollars", "$0"); assert.ok(p.find("Take its money out")); }, before()); });
  it("taking its money out goes to that page with the key filled in, and draws nothing there", async () => {
    when(() => { signing.funds = async () => ({ gasWei: 400_000_000_000_000n, usdg: 7.5, usdgUnits: 7_500_000n }); });
    await keys({}, async (p) => { await p.tap("Take its money out"); assert.equal(p.dom.window.location.pathname, "/withdraw"); assert.ok(!p.dom.window.location.href.includes(KEY.slice(2, 12))); nothing(p); }, before());
  });
});

describe("bringing back an old wallet", () => {
  const LOOK = () => { signing.look = async () => ({ smartAccount: OTHER, owner: KEY_OWNER }); signing.funds = async () => ({ gasWei: 900_000_000_000_000n, usdg: 3, usdgUnits: 3_000_000n }); }, KEYFIELD = "Your recovery key";
  /** A login whose service keeps no account now: a newcomer, or somebody who threw the last permission away. */
  const clear = (look: (p: Page) => void | Promise<void>, more: More = {}) => old(NONE, look, { grant: null, ...more });
  const opened = async (p: Page) => { await p.write(KEYFIELD, KEY); await p.tap("Take a look"); await settle(8); };
  it("half a key can't be looked at, and says how long a whole one is", () => old({}, async (p) => { await p.write(KEYFIELD, "0x1234"); await p.tap("Take a look"); assert.deepEqual(signing.did, []); assert.ok(toldBy(p.find("Take a look")!).length > 3); nothing(p); }));
  it("looking signs nothing and sends the key nowhere", async () => { when(LOOK); await old({}, async (p) => { await opened(p); assert.deepEqual(signing.did, ["look 4663"]); assert.equal(writes(p).length, 0); assert.ok(!JSON.stringify(p.sent).includes(KEY.slice(2, 12))); has(p, ...fours(OTHER), "$3 and 0.0009 ETH are in it."); }); });
  it("what is in it and could not be read is called that, and not empty; only a look that came back with nothing says so", async () => {
    when(() => { LOOK(); signing.funds = async () => { throw new Error("no answer"); }; }); await old({}, async (p) => {
      await opened(p); has(p, "I couldn't read what is in it. That does not mean it is empty."); hasNot(p, "No dollars and no ETH in it."); signing.funds = async () => ({ gasWei: 0n, usdgUnits: 0n, usdg: 0 });
      await p.tap("Look again"); await settle(6); has(p, "No dollars and no ETH in it. Coins would not show here."); hasNot(p, "I couldn't read what is in it."); assert.deepEqual(signing.did, ["look 4663", "look 4663"]); assert.equal(writes(p).length, 0);
    });
  });
  it("a login that has another account now signs nothing here: our service would refuse it, so no bow is drawn and what has to go first is named", async () => {
    when(LOOK); await old({}, async (p) => {
      await opened(p); has(p, "Robin has another account now, and we keep one for each login."); hasNot(p, "moves into this one", CONSENT.realFunds, "So these are the ones you sign now"); assert.ok(!p.find("Bring it back")); assert.equal(p.container.querySelector(".mw-bow"), null);
      assert.equal(p.find("take the money out")?.getAttribute("href"), "/withdraw"); assert.equal(p.find("discard its permission")?.getAttribute("href"), "/grant#permission-security"); assert.deepEqual(signing.did, ["look 4663"]); assert.equal(writes(p).length, 0);
    });
  });
  it("its money still comes out with the key alone: the key goes along in the memory of the tab, not in the address", async () => { when(LOOK); await old({}, async (p) => { await opened(p); await p.tap("Take its money out"); assert.equal(p.dom.window.location.pathname, "/withdraw"); assert.ok(!p.dom.window.location.href.includes(KEY.slice(2, 12))); assert.equal(writes(p).length, 0); assert.ok(!JSON.stringify(p.sent).includes(KEY.slice(2, 12))); }); });
  it("the key of the present account: it is said whose it is, and the bow is drawn", async () => { when(() => { LOOK(); signing.look = async () => ({ smartAccount: BOX, owner: KEY_OWNER }); }); await old({}, async (p) => { await opened(p); has(p, "That is Robin's account."); hasNot(p, "has another account now"); assert.ok(p.find("Bring it back")); assert.equal(writes(p).length, 0); }); });
  it("the present account, signed for the test network and brought back for the real one: the fee is due on both, each stands there with the whole address, and test ETH has its tap", async () => {
    when(() => { LOOK(); signing.look = async () => ({ smartAccount: BOX, owner: KEY_OWNER }); }); await old({ status: { grant: { ...GRANT, chainId: 46630 } } }, async (p) => {
      await p.tap("For experts"); await p.tap("Robinhood Chain"); await opened(p); assert.deepEqual(signing.did, ["look 4663"]); has(p, "It is ended on both networks, and each costs a little ETH of its own. Money doesn't move between them.", restoreConsent([46630, 4663]), CONSENT.realFunds);
      const to = [...p.container.querySelectorAll(".mny-fees .mny-to")]; assert.equal(to.length, 2); for (const t of to) assert.ok(t.textContent!.replace(/\s/g, "").toLowerCase().includes(BOX.toLowerCase()), t.textContent!); assert.deepEqual(to.map((t) => t.querySelector("a")?.getAttribute("href") ?? null), ["https://faucet.testnet.chain.robinhood.com", null]); assert.equal(writes(p).length, 0);
    }, { grant: { ...GRANT, chainId: 46630 } });
  });
  it("on somebody's own machine the agent moves over, and what lies in the present account stays there", async () => { when(LOOK); await old({ hosted: false }, async (p) => { await opened(p); has(p, "Robin moves into this one.", "What lies in the account you have now stays there."); assert.equal(p.find("Take it out")?.getAttribute("href"), "/withdraw"); }, { hosted: false }); });
  it("our service says no because it keeps another account this browser knows nothing of: nothing was signed, and the way out is named", async () => {
    when(LOOK); await clear(async (p) => {
      await opened(p); await p.tap(CONSENT.realFunds); await p.tap(restoreConsent([4663])); await p.tap("Bring it back"); await settle(12);
      has(p, "It isn't back.", "Your permission changed in another tab.", "Nothing new was signed.", "Our service may still keep another account for this login."); hasNot(p, "It is back."); assert.equal(p.find("discard its permission")?.getAttribute("href"), "/grant#permission-security"); assert.deepEqual(signing.did.filter((d) => /end|make/.test(d)), []);
    }, { stop: () => Response.json({ error: "Your permission changed in another tab. Reload your wallet before replacing it." }, { status: 409 }) });
  });
  it("both boxes, word for word as they always were, and no bow without them", async () => {
    when(LOOK); await clear(async (p) => {
      await opened(p); has(p, CONSENT.realFunds, restoreConsent([4663])); await p.tap("Bring it back"); assert.deepEqual(signing.did, ["look 4663"]); assert.match(toldBy(p.find("Bring it back")!), /[Tt]ick/);
      await p.tap(CONSENT.realFunds); await p.tap("Bring it back"); assert.deepEqual(signing.did, ["look 4663"]); await p.tap(restoreConsent([4663])); await settle(6); assert.deepEqual(signing.did, ["look 4663"], "a tick draws nothing");
    });
  });
  it("one bow: the fee, the trial of the new one, the stop, the end of the old one, the new one, in that order and once", async () => {
    when(LOOK); await clear(async (p) => {
      await opened(p); await p.tap(CONSENT.realFunds); await p.tap(restoreConsent([4663])); const bow = p.find("Bring it back")!; await p.tap("Bring it back"); await act(async () => { bow.click(); bow.click(); }); await settle(14);
      assert.deepEqual(signing.did.filter((d) => d !== "look 4663"), ["fee 4663", "trial", "stop", "end 4663", "make"]); assert.equal(signing.made.length, 1); assert.equal(signing.made[0]!.chainId, 4663); has(p, "It is back."); noKey(p); assert.equal(p.find("Your permission")?.getAttribute("href"), "/grant");
      assert.ok(!JSON.stringify(p.sent).includes(KEY.slice(2, 12)), "the key never leaves");
    });
  });
  it("while it is signed nobody leaves, and the hoops say where it is", async () => {
    const over = held<{ transactionHash: string; validNonceFrom: number }>(); when(() => { LOOK(); signing.end = async (_w, say) => { say("Waiting for the revocation receipt. Your wallet and recovery access are kept."); return over.wait; }; });
    await clear(async (p) => {
      await opened(p); await p.tap(CONSENT.realFunds); await p.tap(restoreConsent([4663])); await p.tap("Bring it back"); await settle(8); const states = () => [...p.container.querySelectorAll(".mw-hoop")].map((e) => e.getAttribute("data-state")); assert.deepEqual(states(), ["done", "done", "now", "todo", "todo"]); assert.ok(!p.find("Back")); hasNot(p, "It is back.");
      await act(async () => { p.dom.window.history.back(); await new Promise((r) => setTimeout(r, 30)); }); assert.deepEqual(states(), ["done", "done", "now", "todo", "todo"]); await act(async () => over.go({ transactionHash: "0x1", validNonceFrom: 2 })); await settle(10); has(p, "It is back.");
    });
  });
  it("the chain says no: which step broke, that the agent is stopped, and no word that it is back", async () => {
    when(() => { LOOK(); signing.look = async () => ({ smartAccount: BOX, owner: KEY_OWNER }); signing.end = async () => { throw new Error("The owner said no."); }; }); await old({}, async (p) => { await opened(p); await p.tap(CONSENT.realFunds); await p.tap(restoreConsent([4663])); await p.tap("Bring it back"); await settle(12); has(p, "The owner said no."); hasNot(p, "It is back."); assert.equal(signing.made.length, 0); assert.ok(p.container.querySelector(".mw-hoop[data-state=failed]")); });
  });
  it("no ETH for the fee: nothing was begun, and no step is accused", async () => {
    when(() => { LOOK(); signing.fee = async () => { throw new Error("Not enough ETH for the revocation."); }; }); await clear(async (p) => { await opened(p); await p.tap(CONSENT.realFunds); await p.tap(restoreConsent([4663])); await p.tap("Bring it back"); await settle(12); has(p, "Not enough ETH for the revocation."); hasNot(p, "It is back."); assert.deepEqual(signing.did.filter((d) => /stop|end|make/.test(d)), []); assert.equal(p.container.querySelector(".mw-hoop"), null); });
  });
  it("too long for the account: fewer coins, not smaller amounts, and the way to the ones that were added", async () => {
    when(() => { LOOK(); signing.make = async () => { throw new Error(`${WALL_TOO_WIDE}: installing it would need about 9,000,000 gas.`); }; }); await clear(async (p) => { await opened(p); await p.tap(CONSENT.realFunds); await p.tap(restoreConsent([4663])); await p.tap("Bring it back"); await settle(12); has(p, "installing it would need about 9,000,000 gas.", "Smaller amounts don't make it shorter. Fewer of the coins you added do."); hasNot(p, "It is back."); assert.equal(p.find("Take some coins out")?.getAttribute("href"), "/settings#token"); });
  });
  it("whoever goes away takes the typed key along: it doesn't wait on the page", async () => { when(LOOK); await clear(async (p) => { await opened(p); await p.tap("Back"); await settle(); await p.tap(/^Bring back an old wallet/); await settle(); noKey(p); assert.equal(p.container.querySelector<HTMLInputElement>("input")?.value ?? "", ""); hasNot(p, ...fours(OTHER).slice(0, 1).map((x) => x + " " + x)); }); });
  it("nobody signed in: sign in first, or only take its money out", () => old({ signedIn: false }, (p) => { assert.equal(p.find("Take money out")?.getAttribute("href"), "/withdraw"); assert.ok(!p.find("Take a look")); has(p, "Sign in first."); nothing(p); }, { wallet: null }));
});
