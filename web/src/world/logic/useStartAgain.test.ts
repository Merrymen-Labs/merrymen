/**
 * AFTER A STOP, BOTH WAYS BACK: a permission saved here goes to its renewal,
 * nobody else is sent there, and what is signed instead keeps the agent's name
 * and its way of trading. The real create hook runs; the wallet, the network
 * and the signature are stood in for.
 */
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { after, afterEach, before, beforeEach, describe, it, mock } from "node:test";
import { act, createElement } from "react";
import { JSDOM } from "jsdom";
import type { AccountState } from "@/terminal/account-state";
import type { Grant } from "@/lib/session";
import { fill } from "../words";
import { START } from "./stop-words";
import type { StartAgain } from "./useStartAgain";
import type { KnownAccount } from "./who-signs";

const ME = `0x${"a1".repeat(20)}`, THEM = `0x${"b2".repeat(20)}`;
const OLD = { smartAccount: `0x${"c3".repeat(20)}`, owner: ME, sessionKeyAddress: `0x${"e5".repeat(20)}`, chainId: 4663, grantedAt: 1, expiresAt: 9e9, caps: { perTradeUsdg: 25, dailyUsdg: 125, expiryDays: 30, maxDrawdownPct: 5, maxOpsPerDay: 24 } } as unknown as Grant;
const NEW = { ...OLD, sessionKeyAddress: `0x${"f6".repeat(20)}`, grantedAt: 2 } as Grant;
/** As the server names it; its owner may be missing where an older one answers. */
type Last = AccountState["status"]["last"];
const stopped = (address: string | null = ME, last?: KnownAccount): AccountState => ({ session: { hosted: true, address }, status: { exists: false, tenant: address, stored: true, ...(last ? { last: last as Last } : {}) } });
const live = (): AccountState => ({ session: { hosted: true, address: ME }, status: { exists: true, tenant: ME, grant: NEW as never } });

let useStartAgain: typeof import("./useStartAgain").useStartAgain, fullLoad: typeof import("./useStartAgain").fullLoad;
let testDom: typeof import("@/terminal/test-dom").testDom;
let ui: ReturnType<typeof testDom>;
let bow: StartAgain;
let saved: Grant | null, copies: Grant[], unreadable: boolean, signer: string | null;
let settings: () => Response | Promise<Response>;
let puts: Record<string, unknown>[], minted: { caps: Record<string, unknown>; chainId: number }[], handedOver: number, opened: string[], refreshed: number;
let stores: boolean, wallet: Promise<void> | null;
const realFetch = globalThis.fetch;
const theirs = { agentName: "Shogun", strategy: "llm-strategist", assetMode: "crypto", basketSymbols: ["NVDA"], customTokens: [] };

