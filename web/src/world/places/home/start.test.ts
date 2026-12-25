/**
 * STARTING AGAIN AFTER A STOP, as its owner reads it: the whole app is drawn (stand-in.ts), the wallet and the hand that
 * signs are put together by hand. Home leads on with one press and signs nothing; /home#start says the whole deal, signs
 * what stood there, once, and is through when our service has it. Whoever is not stopped is told so and led home.
 */
import { hand } from "../first/stand-in-wallet";
import { asked as service, privy } from "../money/stand-in-privy";
import { BOX, FEED, GRANT, json, ME, open, type Server } from "../../stand-in";
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { act } from "react";
import { privateKeyToAccount } from "viem/accounts";
import { bindingMessage, ENERGY } from "@merrymen/core";
import { INITIAL_CAPS } from "../../logic/useCreate";
import type { StartAgainPhase } from "../../logic/useStartAgain";
import type { Kind } from "../../logic/sentence";
import { START } from "../../logic/stop-words";
import { wait } from "../../kit/test-hand";
import { fill, sayOf } from "../../words";
import { FIRST } from "../first/words";
import { standsOf } from "./start-page";
import { HOME } from "./words";

type Page = Awaited<ReturnType<typeof open>>;
const home = sayOf(HOME), start = sayOf(START), first = sayOf(FIRST), OLD = "0x9B2c1D4e5F60718293A4b5C6d7E8F9012a3B4c5D", THEM = "0x00000000000000000000000000000000000000d7";
const KEPT = { agentName: "Shogun", strategy: "trencher", assetMode: "crypto", basketSymbols: [] as string[] };
type Told = { last?: object; kept?: Record<string, unknown> | null; tier?: object; exists?: boolean; signedOut?: boolean };
/** A server with an agent of theirs that was stopped, until something is signed and handed over. */
function stopped(o: Told = {}) {
  const tier = { why: "unconfigured", tokens: null, holderTokens: 0, agentTokens: null, needTokens: 200_000, circle: false, ...o.tier };
  const server = (more: Server = {}): Server => ({
    session: { hosted: true, address: o.signedOut ? null : ME }, status: o.exists ? {} : { exists: false, stored: true, last: o.last },
    // Its books stay on file, with its name: that is how a stopped agent is told from none.
    feed: { agent: { ...FEED.agent, name: "Shogun", slug: "shogun" } }, ...more,
    answer: (url, init) => more.answer?.(url, init) ?? (url === "/api/settings" ? (init?.method === "PUT" ? json({ ok: true, ignored: [], values: {} }) : o.kept === null ? json({ error: "down" }, 503) : json({ owner: ME, values: { ...KEPT, ...o.kept } })) : url === "/api/tier" ? json(tier) : null),
  });
  return server;
}
const SAME = { smartAccount: BOX, chainId: 4663, owner: ME }, KEYED = { smartAccount: OLD, chainId: 4663, owner: THEM };
async function at(where: string, server: Server, look: (p: Page) => void | Promise<void>, o: Parameters<typeof open>[2] & { wallet?: boolean } = {}) {
  if (o.wallet !== false) privy.set({ wallet: ME, user: { email: { address: "somebody@example.com" } } });
  const p = await open(where, server, o); try { assert.doesNotMatch(p.hill(), /\{\w+\}|undefined|NaN|\[object/); await look(p); } finally { await p.done(); }
}
const says = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.hill().includes(w), `"${w}" is not in: ${p.hill()}`); };
const never = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(!p.hill().includes(w), `"${w}" is in: ${p.hill()}`); };
const inOrder = (p: Page, ...words: string[]) => { let from = 0; for (const w of words) { const i = p.hill().indexOf(w, from); assert.ok(i >= 0, `"${w}" is not after the one before in: ${p.hill()}`); from = i; } };
const bows = (p: Page) => p.container.querySelectorAll(".fhill .mw-bow").length, stands = (p: Page) => p.container.querySelector<HTMLElement>(".home-begin")?.dataset.stands;
const doors = (p: Page) => [...p.container.querySelectorAll<HTMLAnchorElement>(".fhill a[href]")].map((a) => a.getAttribute("href")!), writes = (p: Page) => p.asked().map((s) => `${s.method} ${s.url}`);
/** Nothing was signed, asked for or written. */
const untouched = (p: Page) => assert.deepEqual([hand.signed.length, hand.again, writes(p), p.left], [0, 0, [], []]);
const step = async (p: Page) => { await act(async () => { hand.step!.go(); }); await p.settle(); };
/** The four seconds a page waits here are over when the test says so, and never by themselves on a slow machine. */
async function waiting(look: (over: (p: Page) => Promise<void>) => Promise<void>) {
  const real = globalThis.setTimeout, held: (() => void)[] = [];
  globalThis.setTimeout = ((f: () => void, ms?: number, ...a: unknown[]) => (ms === 4_000 ? (held.push(f), undefined) : (real as (...x: unknown[]) => unknown)(f, ms, ...a))) as typeof setTimeout;
  try { await look(async (p) => { await act(async () => { for (const f of held.splice(0)) f(); }); await p.settle(); }); } finally { globalThis.setTimeout = real; }
}
afterEach(() => { hand.reset(); privy.reset(); });

