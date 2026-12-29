/**
 * THE WAY OUT IS OPEN FROM ANY BROWSER.
 *
 * The old panel knew an account only when this browser had saved it, so an
 * owner who signed in with email somewhere new was told "this browser doesn't
 * hold that wallet" about their own money. These drive the real hook in a real
 * DOM: which account is looked at, who signs, which coins are asked about, what
 * the question says, and what may be claimed when a send goes wrong. Nothing
 * here reaches a chain; the engine's plan is injected and the withdrawal stops
 * at the site's challenge, which is asked for before anything is sent.
 *
 * What a page says about all this, that an empty account is only "the one of
 * this sign-in" where nobody named it, and that what could not be read is no
 * nothing, is read off the page itself in places/money/out.test.ts.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act, createElement } from "react";
import { privateKeyToAccount } from "viem/accounts";
import { chainForId, explorerFor, GRANT_TRENCHER } from "@merrymen/core";
import { derivingChain } from "@/lib/canonical-wall-fixture";
import type { BrowserPlan, BrowserWallet } from "@/lib/recover-client";
import { json, testDom } from "@/terminal/test-dom";
import { accountOfSigner } from "./account-of-signer";
import { useRecover, type RecoverOptions } from "./useRecover";

const KEY = `0x${"42".repeat(32)}` as const, LEGACY_KEY = `0x${"51".repeat(32)}` as const;
const me = privateKeyToAccount(KEY), legacy = privateKeyToAccount(LEGACY_KEY);
const ACCOUNT = `0x${"a1".repeat(20)}`, ELSEWHERE = `0x${"b2".repeat(20)}`, DEST = `0x${"77".repeat(20)}`;
const HANK = `0x${"c3".repeat(20)}`, PEPE = `0x${"d4".repeat(20)}`, WIF = `0x${"e5".repeat(20)}`;
const SLOT = "merrymen.grant.v1";
const byEmail = { version: "privy-did-owner-v1" };
const signedIn = { account: me, did: "did:privy:me" };
const server = { smartAccount: ACCOUNT, chainId: 4663, owner: me.address, grantTokens: [HANK], binding: byEmail };

const chain = derivingChain();
let page: ReturnType<typeof testDom>;
let api: ReturnType<typeof useRecover>;
let looked: BrowserWallet[], tickets: { chainId?: number }[], asked: string[];
/** What the site answers when a withdrawal asks for its challenge. */
let challenge: () => Response | Promise<Response>;
/** What `/api/recover` says of itself: a hosted site leaves the work to the browser. */
let context: Record<string, unknown>;
/** What a self-hosted site answers to a withdrawal it makes itself, and what it was sent. */
let selfHosted: () => Response | Promise<Response>;
let posted: Record<string, unknown>[];
/** What the site answers to the opening read, and every request there was, of any kind. */
let opening: () => Response | Promise<Response>;
let net: { method: string; url: string; all: string }[];
let holds: Partial<BrowserPlan>;
const realFetch = globalThis.fetch;

beforeEach(() => {
  page = testDom();
  looked = []; tickets = []; asked = []; holds = {}; posted = []; net = [];
  context = { hasStoredKey: false, hasBundler: false, clientSide: true };
  opening = () => json(context);
  selfHosted = () => json({}, 500);
  challenge = () => json({}, 503);
  chain.state.down = false;
  chain.install();
  const rpc = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    net.push({ method: init?.method ?? "GET", url, all: `${url} ${JSON.stringify(init?.headers ?? {})} ${String(init?.body ?? "")}`.toLowerCase() });
    if (url === "/api/recover") {
      if (init?.method !== "POST") return opening();
      posted.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      return selfHosted();
    }
    if (url === "/api/recover/ticket") {
      if (init?.method !== "POST") return challenge();
      tickets.push(JSON.parse(String(init.body)) as { chainId?: number });
      return json({ error: "the site would not issue a recovery ticket" }, 401);
    }
    return rpc(input, init);
  }) as typeof fetch;
});
afterEach(async () => {
  await page.close();
  chain.restore();
  globalThis.fetch = realFetch;
});

const planFn = (async (w: BrowserWallet) => {
  looked.push(w);
  return {
    smartAccount: w.smartAccount, ownerAddress: me.address, balances: [{ symbol: "USDG", amount: "20.000000" }], gasWei: 1n,
    nativeRecoverableWei: 0n, nativeReserveWei: 1n, unreadable: [], classVault: null, classHoldings: [], classNote: null,
    classVaults: [], needsGas: false, ...holds,
  } as unknown as BrowserPlan;
}) as RecoverOptions["planFn"];
const ask = (words: string) => { asked.push(words); return true; };

function Probe(props: RecoverOptions) { api = useRecover(props); return null; }
/** Open the door, and wait until it knows whose money this is. */
async function open(props: Partial<RecoverOptions> = {}) {
  await page.render(createElement(Probe, { privyOwner: signedIn, planFn, ask, ...props }));
  await act(async () => { await api.expand(); });
  await act(async () => {});
}
const look = () => act(async () => { api.check(); });
const send = async () => {
  await act(async () => { api.setTo(DEST); });
  await act(async () => { api.recover(); });
};
const save = (grant: Record<string, unknown>) => localStorage.setItem(SLOT, JSON.stringify(grant));