before(async () => {
  const boot = new JSDOM("<!doctype html><p></p>");
  Object.assign(globalThis, { window: boot.window, document: boot.window.document });
  ({ testDom } = await import("@/terminal/test-dom"));
  Reflect.deleteProperty(globalThis, "window"); Reflect.deleteProperty(globalThis, "document"); boot.window.close();
  const here = createRequire(import.meta.url), create = here.resolve("./useCreate");
  const loader = Module as unknown as { _load: (id: string, parent: { filename?: string }, isMain: boolean) => unknown };
  const load = loader._load;
  const swapped = mock.method(loader, "_load", function (this: typeof loader, id: string, parent: { filename?: string }, isMain: boolean) {
    if (parent?.filename === create) {
      if (id === "@/terminal/usePrivyOwner") return { usePrivyOwner: () => (signer ? { account: { address: signer }, did: "did:privy:test" } : null) };
      if (id === "@/lib/trencher-permission") return { TRENCHER_FACTORY: `0x${"e".repeat(40)}` };
      if (id === "@/lib/verified-adapter") return { verifiedAdapter: async () => undefined };
      if (id === "@/terminal/tier") return { loadTier: async () => null, newAgentQualifies: () => true };
      if (id === "@/terminal/account-session") return { fetchAccountForSession: async () => ({ kind: "ready", account: stopped() }) };
      if (id === "@/lib/permission-replacement") return { needsPermissionReplacement: () => false };
      if (id === "@/lib/saved-grant-binding") return {
        loadRecoveryGrants: () => { if (unreadable) throw new Error("storage unreadable"); return copies; },
        trustedSavedGrant: async (g: Grant) => g.owner === ME,
      };
      if (id === "@/lib/session") return {
        loadGrant: () => saved, isPrivyOwned: () => true, sameGrantPermission: () => true,
        createPrivyOwnedWallet: async (_a: unknown, _d: unknown, options: never) => { minted.push(options); await wallet; return { local: NEW, handoff: stores ? { ok: true } : { ok: false, error: "the service was busy" } }; },
        retryGrantHandoff: async () => { handedOver++; return { ok: true }; },
      };
    }
    return load.call(this, id, parent, isMain);
  });
  try { ({ useStartAgain, fullLoad } = here("./useStartAgain")); } finally { swapped.mock.restore(); }
});
beforeEach(() => {
  ui = testDom();
  saved = null; copies = []; unreadable = false; signer = ME; stores = true; wallet = null; puts = []; minted = []; handedOver = 0; opened = []; refreshed = 0;
  settings = () => Response.json({ owner: ME, values: theirs });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(String(input), "/api/settings");
    if (init?.method === "PUT") { puts.push(JSON.parse(String(init.body))); return Response.json({ values: {} }); }
    return settings();
  }) as typeof fetch;
});
afterEach(async () => { await ui.close(); });
after(() => { globalThis.fetch = realFetch; });

const refreshAccount = () => { refreshed++; }, open = (href: string) => { opened.push(href); };
function Hill(p: { account: AccountState | null; accountFailed?: boolean }) { bow = useStartAgain({ ...p, refreshAccount, open }); return null; }
const settle = () => act(async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); });
const show = async (account: AccountState | null, accountFailed = false) => { await ui.render(createElement(Hill, { account, accountFailed })); await settle(); };
const press = async (what: () => unknown) => { await act(async () => { what(); }); await settle(); };
const nothingHappened = () => assert.deepEqual([puts, minted, opened], [[], [], []]);

describe("this browser holds the permission", () => {
  it("one press opens its renewal, with the old numbers, and nothing is signed or written here", async () => {
    saved = OLD;
    await show(stopped());
    assert.deepEqual([bow.phase, bow.limits], ["renew", { perTradeUsdg: 25, dailyUsdg: 125 }]);
    await press(bow.startAgain);
    assert.deepEqual([opened, puts, minted], [["/grant#resign"], [], []]);
  });

  it("only the copy kept at the stop is enough", async () => {
    copies = [OLD];
    await show(stopped());
    assert.equal(bow.phase, "renew");
  });

  it("nobody's sign-in is missed before this browser was searched", async () => {
    saved = OLD; signer = null;
    const seen: string[] = [];
    function Watch() { bow = useStartAgain({ account: ACCOUNT, refreshAccount, open }); seen.push(bow.phase); return null; }
    const ACCOUNT = stopped();
    await ui.render(createElement(Watch)); await settle();
    assert.equal(seen.at(-1), "renew");
    assert.ok(!seen.includes("connect") && !seen.includes("number"), seen.join());
  });

  it("somebody else's permission is not theirs to renew", async () => {
    saved = { ...OLD, owner: THEM } as Grant;
    await show(stopped());
    assert.equal(bow.phase, "number");
  });
});