describe("on Home", () => {
  it("one press leads to the page, nothing is signed, and Back comes home", () => at("/home", stopped({ last: SAME })(), async (p) => {
    says(p, home("stopped")); assert.equal(bows(p), 0); assert.ok(!doors(p).some((h) => h.startsWith("/create")), "a stopped agent is not made anew"); assert.ok(doors(p).includes("/withdraw"));
    await p.tap(START.bow); assert.equal(p.at(), "/home#start"); assert.equal(stands(p), "deal"); untouched(p);
    await act(async () => { p.dom.window.history.back(); }); await wait(30); await p.settle(); assert.equal(p.at(), "/home"); says(p, home("stopped")); untouched(p);
  }));
  it("money in an account this sign-in doesn't open comes first, and starting again is one word below it", () => at("/home", stopped({ last: KEYED })(), async (p) => {
    inOrder(p, START.elsewhere, home("takeOut"), START.bow); await p.tap(START.bow); assert.equal(p.at(), "/home#start"); untouched(p);
  }));
  it("where the settings can't be read it says so, and both other ways stay open", () => at("/home", stopped({ kept: null })(), (p) => {
    says(p, START.unread); assert.ok(doors(p).includes("/withdraw")); assert.ok(p.find(START.page)); assert.equal(bows(p), 0); untouched(p);
  }));
  it("a permission this browser holds is renewed on its own page, which is loaded afresh", async () => {
    // Really signed, with a key that holds nothing: a saved permission counts only with its owner's own signature on it.
    const owner = privateKeyToAccount(`0x${"17".repeat(32)}`), did = "did:privy:test", saved = { ...GRANT, owner: owner.address, caps: { ...GRANT.caps, perTradeUsdg: 25, dailyUsdg: 125 } }, claim = { version: "privy-did-owner-v1", did, nonce: "n" } as const;
    const ownerSignature = await owner.signMessage({ message: bindingMessage({ ...claim, origin: "https://app.example.test", owner: owner.address, smartAccount: saved.smartAccount as `0x${string}`, chainId: 4663, purpose: "spot" }) });
    for (const where of ["/home", "/home#start"]) await at(where, stopped()({ session: { hosted: true, address: owner.address } }), async (p) => {
      says(p, start("ask", { buy: "$25", day: "$125" }), START.renew); assert.equal(p.find(START.yes), null, "nothing new is signed here"); await p.tap(START.bow); assert.deepEqual(p.left, ["/grant#resign"]); assert.deepEqual([hand.signed.length, writes(p)], [0, []]);
    }, { before: (w) => { w.localStorage.setItem("merrymen.grant.v1", JSON.stringify({ ...saved, binding: { ...claim, ownerSignature } })); } });
  });
});