describe("an email or X owner in a new browser", () => {
  it("looks at the account the server names, signs with the sign-in, and saves nothing here", async () => {
    await open({ server });
    assert.equal(api.hand?.hand, "sign-in");
    await look();
    assert.equal(api.error, null);
    assert.deepEqual(looked.map((w) => [w.smartAccount, w.chainId, w.grantTokens, w.ownerAccount?.address, w.ownerKey]), [[ACCOUNT, 4663, [HANK], me.address, undefined]]);
    assert.equal(api.smartAccount, ACCOUNT);
    assert.equal(api.fromSignIn, false);
    assert.equal(localStorage.length, 0, "a server copy never becomes this browser's permission");
  });

  it("is not stopped by a permission somebody else saved here", async () => {
    save({ smartAccount: ELSEWHERE, owner: legacy.address, chainId: 4663, grantTokens: [WIF], caps: {} });
    await open({ server });
    await look();
    assert.deepEqual(looked.map((w) => [w.smartAccount, w.grantTokens]), [[ACCOUNT, [HANK]]]);
  });

  it("asks about every coin either list names, once, and about the ones pasted", async () => {
    save({ smartAccount: ACCOUNT.toUpperCase().replace("0X", "0x"), owner: me.address, chainId: 4663, grantTokens: [WIF, HANK], caps: {} });
    await open({ server: { ...server, grantTokens: [HANK.toUpperCase().replace("0X", "0x"), PEPE] }, alsoLook: [DEST, WIF] });
    await look();
    assert.deepEqual(looked[0]!.grantTokens, [WIF, HANK, PEPE, DEST]);
  });

  it("a coin list saved for another network is not this account's", async () => {
    save({ smartAccount: ACCOUNT, owner: me.address, chainId: 46630, grantTokens: [WIF], caps: {} });
    await open({ server });
    await look();
    assert.deepEqual([looked[0]!.chainId, looked[0]!.grantTokens], [4663, [HANK]]);
  });
});

describe("stopped, and nothing saved in this browser", () => {
  it("works the account out from the sign-in, on the network chosen, and says so", async () => {
    await open({ server: null });
    assert.deepEqual(api.hand, { hand: "sign-in", account: null });
    await look();
    assert.equal(looked[0]!.smartAccount, (await accountOfSigner(me, 4663, "spot")).smartAccount);
    assert.equal(looked[0]!.ownerAccount?.address, me.address);
    assert.equal(api.fromSignIn, true);
    assert.equal(localStorage.length, 0);
    // Looking again on the test network looks there, not at the first answer.
    await act(async () => { api.setChainId(46630); });
    await look();
    assert.equal(looked[1]!.chainId, 46630);
    // What was looked at last is what is sent, whatever the network box says since.
    await act(async () => { api.setChainId(4663); });
    challenge = () => json({ nonce: "n", message: "m" });
    await send();
    assert.deepEqual(tickets.map((t) => t.chainId), [46630]);
  });

  it("a chain that will not answer is an error, not an empty account", async () => {
    chain.state.down = true;
    await open({ server: null });
    await look();
    for (let i = 0; i < 100 && api.busy; i++) await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    assert.ok(api.error);
    assert.equal(api.known, false);
    assert.equal(looked.length, 0);
    assert.equal(api.busy, null);
  });
});

describe("an account made with a recovery key", () => {
  const theirs = { smartAccount: ACCOUNT, chainId: 4663, owner: legacy.address, grantTokens: [HANK], binding: { version: "legacy-wallet-owner-v1" } };

  it("is opened by that key, typed, although an email sign-in is connected", async () => {
    await open({ server: theirs });
    assert.equal(api.hand?.hand, "key");
    assert.equal(api.privyOwner, null);
    await act(async () => { api.setOwnerKey(LEGACY_KEY); });
    await look();
    assert.deepEqual(looked.map((w) => [w.smartAccount, w.ownerKey, w.ownerAccount, w.chainId, w.grantTokens]), [[ACCOUNT, LEGACY_KEY, undefined, 4663, [HANK]]]);
  });

  it("by the key saved here, once it is known to be theirs: nobody types it", async () => {
    save({ ...theirs, demoOwnerPrivateKey: LEGACY_KEY, caps: {} });
    // Self-hosted: this browser is the owner's. (Hosted asks who signed it: saved-grant-binding.test.ts.)
    await open({ privyOwner: null, server: null, session: { hosted: false, address: null } });
    assert.deepEqual([api.hand?.hand, api.keySavedHere], ["key", true]);
    await look();
    assert.deepEqual(looked.map((w) => [w.smartAccount, w.ownerKey]), [[ACCOUNT, LEGACY_KEY]]);
  });

  it("a key saved here by somebody else is not offered to whoever is signed in", async () => {
    save({ ...theirs, demoOwnerPrivateKey: LEGACY_KEY, caps: {} });
    await open({ privyOwner: null, server: null, session: { hosted: true, address: ELSEWHERE } });
    assert.equal(api.keySavedHere, false);
    assert.notEqual(api.hand?.account?.smartAccount, ACCOUNT);
    await look();
    assert.equal(looked.length, 0, "and it opens nothing");
  });
});