describe("nothing is saved here", () => {
  it("one yes signs for real money, under the name and the way of trading they had", async () => {
    await show(stopped());
    assert.deepEqual([bow.phase, bow.name, bow.strategy, bow.basket, bow.limits], ["number", "Shogun", "llm-strategist", ["NVDA"], { perTradeUsdg: 10, dailyUsdg: 50 }]);
    await press(() => { bow.setTrade("5"); bow.setDay("25"); });
    assert.deepEqual(bow.limits, { perTradeUsdg: 5, dailyUsdg: 25 });
    nothingHappened();
    await press(bow.startAgain);
    assert.equal(puts.length, 1);
    const { agentName, strategy, assetMode, basketSymbols, liveTradingEnabled, owner } = puts[0]!;
    assert.deepEqual({ agentName, strategy, assetMode, basketSymbols, liveTradingEnabled, owner }, { agentName: "Shogun", strategy: "llm-strategist", assetMode: "crypto", basketSymbols: ["NVDA"], liveTradingEnabled: true, owner: ME });
    assert.deepEqual(minted.map((m) => [m.caps.perTradeUsdg, m.caps.dailyUsdg, m.chainId]), [[5, 25, 4663]]);
    assert.deepEqual([bow.phase, refreshed, opened], ["signed", 1, []]);
    await press(bow.startAgain);
    assert.equal(minted.length, 1);
    await show(live());
    assert.equal(bow.phase, "signed", "until the hill goes");
  });

  it("no way of trading was ever chosen: the worker's own default, not a newcomer's Trencher", async () => {
    settings = () => Response.json({ owner: ME, values: { agentName: " Alan " } });
    await show(stopped());
    assert.deepEqual([bow.name, bow.strategy], ["Alan", "steady-basket"]);
  });

  it("no press before the settings are read, and none on somebody else's or a failed read", async () => {
    let answer!: (r: Response) => void;
    settings = () => new Promise<Response>((r) => { answer = r; });
    await show(stopped());
    assert.equal(bow.phase, "checking");
    await press(bow.startAgain);
    nothingHappened();
    await press(() => answer(Response.json({ owner: THEM, values: theirs })));
    assert.equal(bow.phase, "unread");
    settings = () => new Response("no", { status: 500 });
    await press(bow.readAgain);
    assert.equal(bow.phase, "unread");
    await press(bow.startAgain);
    nothingHappened();
    settings = () => Response.json({ owner: ME, values: theirs });
    await press(bow.readAgain);
    assert.deepEqual([bow.phase, bow.name], ["number", "Shogun"]);
  });

  it("another look at the account keeps what was typed, and never takes the hill away", async () => {
    copies = [{ ...OLD, owner: THEM } as Grant];
    await show(stopped());
    await press(() => { bow.setName("Robin"); bow.setTrade("5"); });
    const seen: string[] = [];
    let reads = 0;
    settings = () => { reads++; return Response.json({ owner: ME, values: theirs }); };
    function Watch({ account }: { account: AccountState }) { bow = useStartAgain({ account, refreshAccount, open }); seen.push(bow.phase); return null; }
    await ui.remount(createElement(Watch, { account: stopped() })); await settle();
    await press(() => { bow.setName("Robin"); bow.setTrade("5"); });
    seen.length = 0;
    for (let i = 0; i < 3; i++) { await ui.render(createElement(Watch, { account: stopped() })); await settle(); }
    assert.deepEqual([bow.name, bow.trade, reads, [...new Set(seen)]], ["Robin", "5", 1, ["number"]]);
    // The same where it is renewed, with its numbers, and where a sign-in is missing.
    for (const [mine, sign, phase, limits] of [[true, ME, "renew", { perTradeUsdg: 25, dailyUsdg: 125 }], [false, null, "connect", { perTradeUsdg: 10, dailyUsdg: 50 }]] as const) {
      copies = [mine ? OLD : ({ ...OLD, owner: THEM } as Grant)]; signer = sign;
      const words: unknown[] = [];
      function Look({ account }: { account: AccountState }) { bow = useStartAgain({ account, refreshAccount, open }); words.push([bow.phase, bow.limits]); return null; }
      await ui.remount(createElement(Look, { account: stopped() })); await settle();
      words.length = 0;
      for (let i = 0; i < 3; i++) { await ui.render(createElement(Look, { account: stopped() })); await settle(); }
      assert.deepEqual([...new Set(words.map((w) => JSON.stringify(w)))], [JSON.stringify([phase, limits])]);
    }
  });

  it("another login does not inherit what stood there", async () => {
    copies = [OLD];
    await show(stopped());
    assert.equal(bow.phase, "renew");
    const seen: string[] = [];
    function Watch({ account }: { account: AccountState }) { bow = useStartAgain({ account, refreshAccount, open }); seen.push(bow.phase); return null; }
    await ui.remount(createElement(Watch, { account: stopped() })); await settle();
    seen.length = 0; copies = [{ ...OLD, owner: THEM } as Grant];
    settings = () => Response.json({ owner: THEM, values: { agentName: "Marian" } });
    await ui.render(createElement(Watch, { account: stopped(THEM) })); await settle();
    assert.ok(!seen.includes("renew"), seen.join());
    assert.deepEqual([bow.phase, bow.name], ["number", "Marian"]);
  });

  it("two amounts that cannot be signed have no words, and the press says why", async () => {
    await show(stopped());
    for (const [once, day] of [["0", "50"], ["60", "50"], ["", ""]] as const) {
      await press(() => { bow.setTrade(once); bow.setDay(day); });
      assert.equal(bow.limits, null);
    }
    await press(bow.startAgain);
    assert.ok(bow.error);
    nothingHappened();
  });

  it("while the wallet is asked: signing, whatever the account says meanwhile, and one press is one signature", async () => {
    let yes!: () => void;
    wallet = new Promise((r) => { yes = r; });
    await show(stopped());
    await press(() => { bow.startAgain(); bow.startAgain(); });
    assert.equal(bow.phase, "signing");
    await show(stopped());
    assert.equal(bow.phase, "signing");
    await press(bow.startAgain);
    await press(yes);
    assert.deepEqual([bow.phase, minted.length], ["signed", 1]);
  });

  it("signed, but not taken: says so, and hands the same one over again", async () => {
    stores = false;
    await show(stopped());
    await press(bow.startAgain);
    assert.deepEqual([bow.phase, bow.error, refreshed], ["not-stored", { why: "said", words: "the service was busy" }, 0]);
    await press(bow.retry);
    assert.deepEqual([bow.phase, minted.length, handedOver], ["signed", 1, 1]);
    assert.ok(refreshed > 0);
  });
});