describe("which page it is", () => {
  const all: Kind[] = ["ended", "picked", "picked-late", "old", "chain", "wide", "silent", "held", "not-open", "no-executor", "switched-off", "no-money", "no-fee", "unread", "bought", "sold", "refused", "failed", "dropped", "quiet", "no-trades", "never"];
  const is = (kind: Kind, phase: StartAgainPhase = "number", o: { entering?: boolean; coming?: boolean } = {}) => standsOf({ kind, phase, entering: false, coming: false, ...o });
  it("only a stopped agent has a deal, and every other one is said to be running", () => {
    assert.equal(is("stopped"), "deal"); for (const kind of all) for (const phase of ["none", "number", "renew", "connect", "unread", "checking"] as const) assert.equal(is(kind, phase), "runs", `${kind}, ${phase}`);
    assert.deepEqual([is("visitor"), is("check"), is("unreached"), is("reading"), is("stopping")], ["nobody", "check", "unreached", "reading", "reading"]);
  });
  it("a stopped one, by what the hook found", () => {
    assert.deepEqual((["checking", "none", "renew", "unread", "connect"] as const).map((x) => is("stopped", x)), ["reading", "reading", "renew", "unread", "connect"]);
    assert.equal(is("stopped", "connect", { coming: true }), "reading", "nobody is asked to connect while their wallet is on its way");
  });
  it("what was begun here stays until it is known how it ended, whatever the account says meanwhile", () => { for (const kind of [...all, "stopped", "visitor", "check", "reading", "unreached", "stopping"] as Kind[]) for (const phase of ["signing", "signed", "not-stored"] as const) assert.equal(is(kind, phase, { entering: true }), "hand"); });
  it("nobody loses the sign-in they are in the middle of", () => { for (const kind of ["stopped", "reading", "visitor", "unreached"] as Kind[]) assert.equal(is(kind, "number", { entering: true }), "connect"); });
});

describe("an agent that is not stopped", () => {
  it("is said to be running, in one sentence, and the way is home: also when its owner writes the address themselves", () => at("/home#start", stopped({ exists: true })(), async (p) => {
    says(p, START.runs); assert.equal(bows(p), 0); assert.equal(p.find(START.yes), null); untouched(p); await p.tap(START.home); assert.equal(p.at(), "/home"); untouched(p);
  }));
  it("nobody is there", async () => { for (const server of [stopped({ signedOut: true })(), stopped()({ status: { exists: false } })]) await at("/home#start", server, async (p) => { says(p, START.nobody); assert.equal(bows(p), 0); await p.tap(START.home); assert.equal(p.at(), "/home"); untouched(p); }, { wallet: false }); });
  it("one that came back while the deal was open: the bow asks our service once more, and signs nothing", () => at("/home#start", stopped({ last: SAME })(), async (p) => {
    assert.equal(stands(p), "deal"); p.now(stopped({ exists: true })()); await p.tap(START.yes); assert.equal(hand.signed.length, 0); assert.deepEqual(writes(p), [], "no setting was written either");
  }));
});