describe("a recovery key that nothing else knows", () => {
  const own = async (chainId = 4663) => (await accountOfSigner(legacy, chainId, "spot")).smartAccount;
  const everywhere = () => net.filter((r) => r.all.includes(LEGACY_KEY.slice(2))).map((r) => `${r.method} ${r.url}`);
  const visitor = { privyOwner: null, server: null, session: { hosted: true, address: null } };

  it("opens the account it owns, in a browser that has never seen it, and stays here", async () => {
    await open({ ...visitor, alsoLook: [WIF] });
    assert.deepEqual([api.hand, api.askForKey], [{ hand: "key", account: null }, true]);
    await act(async () => { api.setOwnerKey(`  ${LEGACY_KEY} `); });
    await look();
    const mine = await own();
    assert.deepEqual(looked.map((w) => [w.smartAccount, w.ownerKey, w.ownerAccount, w.chainId, w.grantTokens]), [[mine, LEGACY_KEY, undefined, 4663, [WIF]]]);
    assert.deepEqual([api.smartAccount, api.fromKey, api.fromSignIn, api.error], [mine, true, false, null]);
    challenge = () => json({ nonce: "n", message: "m" });
    await send();
    assert.deepEqual([tickets.length, asked.length], [1, 1]);
    assert.ok(net.length > 3, "the chain was asked for the address, and the site for its challenge");
    assert.deepEqual(everywhere(), []);
    assert.equal(localStorage.length, 0);
  });

  it("on the network that was chosen", async () => {
    await open({ ...visitor, initialOwnerKey: LEGACY_KEY });
    await act(async () => { api.setChainId(46630); });
    await look();
    const there = new URL(chainForId(46630).rpcUrls.default.http[0]!).host;
    assert.deepEqual([...new Set(net.map((r) => new URL(r.url).host))], [there], "asked there, and nowhere else");
    assert.deepEqual(looked.map((w) => [w.smartAccount, w.chainId]), [[await own(46630), 46630]]);
  });

  it("is asked for by whoever says they have one, also signed in with email, and opens its own account and not theirs", async () => {
    save({ ...server, caps: {} });
    for (const privyOwner of [signedIn, null]) {
      looked = [];
      await page.remount(createElement(Probe, { planFn, ask, privyOwner, server, session: { hosted: true, address: me.address }, byKey: true }));
      await act(async () => { await api.expand(); });
      await act(async () => {});
      assert.deepEqual([api.hand?.hand, api.privyOwner, api.askForKey, api.canLook], ["key", null, true, false]);
      await act(async () => { api.setOwnerKey(LEGACY_KEY); });
      await look();
      assert.deepEqual(looked.map((w) => [w.smartAccount, w.ownerKey, w.grantTokens]), [[await own(), LEGACY_KEY, undefined]]);
    }
  });

  it("and theirs with all its coins, when the server's account was made with that very key", async () => {
    await open({ byKey: true, server: { smartAccount: ACCOUNT, chainId: 4663, owner: legacy.address.toLowerCase(), grantTokens: [HANK] }, session: { hosted: true, address: me.address } });
    await act(async () => { api.setOwnerKey(LEGACY_KEY); });
    await look();
    assert.deepEqual([looked.map((w) => [w.smartAccount, w.grantTokens]), api.fromKey], [[[ACCOUNT, [HANK]]], false]);
  });

  it("without that wish the account the server names stays the one that is meant: another key does not open it", async () => {
    await open({ server: { smartAccount: ACCOUNT, chainId: 4663, owner: ELSEWHERE }, privyOwner: null, initialOwnerKey: LEGACY_KEY });
    await look();
    assert.deepEqual(looked.map((w) => w.smartAccount), [ACCOUNT], "the engine is the one to refuse it, by name");
  });

  it("is asked for although one's own install stores another one, and that one is told", async () => {
    context = { hasStoredKey: true, hasBundler: true, smartAccount: ELSEWHERE, chainId: 4663, balances: [{ symbol: "USDG", amount: "20" }] };
    selfHosted = () => json({ smartAccount: ACCOUNT, ownerAddress: legacy.address, explorer: "https://e", chainId: 4663, balances: [] });
    await open({ byKey: true, privyOwner: null, server: null, session: { hosted: false, address: null } });
    assert.deepEqual([api.askForKey, api.known, api.smartAccount, api.balances], [true, false, undefined, []]);
    await act(async () => { api.setOwnerKey(LEGACY_KEY); });
    await look();
    await send();
    assert.deepEqual(posted, [{ mode: "plan", ownerKey: LEGACY_KEY, chainId: 4663 }, { mode: "sweep", to: DEST, ownerKey: LEGACY_KEY, chainId: 4663, shown: [] }]);
  });

  it("that is none says so, and a chain that does not answer is an error without the key in it", async () => {
    await open(visitor);
    for (const typed of ["0x1234", `0x${"0".repeat(64)}`, `0x${"f".repeat(64)}`]) {
      await act(async () => { api.setOwnerKey(typed); });
      await look();
      assert.deepEqual([api.error, api.busy, looked], ["that isn't a 32-byte owner key (0x + 64 hex chars).", null, []], typed);
    }
    chain.state.down = true;
    await act(async () => { api.setOwnerKey(LEGACY_KEY); });
    await look();
    for (let i = 0; i < 100 && api.busy; i++) await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    assert.ok(api.error);
    assert.ok(!api.error.toLowerCase().includes(LEGACY_KEY.slice(2)));
    assert.deepEqual([api.known, api.busy, looked.length], [false, null, 0]);
  });
});