describe("the account the agent had", () => {
  /** Made with a recovery key: this sign-in does not open it. */
  const KEYED: KnownAccount = { smartAccount: `0x${"c4".repeat(20)}`, chainId: 4663, owner: `0x${"d7".repeat(20)}` };

  it("another one than this sign-in opens is named before the bow, and until the agent is back", async () => {
    await show(stopped(ME, KEYED));
    assert.deepEqual([bow.phase, bow.oldAccount], ["number", KEYED]);
    await press(bow.startAgain);
    assert.deepEqual([bow.phase, bow.oldAccount], ["signed", KEYED]);
    await show(live());
    assert.equal(bow.oldAccount, null);
  });

  it("also while the wallet that signs is not here yet, and on an install of one's own", async () => {
    signer = null;
    await show(stopped(ME, KEYED));
    assert.deepEqual([bow.phase, bow.oldAccount], ["connect", KEYED]);
    const own = (last: KnownAccount): AccountState => ({ session: { hosted: false, address: null }, status: { exists: false, last: last as Last } });
    // Nobody has said yet who will sign there, so nobody knows whether it is another one.
    await ui.remount(createElement(Hill, { account: own(KEYED) })); await settle();
    assert.deepEqual([bow.phase, bow.oldAccount], ["connect", null]);
    signer = ME;
    await ui.remount(createElement(Hill, { account: own(KEYED) })); await settle();
    assert.deepEqual([bow.phase, bow.oldAccount], ["number", KEYED]);
    await ui.remount(createElement(Hill, { account: own({ ...KEYED, owner: ME }) })); await settle();
    assert.equal(bow.oldAccount, null);
  });

  it("nothing is said where it is the same account, or where nobody could name one or its owner", async () => {
    for (const last of [{ ...KEYED, owner: `0x${"A1".repeat(20)}` }, undefined, { ...KEYED, owner: undefined }]) {
      await ui.remount(createElement(Hill, { account: stopped(ME, last) })); await settle();
      assert.deepEqual([bow.phase, bow.oldAccount], ["number", null]);
    }
  });

  it("that it is the same one is only said where its owner is known to be this sign-in", async () => {
    for (const [last, same] of [[{ ...KEYED, owner: `0x${"A1".repeat(20)}` }, true], [KEYED, false], [{ ...KEYED, owner: undefined }, false], [undefined, false]] as const) {
      await ui.remount(createElement(Hill, { account: stopped(ME, last) })); await settle();
      assert.deepEqual([bow.phase, bow.sameAccount], ["number", same]);
    }
    // Nobody signs here yet, so nobody knows whose it is.
    signer = null;
    await ui.remount(createElement(Hill, { account: { session: { hosted: false, address: null }, status: { exists: false, last: { ...KEYED, owner: undefined } as KnownAccount as Last } } })); await settle();
    assert.equal(bow.sameAccount, false);
  });

  it("nothing is said where the old permission is renewed, or where the agent is live: the account stays", async () => {
    copies = [OLD];
    await show(stopped(ME, KEYED));
    assert.deepEqual([bow.phase, bow.oldAccount], ["renew", null]);
    copies = [];
    const keyed: AccountState = { session: { hosted: true, address: ME }, status: { exists: true, tenant: ME, grant: { ...NEW, ...KEYED } as never } };
    await ui.remount(createElement(Hill, { account: keyed })); await settle();
    assert.deepEqual([bow.phase, bow.oldAccount], ["none", null]);
  });
});