describe("the whole deal, before the bow", () => {
  const deal = (o: Told, look: (p: Page) => void | Promise<void>) => at("/home#start", stopped(o)(), look), REAL = [START.who, START.real].map((w) => fill(w, { usd: "$10", n: 5 }));
  it("two numbers, what I trade, when it ends, who keeps to it, and the consent: all of it stands above the bow, and opening it signs nothing", () => deal({ last: SAME }, (p) => {
    inOrder(p, start("ask", { buy: "$10", day: "$50" }), START.other, start("fall", { n: 5 }), START.hunt, START.huntWhy, start("ends", { date: "12 Feb" }), START.endsWhy, REAL[0]!, START.number, REAL[1]!, START.yes);
    never(p, START.elsewhere, START.key, START.circle, first("nHeld")); assert.equal(bows(p), 1); untouched(p);
  }));
  it("the exact limits are one touch away, and are the ones that are signed", () => deal({ last: SAME }, async (p) => {
    await p.tap(FIRST.yExact); says(p, start("xLimits", { buy: "$10", day: "$50", fall: INITIAL_CAPS.maxDrawdownPct, ops: INITIAL_CAPS.maxOpsPerDay }), first("yXPassV", { days: INITIAL_CAPS.expiryDays }), FIRST.yXVaultV, START.xSells); await p.tap(START.yes);
    assert.deepEqual(hand.signed.map((x) => [x.caps, x.chainId]), [[{ perTradeUsdg: 10, dailyUsdg: 50, expiryDays: INITIAL_CAPS.expiryDays, maxDrawdownPct: INITIAL_CAPS.maxDrawdownPct, maxOpsPerDay: INITIAL_CAPS.maxOpsPerDay }, 4663]]);
  }));
  for (const [strategy, says1, why] of [["steady-basket", "steady", "NVDA, QQQ"], ["weekend-gap", "gap", "NVDA, QQQ"], ["even-keel", "even", "NVDA, QQQ"], ["dip-hunter", "dip", `NVDA, QQQ${START.dipWhy}`], ["llm-strategist", "ai", "NVDA, QQQ"], ["my-own-way", "own", fill(START.ownWhy, { name: "my-own-way" })]] as const)
    it(`${strategy}: it is said how I trade, and that is what stays on file`, () => deal({ last: SAME, kept: { strategy, basketSymbols: ["NVDA", "QQQ"] } }, async (p) => {
      inOrder(p, START[says1], why, START.realList); never(p, START.hunt, START.real); await p.tap(START.yes); const put = p.asked()[0]!.body as Record<string, unknown>;
      assert.deepEqual([put.strategy, put.agentName, put.basketSymbols, put.owner, put.liveTradingEnabled, "trencherLiveEnabled" in put], [strategy, "Shogun", ["NVDA", "QQQ"], ME, true, false]);
    }));
  it("money in an account this sign-in doesn't open is said first, with its whole address", () => deal({ last: KEYED }, (p) => { inOrder(p, START.elsewhere, START.old, start("ask", { buy: "$10", day: "$50" })); assert.ok(p.hill().replace(/\s/g, "").includes(OLD), p.hill()); never(p, START.key); }));
  it("where nobody could name the old account it says what a recovery key would mean, and leads to it", () => deal({}, (p) => { says(p, "Was I made with a recovery key?"); assert.equal(p.find(START.key)?.getAttribute("href"), "/withdraw"); never(p, START.elsewhere); }));
  it("too little of the token for this way of trading is said before the bow, and never as a zero we could not read", async () => {
    const dip = { last: SAME, kept: { strategy: "dip-hunter", basketSymbols: ["NVDA"] } };
    await deal({ ...dip, tier: { why: "ok", tokens: 1200, holderTokens: 1000, agentTokens: 200 } }, (p) => { inOrder(p, START.circle, fill(START.circleHeld, { need: "200,000", held: "1,200" }), START.yes); never(p, START.circleUnread); assert.ok(doors(p).includes("/settings#way")); });
    await deal({ ...dip, tier: { why: "unreadable" } }, (p) => { inOrder(p, START.circleUnread, START.yes); never(p, START.circle, "holds 0"); });
    await deal({ ...dip, tier: { why: "ok", holderTokens: 300_000, circle: true } }, (p) => never(p, START.circle, START.circleUnread));
  });
  it("less than the full day's energy is said before the bow", async () => { await deal({ last: SAME, tier: { why: "ok", energyGate: true } }, (p) => inOrder(p, fill(START.energy, { n: ENERGY.fullTokens.toLocaleString("en-US") }), START.yes)); for (const tier of [{ why: "ok", holderTokens: ENERGY.fullTokens, energyGate: true }, { why: "ok", energyGate: false }]) await deal({ last: SAME, tier }, (p) => never(p, "With less than")); });
  it("the bow waits for what they hold in the token, but a read that never ends keeps nobody from their own agent", () => waiting(async (over) => {
    const server = stopped({ last: SAME }), hangs = server({ answer: (url) => (url === "/api/tier" ? new Promise<Response>(() => {}) : null) });
    await at("/home", server(), async (p) => {
      p.now(hangs); await p.tap(START.bow); assert.equal(stands(p), "deal"); await p.tap(START.yes); untouched(p);
      await over(p); await p.tap(START.yes); assert.equal(hand.signed.length, 1);
    });
  }));
  it("Not now goes back and signs nothing", () => at("/home", stopped({ last: SAME })(), async (p) => { await p.tap(START.bow); await p.tap(START.notNow); await wait(30); await p.settle(); assert.equal(p.at(), "/home"); untouched(p); }));
});

describe("other numbers", () => {
  const typing = async (once: string, day: string, look: (p: Page) => void | Promise<void>) => at("/home#start", stopped({ last: SAME })(), async (p) => { await p.tap(START.other); await p.write(FIRST.nArrow, once); await p.write(FIRST.yDayAsk, day); await look(p); });
  it("what is typed is what is said, and what is signed", () => typing("2,50", "12", async (p) => {
    says(p, start("ask", { buy: "$2.50", day: "$12" }), start("who", { usd: "$2.50", n: 5 })); await p.tap(START.yes); assert.deepEqual([hand.signed[0]!.caps.perTradeUsdg, hand.signed[0]!.caps.dailyUsdg], [2.5, 12]);
  }));
  it("less than one planned buy is said to buy hardly anything", () => typing("1", "5", (p) => says(p, START.tiny)));
  for (const [once, day, why] of [["60", "50", first("yDayBelow", { usd: "$60" })], ["1.000", "5000", "or"], ["lots", "50", FIRST.yDayNone], ["", "50", START.numbers], ["10", "99999999999", "Between"]] as const)
    it(`"${once}" and "${day}": no sum is said, the reason is, and the bow hears nothing`, () => typing(once, day, async (p) => {
      if (once !== "1.000") { says(p, START.askOpen, why, START.numbers); never(p, "a buy,"); await p.tap(START.yes); untouched(p); return; }
      // Read one way or the other: whatever is said is what is signed.
      const said = /real money again\. (\$[\d,.]+) a buy/.exec(p.hill()); await p.tap(START.yes); if (said) assert.equal(hand.signed[0]!.caps.perTradeUsdg, Number(said[1]!.slice(1).replaceAll(",", ""))); else untouched(p);
    }));
});