describe("until it is known whose the saved permission is", () => {
  it("the picture stays reading, and nobody is asked for anything", async () => {
    save({ smartAccount: ACCOUNT, owner: me.address, chainId: 4663, caps: {} });
    const seen: [string, unknown][] = [];
    function Watch(props: RecoverOptions) { api = useRecover(props); seen.push([api.phase, api.hand]); return null; }
    await page.render(createElement(Watch, { privyOwner: signedIn, planFn, ask, session: { hosted: true, address: me.address } }));
    await act(async () => { await api.expand(); });
    assert.equal(api.phase, "form");
    for (const [phase, hand] of seen) assert.equal(phase === "form", hand !== null, "a hand is named exactly when the form is drawn");
    // Not signed by them, so it does not count: the account is worked out instead.
    assert.deepEqual(api.hand, { hand: "sign-in", account: null });
  });
});

describe("what a new drawing is told instead of working it out", () => {
  const site = { hosted: true, address: me.address };
  const byKey = { smartAccount: ACCOUNT, chainId: 4663, owner: legacy.address };
  const told = () => [api.openError, api.askForKey, api.canLook];

  it("a sign-in may look at once, and nobody is asked for a key", async () => {
    await open({ server, session: site });
    assert.deepEqual(told(), [null, false, true]);
    await look();
    assert.equal(api.canLook, true, "and again, when a little ETH has arrived");
  });

  it("a recovery key is asked for only where none is saved, and a look waits for it", async () => {
    await open({ server: byKey, session: site, privyOwner: null });
    assert.deepEqual(told(), [null, true, false]);
    await act(async () => { api.setOwnerKey("0x1234"); });
    assert.equal(api.canLook, false, "half a key");
    await act(async () => { api.setOwnerKey(LEGACY_KEY); });
    assert.equal(api.canLook, true);
    await look();
    assert.equal(api.askForKey, false, "what was looked at is not edited any more");
  });

  it("neither for a sign-in that is not here, nor for another one", async () => {
    await open({ server, session: site, privyOwner: null });
    assert.equal(api.hand?.hand, "connect");
    assert.deepEqual(told(), [null, false, false]);
    await open({ server: { ...server, owner: ELSEWHERE }, session: site });
    assert.equal(api.hand?.hand, "other-sign-in");
    assert.deepEqual(told(), [null, false, false]);
  });

  it("when the opening read got no answer: its sentence, no key box and no look, whatever was typed, until it is asked again", async () => {
    opening = () => Promise.reject(new TypeError("Failed to fetch"));
    await open({ server: byKey, privyOwner: null, initialOwnerKey: LEGACY_KEY });
    assert.deepEqual(told(), ["couldn't reach the recovery service", false, false]);
    context = { hasStoredKey: false, hasBundler: true };
    opening = () => json(context);
    await act(async () => { await api.expand(); });
    assert.deepEqual([api.phase, ...told()], ["form", null, true, true]);
    await act(async () => { await api.expand(); });
    assert.equal(net.length, 2, "an answer is not asked for twice");
  });

  it("a site for many needs no opening read: whoever is signed in there, or signed out, looks although it is down", async () => {
    opening = () => Promise.reject(new TypeError("Failed to fetch"));
    await open({ server, session: site });
    assert.deepEqual([...told(), net.length], [null, false, true, 0]);
    await page.remount(createElement(Probe, { privyOwner: null, planFn, ask, session: { hosted: true, address: null } }));
    await act(async () => { await api.expand(); });
    assert.deepEqual([...told(), net.length], [null, true, false, 0]);
  });

  it("a balance an own install could not read is not an empty account", async () => {
    context = { hasStoredKey: true, hasBundler: true, chainId: 4663, error: "the chain did not answer" };
    await open({ privyOwner: null, server: null, session: { hosted: false, address: null } });
    assert.deepEqual(told(), ["the chain did not answer", false, false]);
    assert.deepEqual([api.empty, api.blind, api.unreadable], [false, true, ["the account"]]);
  });

  it("an own install is told the key, also where this browser has one saved", async () => {
    context = { hasStoredKey: false, hasBundler: true };
    save({ smartAccount: ACCOUNT, owner: legacy.address, chainId: 4663, demoOwnerPrivateKey: LEGACY_KEY, caps: {} });
    selfHosted = () => json({ smartAccount: ACCOUNT, ownerAddress: legacy.address, explorer: "https://e", chainId: 4663, balances: [] });
    await open({ privyOwner: null, server: null, session: { hosted: false, address: null } });
    assert.deepEqual([api.keySavedHere, ...told()], [false, null, true, false]);
    await act(async () => { api.setOwnerKey(LEGACY_KEY); });
    assert.equal(api.canLook, true);
    await look();
    assert.deepEqual([posted.length, api.known, api.askForKey], [1, true, false]);
  });
});