describe("no bow", () => {
  it("the signing wallet is not here: connect first", async () => {
    signer = null;
    await show(stopped());
    assert.equal(bow.phase, "connect");
    await press(bow.startAgain);
    nothingHappened();
  });

  it("a browser that cannot be searched, or an account that cannot be read, is unread", async () => {
    unreadable = true;
    await show(stopped());
    assert.equal(bow.phase, "unread");
    await show(null, true);
    assert.equal(bow.phase, "unread");
    await press(bow.startAgain);
    nothingHappened();
  });

  it("still reading, signed out, or an agent that is live", async () => {
    await show(null);
    assert.equal(bow.phase, "checking");
    await show(stopped(null));
    assert.equal(bow.phase, "none");
    saved = NEW;
    await show(live());
    assert.equal(bow.phase, "none");
    await press(bow.startAgain);
    nothingHappened();
  });
});

describe("a full load", () => {
  const go = (from: string, to = "/grant#resign") => {
    const did: string[] = [];
    let url = new URL(from, "https://app.example.test");
    fullLoad(to, { get href() { return url.href; }, set href(v: string) { url = new URL(v, url); did.push(`to ${url.pathname}${url.search}${url.hash}`); }, get pathname() { return url.pathname; }, get search() { return url.search; }, reload: () => { did.push("reload"); } });
    return did;
  };
  it("also from the page itself, where the address alone would only move the hash", () => {
    assert.deepEqual(go("/"), ["to /grant#resign"]);
    assert.deepEqual(go("/grant"), ["to /grant#resign", "reload"]);
    assert.deepEqual(go("/grant#resign"), ["to /grant#resign", "reload"]);
    assert.deepEqual(go("/grant?chain=46630"), ["to /grant#resign"]);
  });
  it("every hole in the words has its filling", () => {
    assert.equal(fill(START.ask, { buy: "$10", day: "$50" }), "I may spend real money again. $10 a buy, $50 a day.");
    // The holes each sentence has, and no other: a hole nobody fills would stand on the page as it is written.
    const holes = { buy: "$10", day: "$50", n: 5, date: "24 Jan", name: "Shogun", usd: "$10", need: "200,000", held: "1,200", fall: 5, ops: 24, key: "" };
    for (const words of Object.values(START)) assert.doesNotMatch(fill(words, holes), /[{}]|\u2014/);
    assert.deepEqual([...new Set(Object.values(START).flatMap((w) => [...w.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!)))].sort(), Object.keys(holes).sort());
  });
});