describe("signing", () => {
  const drawn = async (look: (p: Page) => Promise<void>, before: () => void = () => {}, server = stopped({ last: SAME })()) => { before(); await at("/home#start", server, async (p) => { await p.tap(START.yes); await look(p); }); };
  it("nothing is called signed before our service has it, it is signed once, and the page leads home", () => drawn(async (p) => {
    for (let i = 0; i < 4; i++) { says(p, START.signing); never(p, START.signed, START.notStored); assert.equal(p.find(START.yes), null); assert.equal(p.find(START.home), null); await step(p); }
    says(p, START.signed); never(p, START.signing); assert.equal(hand.signed.length, 1); assert.deepEqual(writes(p), ["PUT /api/settings"]); await p.tap(START.home); assert.equal(p.at(), "/home"); assert.equal(hand.signed.length, 1);
  }, () => hand.slowly()));
  it("while it signs nothing on the page leads away, and another look at the account changes nothing", () => drawn(async (p) => {
    // It is read out with the next picture, and taken away again a while later.
    await p.tap(/^Market/); await wait(60); assert.ok(p.text().includes(START.wait), p.text()); assert.equal(p.at(), "/home#start"); p.now(stopped({ exists: true })()); await step(p); assert.equal(stands(p), "hand"); while (!p.hill().includes(START.signed)) await step(p); assert.equal(hand.signed.length, 1);
  }, () => hand.slowly()));
  it("whoever comes back to the page once the agent runs is told so, and signs nothing more", () => drawn(async (p) => {
    says(p, START.signed); p.now(stopped({ exists: true })()); await p.go("/home"); await p.go("/home#start"); await p.settle(); if (stands(p) === "deal") { await p.tap(START.yes); } assert.equal(hand.signed.length, 1);
  }));
  it("the wallet said no: the deal is back, with the reason in plain words above the bow, and the bow works again", () => drawn(async (p) => {
    assert.equal(stands(p), "deal"); inOrder(p, FIRST.hSaidNo, START.yes); assert.doesNotMatch(p.hill(), /viem|rejected|nothing was signed/i); hand.refuses = null; await p.tap(START.yes); says(p, START.signed); assert.equal(hand.signed.length, 2);
  }, () => { hand.refuses = "User rejected the request.\n\nVersion: viem@2.0.0"; }));
  it("signed and not taken: said as exactly that, nothing more happens by itself, and trying again never signs another one", () => drawn(async (p) => {
    says(p, START.notStored, FIRST.hNotStoredWhy, "The service did not answer."); never(p, START.signed); assert.deepEqual([hand.signed.length, hand.again], [1, 0]); assert.equal(p.find(START.page)?.getAttribute("href"), "/grant");
    // It is handed over only with its owner's own signature on it, and this one has none (useStartAgain.test.ts has the way that ends well).
    await p.tap(FIRST.hAgain); assert.equal(hand.signed.length, 1); says(p, START.notStored, "could not be verified for your current account"); never(p, START.signed);
  }, () => { hand.handoff = "The service did not answer."; }));
});

describe("no wallet to sign with", () => {
  it("the sign-in is here, on this page, and nothing leads to making a new agent", () => waiting((over) => at("/home#start", stopped({ last: SAME })(), async (p) => {
    assert.equal(stands(p), "reading", "it may still be on its way"); await over(p); says(p, START.connect); assert.ok(!doors(p).some((h) => h.startsWith("/create"))); assert.equal(bows(p), 0);
    await p.tap("With email"); assert.deepEqual(service, ["login email"]); await act(async () => { privy.set({ wallet: ME, user: { email: { address: "somebody@example.com" } } }); }); await p.settle(); assert.equal(hand.signed.length, 0, "connecting signs nothing for the agent");
  }, { wallet: false })));
});