describe("who is told a recovery key", () => {
  const theirs = { smartAccount: ACCOUNT, chainId: 4663, owner: legacy.address, grantTokens: [HANK] };
  const secret = LEGACY_KEY.slice(2).toLowerCase();
  const leaked = () => net.filter((r) => r.all.includes(secret)).map((r) => `${r.method} ${r.url}`);
  /** The ways in which nobody answers. Some of them look like an answer. */
  const silence: Record<string, () => Response | Promise<Response>> = {
    "no connection": () => Promise.reject(new TypeError("Failed to fetch")),
    "the host's own error": () => json({ status: "error", code: 502, message: "Application failed to respond" }, 502),
    "an error in the shape of an answer": () => json({ hasStoredKey: false, hasBundler: true }, 500),
    "a page": () => new Response("<!doctype html><p>Back soon", { status: 200 }),
    "nothing": () => json(null),
    "something else": () => json({ ok: true }),
  };
  /** Every press there is, also the ones no drawing offers just now. */
  const pressAll = async () => {
    await act(async () => { api.setTo(DEST); });
    for (const press of [() => api.check(), () => void api.checkPasted(), () => api.recover(), () => void api.sweep()]) { await act(async () => { press(); }); await act(async () => {}); }
  };

  it("nobody, while nothing has said whose machine this is: the question is asked again, without it", async () => {
    for (const [how, answer] of Object.entries(silence)) {
      net = []; opening = answer;
      await page.remount(createElement(Probe, { privyOwner: null, planFn, ask, server: theirs, initialOwnerKey: LEGACY_KEY }));
      await act(async () => { await api.expand(); });
      await pressAll();
      assert.deepEqual([leaked(), [...new Set(net.map((r) => `${r.method} ${r.url}`))]], [[], ["GET /api/recover"]], how);
      assert.deepEqual([api.busy, api.known, api.unsure], [null, false, false], how);
    }
    assert.deepEqual([looked, posted], [[], []]);
    await act(async () => { api.check(); });
    assert.equal(api.error, "couldn't reach the recovery service.");
  });

  it("nor a site for many, whatever it answers and whatever was typed: the browser looks and signs by itself", async () => {
    for (const [how, answer] of [...Object.entries(silence), ["an install's answer", () => json({ hasStoredKey: false, hasBundler: true })] as const]) {
      net = []; looked = []; opening = answer; challenge = () => json({ nonce: "n", message: "m" });
      save({ ...theirs, demoOwnerPrivateKey: LEGACY_KEY, caps: {} });
      await page.remount(createElement(Probe, { privyOwner: null, planFn, ask, server: theirs, session: { hosted: true, address: me.address }, initialOwnerKey: LEGACY_KEY }));
      await act(async () => { await api.expand(); });
      await act(async () => {});
      asked = [];
      await send();
      assert.deepEqual([asked, net, api.error], [[], [], "check what's in it first."], how);
      await look();
      assert.deepEqual(looked.map((w) => w.ownerKey), [LEGACY_KEY], how);
      await send();
      assert.deepEqual(net.map((r) => `${r.method} ${r.url}`), ["GET /api/recover/ticket", "POST /api/recover/ticket"], how);
      assert.deepEqual([leaked(), posted], [[], []], how);
    }
  });

  it("asked again, it turns out to be one for many: the browser goes on, with a key and with a sign-in", async () => {
    for (const [props, how] of [[{ privyOwner: null, server: theirs, initialOwnerKey: LEGACY_KEY }, LEGACY_KEY], [{ privyOwner: signedIn, server }, undefined]] as const) {
      net = []; looked = []; opening = silence["no connection"]!;
      await page.remount(createElement(Probe, { planFn, ask, ...props }));
      await act(async () => { await api.expand(); });
      opening = () => json(context);
      await look();
      assert.deepEqual([looked.map((w) => [w.smartAccount, w.ownerKey]), leaked(), posted, api.busy, api.known, api.error], [[[ACCOUNT, how]], [], [], null, true, null]);
    }
  });

  it("one that does not know the account says so, and the button comes back", async () => {
    opening = silence["no connection"]!;
    await open({ privyOwner: null });
    opening = () => json(context);
    await look();
    assert.match(api.error ?? "", /doesn't hold that wallet/);
    assert.deepEqual([api.busy, looked], [null, []]);
  });

  it("one's own install, once it said so; and what it was told for the look goes with the send, whatever is typed meanwhile", async () => {
    selfHosted = () => json({ smartAccount: ACCOUNT, ownerAddress: legacy.address, explorer: "https://e", chainId: 46630, balances: [{ symbol: "USDG", amount: "20" }] });
    opening = silence["no connection"]!;
    await open({ privyOwner: null });
    context = { hasStoredKey: false, hasBundler: true };
    opening = () => json(context);
    await act(async () => { api.setOwnerKey(` ${LEGACY_KEY} `); api.setChainId(46630); });
    await look();
    assert.deepEqual([posted, api.known, api.canSubmit], [[{ mode: "plan", ownerKey: LEGACY_KEY, chainId: 46630 }], true, true]);
    await act(async () => { api.setOwnerKey(KEY); api.setChainId(4663); });
    await send();
    assert.deepEqual(posted[1], { mode: "sweep", to: DEST, ownerKey: LEGACY_KEY, chainId: 46630, shown: ["USDG"] });
  });

  it("nor is an install that stores one: its own look is the answer, also where the login has said that it is one's own", async () => {
    context = { hasStoredKey: true, hasBundler: true, smartAccount: ACCOUNT, chainId: 4663, balances: [{ symbol: "USDG", amount: "20" }] };
    selfHosted = () => json({ txHash: "0xabc", to: DEST, smartAccount: ACCOUNT, explorer: "https://e", balances: [] });
    for (const session of [null, { hosted: false, address: null }]) {
      posted = []; opening = silence["no connection"]!;
      await page.remount(createElement(Probe, { privyOwner: null, planFn, ask, session, initialOwnerKey: LEGACY_KEY }));
      await act(async () => { await api.expand(); });
      opening = () => json(context);
      await look();
      assert.deepEqual([posted, api.known, api.busy, api.error], [[], true, null, null]);
      await send();
      assert.deepEqual(posted, [{ mode: "sweep", to: DEST, shown: ["USDG"] }]);
    }
  });

  it("an install that is known to be one's own by its login, and does not answer the opening read", async () => {
    opening = silence["no connection"]!;
    selfHosted = () => json({ smartAccount: ACCOUNT, ownerAddress: legacy.address, explorer: "https://e", chainId: 4663, balances: [] });
    await open({ privyOwner: null, session: { hosted: false, address: null }, initialOwnerKey: LEGACY_KEY });
    await look();
    assert.equal(posted.length, 1);
  });

  it("what was learned stays: a login that is being read again does not send the key anywhere", async () => {
    const at = { privyOwner: null, planFn, ask, server: theirs };
    opening = silence["no connection"]!;
    await open({ ...at, initialOwnerKey: LEGACY_KEY });
    assert.equal(api.clientSide, false);
    // The account has been read, and says what this is although the opening read never did.
    await page.render(createElement(Probe, { ...at, session: { hosted: true, address: null } }));
    await act(async () => {});
    await look();
    await page.render(createElement(Probe, { ...at, session: null }));
    assert.equal(api.clientSide, true);
    await send();
    assert.deepEqual([leaked(), posted], [[], []]);
    assert.ok(net.some((r) => r.url === "/api/recover/ticket"), "it asks the site's challenge, as a browser does");
  });

  it("a machine that turns out to be one for many while the question is open is not told either", async () => {
    context = { hasStoredKey: false, hasBundler: true };
    selfHosted = () => json({ smartAccount: ACCOUNT, ownerAddress: legacy.address, explorer: "https://e", chainId: 4663, balances: [] });
    let answer!: (yes: boolean) => void, times = 0;
    const at = { privyOwner: null, planFn, server: theirs, ask: () => { times++; return new Promise<boolean>((r) => { answer = r; }); } };
    await open({ ...at, initialOwnerKey: LEGACY_KEY });
    await look();
    await send();
    await page.render(createElement(Probe, { ...at, session: { hosted: true, address: null } }));
    await act(async () => { answer(true); });
    assert.deepEqual(posted.map((b) => b.mode), ["plan"]);
    assert.match(api.error ?? "", /nothing was sent/);
    assert.deepEqual([api.busy, api.unsure], [null, false]);
    await look();
    await send();
    assert.deepEqual([looked.length, times], [1, 2], "looked at again by the browser, it may be asked again");
  });
});

describe("the vault for new coins", () => {
  const VAULT = `0x${"f4".repeat(20)}`, FACTORY = `0x${"fa".repeat(20)}`, NEW = "0xabc0…0001";
  const names = { grantFeatures: [GRANT_TRENCHER], trencherVaultAddress: VAULT, trencherFactoryAddress: FACTORY };
  const holding = { vault: VAULT as `0x${string}`, note: null, holdings: [{ symbol: NEW, address: HANK as `0x${string}`, raw: 700n, decimals: 9, amount: "0.0000007" }] };
  const at = () => looked.map((w) => w.newCoinVault && w.newCoinVault.vault);

  it("is looked for where the permission names it, the server's or this browser's own, and by its factory after a stop", async () => {
    await open({ server: { ...server, ...names } });
    await look();
    save({ smartAccount: ACCOUNT, owner: me.address, chainId: 4663, caps: {}, ...names });
    await page.remount(createElement(Probe, { privyOwner: signedIn, planFn, ask, server }));
    await act(async () => { await api.expand(); });
    await look();
    localStorage.clear();
    await page.remount(createElement(Probe, { privyOwner: signedIn, planFn, ask, server: null }));
    await act(async () => { await api.expand(); });
    await look();
    assert.deepEqual(at(), [VAULT, VAULT, undefined]);
    assert.ok(looked.every((w) => w.newCoinVault && "factory" in w.newCoinVault), "whoever names none asks the factory");
  });

  it("with a key too, typed or worked out; not on the test network, and not for Perps", async () => {
    const theirs = { smartAccount: ACCOUNT, chainId: 4663, owner: legacy.address, ...names };
    await open({ server: theirs, privyOwner: null, initialOwnerKey: LEGACY_KEY });
    await look();
    save({ ...theirs, demoOwnerPrivateKey: LEGACY_KEY, caps: {} });
    await page.remount(createElement(Probe, { privyOwner: null, planFn, ask, server: null, session: { hosted: false, address: null }, initialOwnerKey: LEGACY_KEY }));
    await act(async () => { await api.expand(); });
    await look();
    assert.deepEqual(at(), [VAULT, VAULT]);
    looked = [];
    for (const props of [{ server: { ...server, ...names, chainId: 46630 } }, { server: { ...server, ...names }, wallet: "perps" as const }]) {
      await page.remount(createElement(Probe, { privyOwner: signedIn, planFn, ask, session: { hosted: true, address: me.address }, ...props }));
      await act(async () => { await api.expand(); });
      await act(async () => {});
      await look();
    }
    assert.deepEqual(looked.map((w) => [w.chainId, w.purpose, w.newCoinVault]), [[46630, "spot", undefined], [4663, "perps", undefined]]);
  });

  it("what lies in it is something to take out, and the question names it", async () => {
    holds = { newCoinVault: holding, balances: [] };
    const words: string[] = [];
    await open({ server, ask: async (w) => { words.push(w); return false; } });
    await look();
    assert.deepEqual([api.empty, api.blind, api.newCoinVault], [false, false, { vault: VAULT, note: null, holdings: [{ token: HANK, symbol: NEW, amount: "0.0000007" }] }]);
    await send();
    assert.ok(words[0]!.includes(`0.0000007 ${NEW}`));
  });

  it("one that could not be read is no empty account, and holds the ETH of the account back from nobody", async () => {
    holds = { newCoinVault: { vault: null, holdings: [], note: "no answer" }, balances: [], unreadable: ["the vault for new coins"] };
    await open({ server });
    await look();
    assert.deepEqual([api.empty, api.blind], [false, true]);
    holds = { ...holds, nativeRecoverableWei: 10n ** 15n };
    await look();
    assert.deepEqual([api.empty, api.blind, !!api.ethLeg], [false, false, true]);
    holds = { ...holds, unreadable: ["the vault for new coins", "USDG"] };
    await look();
    assert.equal(api.blind, true, "a coin of the account itself is another matter");
  });

  it("an install of one's own that looked there is asked about it the same way, and what it could not look for when it sent is named", async () => {
    context = { hasStoredKey: true, hasBundler: true, smartAccount: ACCOUNT, chainId: 4663, balances: [{ symbol: "USDG", amount: "20" }], newCoinVault: { vault: VAULT, note: null, holdings: [{ token: HANK, symbol: NEW, amount: "7" }] } };
    selfHosted = () => json({ txHash: "0xabc", to: DEST, smartAccount: ACCOUNT, explorer: "https://e", balances: [{ symbol: "USDG", amount: "20" }], skipped: [], unreadable: ["the vault for new coins"] });
    await open({ privyOwner: null, server: null });
    await send();
    assert.ok(asked[0]!.includes(`VAULT FOR NEW COINS ${VAULT}\n  7 ${NEW}`), asked[0]);
    assert.deepEqual(posted, [{ mode: "sweep", to: DEST, shown: ["USDG"], newCoins: [HANK] }], "it hears what its owner was shown, there and in the account");
    assert.deepEqual(api.result?.skipped?.map((l) => l.symbol), [NEW]);
  });

  it("and one that says nothing about it has not looked there", async () => {
    context = { hasStoredKey: true, hasBundler: true, smartAccount: ACCOUNT, chainId: 4663, balances: [] };
    await open({ privyOwner: null, server: null });
    assert.deepEqual([api.newCoinVault, api.newCoins, api.empty], [undefined, [], true]);
  });
});

describe("the question before the press", () => {
  it("carries every line, and a no sends nothing", async () => {
    holds = { classVault: DEST as `0x${string}`, classHoldings: [{ token: HANK, symbol: "HANK", amount: "5" }] as never,
      classVaults: [{ vault: ELSEWHERE, version: 1, note: null, holdings: [{ token: PEPE, symbol: "PEPE", amount: "9" }] }] as never };
    const words: string[] = [];
    await open({ server, ask: async (w) => { words.push(w); return false; } });
    await look();
    await send();
    assert.equal(words.length, 1);
    for (const line of ["5 HANK", "20.000000 USDG", DEST, "irreversible", "NOT in this sweep: 9 PEPE"]) assert.ok(words[0]!.includes(line), line);
    assert.equal(api.busy, null);
    assert.equal(api.unsure, false);
  });

  it("is asked once at a time: a second press while it is open neither asks nor sends", async () => {
    let answer!: (yes: boolean) => void;
    let times = 0;
    let challenges = 0;
    challenge = () => { challenges++; return json({}, 503); };
    await open({ server, ask: () => { times++; return new Promise<boolean>((r) => { answer = r; }); } });
    await look();
    await send();
    await act(async () => { api.recover(); });
    assert.equal(times, 1);
    assert.equal(challenges, 0, "nothing starts before the yes");
    await act(async () => { answer(true); });
    assert.equal(challenges, 1);
  });

  it("nor while the money is on its way; after a no, or a send that failed, the way is open again", async () => {
    let times = 0, yes = false;
    let lose!: (e: Error) => void;
    challenge = () => new Promise<Response>((_, reject) => { lose = reject; });
    await open({ server, ask: () => { times++; return yes; } });
    await look();
    await send();
    assert.deepEqual([times, api.busy], [1, null], "a no");
    yes = true;
    const press = api.recover;
    await send();
    assert.deepEqual([times, api.busy], [2, "sweeping"]);
    // The very press that was drawn before the button went dead.
    await act(async () => { press(); api.recover(); });
    assert.equal(times, 2, "asks nothing while one is on its way");
    await act(async () => { lose(new TypeError("Failed to fetch")); });
    assert.equal(api.busy, null);
    await send();
    assert.equal(times, 3);
  });

  it("nor after it went: the site's own withdrawal is sent once", async () => {
    context = { hasStoredKey: true, hasBundler: true, smartAccount: ACCOUNT, chainId: 4663, balances: [{ symbol: "USDG", amount: "20" }] };
    selfHosted = () => json({ txHash: "0xabc", to: DEST, smartAccount: ACCOUNT, explorer: "https://e", balances: [] });
    await open({ privyOwner: null, server: null });
    const press = api.recover;
    await send();
    assert.equal(api.phase, "result");
    await act(async () => { press(); api.recover(); });
    assert.deepEqual([asked.length, posted.map((b) => [b.mode, b.to])], [1, [["sweep", DEST]]]);
  });

  it("what was looked at is what is sent, whatever the server or this browser says meanwhile", async () => {
    await open({ server });
    await look();
    save({ smartAccount: ACCOUNT, owner: me.address, chainId: 46630, grantTokens: [WIF], caps: {} });
    await page.render(createElement(Probe, { privyOwner: signedIn, planFn, ask, server: { ...server, chainId: 46630 } }));
    challenge = () => json({ nonce: "n", message: "m" });
    await send();
    assert.deepEqual(tickets.map((t) => t.chainId), [4663]);
  });
});

describe("what a look finds out besides the money", () => {
  it("no ETH: nothing can leave yet, and the next look asks again", async () => {
    holds = { needsGas: true };
    await open({ server });
    await look();
    assert.equal(api.needsGas, true);
    assert.ok(api.error?.includes(ACCOUNT), "with the address to send a little to");
    holds = {};
    await look();
    assert.deepEqual([api.needsGas, api.error], [false, null]);
  });

  it("where to look the account up, on the network it was found on", async () => {
    await open({ server: { ...server, chainId: 46630 } });
    await look();
    assert.deepEqual([api.activeChain, api.chainExplorer], [46630, explorerFor(46630)]);
    // A network this build does not know has no link, and does not take the page down with it.
    await open({ server: { ...server, chainId: 99901 } });
    await look();
    assert.equal(api.chainExplorer, null);
    assert.equal(api.smartAccount, ACCOUNT);
  });
});

describe("after a press that failed", () => {
  it("a refusal that comes before the send is not a doubt", async () => {
    await open({ server });
    await look();
    await send();
    assert.match(api.error ?? "", /could not start recovery/);
    assert.equal(api.unsure, false);
  });

  it("a lost answer is one, and stays one until somebody has looked again", async () => {
    await open({ server });
    await look();
    challenge = () => Promise.reject(new TypeError("Failed to fetch"));
    await send();
    assert.equal(api.unsure, true);
    challenge = () => json({}, 503);
    await send();
    assert.equal(api.unsure, true, "a later refusal says nothing about the first press");
    await look();
    assert.equal(api.unsure, false);
  });

  it("the site's own withdrawal: its words decide, and an answer that never came is a doubt", async () => {
    context = { hasStoredKey: true, hasBundler: true, smartAccount: ACCOUNT, chainId: 4663, balances: [{ symbol: "USDG", amount: "20" }] };
    await open({ privyOwner: null, server: null });
    selfHosted = () => json({ error: "refusing to recover: the class sweep you approved has nothing it can move. Nothing has been signed." }, 500);
    await send();
    assert.deepEqual([api.unsure, api.busy], [false, null]);
    selfHosted = () => Promise.reject(new TypeError("Failed to fetch"));
    await send();
    assert.equal(api.unsure, true);
    assert.equal(posted.length, 2);
  });
});
