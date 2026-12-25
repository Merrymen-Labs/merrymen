/** Each page of the first visit by itself, with somebody else's hand in the place of the one that signs: what it says, and what it can start. */
import "./stand-in-wallet";
import { json, open, settle, type Standing } from "./stand-in";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act, createElement as h, useState, type ReactNode } from "react";
import type { Grant } from "@/lib/session";
import { isSoundOn } from "../../kit";
import { toldBy, typed } from "../../kit/test-hand";
import { forgetOfferForTest } from "../../voice/hear";
import { Decide } from "./decide";
import { Ending, stonesOf } from "./ending";
import { TheKey } from "./key";
import { Says, type Meeting } from "./meeting";
import { One } from "./number";
import type { Opening } from "./others";
import { Sign, useMoment } from "./signing";
import { FIRST } from "./words";
import { Yes } from "./yes";

type Key = keyof typeof FIRST;
const w = (k: Key, o: Record<string, string | number> = {}) => Object.entries(o).reduce((s, [n, v]) => s.replaceAll(`{${n}}`, String(v)), FIRST[k] as string), NOW = Date.UTC(2026, 11, 25, 12);
type Page = Awaited<ReturnType<typeof open>>;
/** Draws one page and gives it back to be looked at. Whatever is on it, no word is left unfinished. */
async function on(body: () => ReactNode, look: (p: Page) => void | Promise<void>, s: Standing = {}) {
  const p = await open("/create", () => h("div", null, body()), s, { answer: (url) => (url.startsWith("/api/look") ? json({ slug: null, look: null, looks: [] }) : null) });
  try { assert.doesNotMatch(p.text(), /\{\w+\}|undefined|NaN|\[object/); await look(p); } finally { await p.done(); }
}
const says = (p: Page, ...words: string[]) => { for (const x of words) assert.ok(p.text().includes(x), `"${x}" is not in: ${p.text()}`); };
const never = (p: Page, ...words: (string | RegExp)[]) => { for (const x of words) assert.ok(typeof x === "string" ? !p.text().includes(x) : !x.test(p.text()), `${String(x)} is in: ${p.text()}`); };
const off = (p: Page, words: string | RegExp) => { const e = p.find(words); assert.ok(e, `nothing called ${words}`); return e.getAttribute("aria-disabled") === "true" || (e as HTMLButtonElement).disabled; };

describe("their voice", () => {
  const all = globalThis as { AudioContext?: unknown }, one = { n: 1, name: "Moss", typed: false, way: "jump", hello: 0, look: { body: "wren", seed: 7 } } as unknown as Meeting["one"]; let at = 0;
  const said = () => h(Says, { key: at, m: { one, drawn: "painted", words: w("mHello0") } as Meeting });
  it("is offered once, beside the first thing they say, and nothing sounds before that", async () => {
    let made = 0; all.AudioContext = class { constructor() { made++; } }; forgetOfferForTest();
    try {
      await on(said, async (p) => {
        says(p, w("mHello0")); assert.ok(p.find(w("mHear"))); assert.equal(isSoundOn(), false); assert.equal(made, 0);
        at++; await p.redraw(); assert.ok(p.find(w("mHear")), "beside the next one, too"); forgetOfferForTest(); at++; await p.redraw(); assert.equal(p.find(w("mHear")), null, "on another visit not a second time");
      });
      forgetOfferForTest(); await on(said, async (p) => { await p.press(w("mHear")); assert.equal(isSoundOn(), true); assert.equal(p.find(w("mHear")), null); assert.deepEqual(p.asked(), []); });
    } finally { delete all.AudioContext; }
  });
  it("is not offered where a browser makes no sound", () => { forgetOfferForTest(); return on(said, (p) => { says(p, w("mHello0")); assert.equal(p.find(w("mHear")), null); }); });
});

describe("one yes", () => {
  /** The deal with a hand that only counts. */
  const deal = (o: Partial<Parameters<typeof Yes>[0]> & { error?: string } = {}) => {
    const did: string[] = [], { error, ...rest } = o, c = { goLive: () => did.push("signed"), busy: false, error: error ?? "", status: "", tier: null, energyShort: false, tokensStayBehind: false } as unknown as Parameters<typeof Yes>[0]["c"];
    return { did, body: () => h(Yes, { c, name: "Moss", number: 10, day: 50, dayIsTheirs: false, list: null, ready: true, opening: "trade" as Opening, nowMs: NOW, onDay: (d) => did.push(`day ${d}`), onNot: () => did.push("not yet"), ...rest }) };
  };
  it("the whole deal stands above the bow: every limit, when it ends, who keeps to it, and the old consent word for word", () => { const { body, did } = deal(); return on(body, (p) => {
    says(p, w("yHead"), "One buy: $10 at most", "One day: $50 at most", w("yFall"), "New coins, about $2.50 each", w("yCoinsWhy"), "Ends by itself on 24 Jan", w("yWho", { usd: "$10" }), w("yReal", { name: "Moss" })); never(p, w("nHeld"), w("hFailed"));
    const all = p.text(); assert.ok(all.indexOf(w("yReal", { name: "Moss" })) < all.indexOf("Let Moss trade real money"), "the consent is read before the bow is reached"); assert.deepEqual(did, [], "opening the page signs nothing");
  }); });
  it("only the bow signs, once for one press", () => { const { body, did } = deal(); return on(body, async (p) => { await p.press("Not yet"); assert.deepEqual(did, ["not yet"]); await p.press("Let Moss trade real money"); assert.deepEqual(did, ["not yet", "signed"]); }); });
  it("while the wallet's hand does not hold these numbers the bow hears nothing", () => { const { body, did } = deal({ ready: false }); return on(body, async (p) => { await p.press("Let Moss trade real money"); assert.deepEqual(did, []); }); });
  it("nobody signs a day that is still being changed, and a day can't be less than one buy", () => { const { body, did } = deal(); return on(body, async (p) => {
    await p.press("$50"); await p.press("Let Moss trade real money"); assert.deepEqual(did, [], "the field is open"); const field = p.container.querySelector("input")!; assert.equal(field.value, "50");
    for (const [text, answer] of [["5", w("yDayBelow", { usd: "$10" })], ["10,5,0", w("yDayNone")], ["lots", w("yDayNone")], ["99999999999", "Between "]] as const) { await typed(p.dom, field, text); await p.press(w("yDayKeep")); says(p, answer); assert.deepEqual(did, [], text); }
    await typed(p.dom, field, "30"); await p.press(w("yDayKeep")); assert.deepEqual(did, ["day 30"]);
  }); });
  it("a day of their own goes back to five times with one word", () => { const { body, did } = deal({ day: 30, dayIsTheirs: true }); return on(body, async (p) => { await p.press("$30"); await p.press(w("yDayFive")); assert.deepEqual(did, ["day null"]); }); });
  it("where Merrymen has not opened real trading it says so before the bow", async () => {
    for (const [opening, key] of [["held", "nHeld"], ["paper", "nHeld"], ["observe", "nHeld"], ["exits-only", "nSells"], ["unknown", "nUnknown"]] as [Opening, Key][]) await on(deal({ opening }).body, (p) => { says(p, w(key)); assert.ok(p.text().indexOf(w(key)) < p.text().indexOf("Let Moss trade real money"), opening); });
    await on(deal({ opening: null }).body, (p) => never(p, w("nHeld"), w("nUnknown"), w("nSells")));
  });
  it("what went wrong stands first, before the deal", () => on(deal({ error: "Another account is signed in now." }).body, (p) => { assert.ok(p.text().indexOf("Another account is signed in now.") < p.text().indexOf("One buy")); says(p, w("hFailed")); never(p, w("yHead"), /nothing was signed/i); }));
  it("what a wallet's library writes for us is not read out to anybody, and a no is told in plain words", async () => {
    await on(deal({ error: "The network took too long.\n\nDetails: timeout\nVersion: viem@2.0.0" }).body, (p) => { says(p, "The network took too long."); never(p, /viem|Details/); });
    for (const error of ["User rejected the request.", "MetaMask Tx Signature: User denied transaction signature.", "The user rejected the request.\n\nVersion: viem@2.0.0"]) await on(deal({ error }).body, (p) => { says(p, w("hSaidNo")); never(p, /viem|rejected|denied|nothing was signed/i); });
  });
  it("a list they picked is written out, and its own consent stands there", () => on(deal({ list: ["Apple", "Tesla"] }).body, (p) => { says(p, "Your list, a little at a time", "Apple, Tesla", w("yListReal", { name: "Moss" })); never(p, "New coins", w("yReal", { name: "Moss" })); assert.equal(p.find("Your list")?.getAttribute("href"), "/create#coins"); }));
  it("nobody can say yes to a list with nothing on it: the bow is dead and says why, and the list leads back to choosing", () => { const { body, did } = deal({ list: [] }); return on(body, async (p) => {
    const why = w("oNothing", { name: "Moss" }), bow = p.find("Let Moss trade real money")!; assert.ok(off(p, "Let Moss trade real money")); assert.ok(toldBy(bow).includes(why) || p.text().includes(why)); says(p, why); await p.press("Let Moss trade real money"); assert.deepEqual(did, []); assert.equal(p.find("Your list")?.getAttribute("href"), "/create#coins");
  }); });
  it("nor to one that is longer than our service takes", () => { const { body, did } = deal({ list: Array.from({ length: 12 }, (_, i) => `Thing ${i}`) }); return on(body, async (p) => { assert.ok(off(p, "Let Moss trade real money")); says(p, "That's 12. A list holds 10 at most."); await p.press("Let Moss trade real money"); assert.deepEqual(did, []); }); });
  it("the exact limits are one touch away, written as they are signed", () => on(deal({ number: 12.5, day: 62.5 }).body, async (p) => { says(p, "One buy: $12.50 at most"); await p.press(w("yExact")); says(p, "$2.50", "$5 per buy, $25 per 24 hours", "$12.50 per trade, $62.50 per day, stop buying 5% under its best, 24 operations a day", "Lasts 30 days, then you renew it", "Robinhood Chain", w("yXKey")); }));
});

describe("one number", () => {
  const page = (o: Partial<Parameters<typeof One>[0]> = {}) => { const did: string[] = []; return { did, body: () => h(One, { name: "Moss", number: null, day: null, coins: true, opening: "trade" as Opening, onNumber: (n) => did.push(`${n}`), onNext: () => did.push("next"), onLater: () => did.push("later"), ...o }) }; };
  it("nothing is chosen for anybody, and without a number nobody goes on", () => { const { body, did } = page(); return on(body, async (p) => { says(p, w("nHead", { name: "Moss" })); assert.equal(p.container.querySelectorAll("[role=radio][aria-checked=true]").length, 0); assert.ok(off(p, /^Next\./)); await p.press(/^Next\./); assert.deepEqual(did, []); await p.press("$10"); assert.deepEqual(did, ["10"]); }); });
  it("the day is said with the number, and only a board goes on: nothing is signed here", () => { const { body, did } = page({ number: 25, day: 125 }); return on(body, async (p) => { says(p, "And $125 at most in one day."); assert.equal(p.container.querySelector(".mw-bow"), null, "no bow on this page"); await p.press("Next"); assert.deepEqual(did, ["next"]); }); });
  it("less than one planned buy is said to buy hardly anything, and only for new coins", async () => { await on(page({ number: 1, day: 5 }).body, (p) => says(p, w("nTiny", { name: "Moss" }))); await on(page({ number: 1, day: 5, coins: false }).body, (p) => never(p, w("nTiny", { name: "Moss" }))); await on(page({ number: 5, day: 25 }).body, (p) => never(p, w("nTiny", { name: "Moss" }))); });
  it("where they would have to wait, signing later is offered beside going on", async () => {
    const { body, did } = page({ number: 10, day: 50, opening: "held" }); await on(body, async (p) => { says(p, w("nHeld"), w("nHeldWhy")); await p.press(w("nLater", { name: "Moss" })); assert.deepEqual(did, ["later"]); });
    await on(page({ opening: "unknown" }).body, (p) => { says(p, w("nUnknown")); assert.equal(p.find(w("nLater", { name: "Moss" })), null); }); await on(page({ opening: null }).body, (p) => never(p, w("nHeld"), w("nUnknown")));
  });
});

describe("signing", () => {
  type C = Parameters<typeof Sign>[0]["c"];
  const page = (o: Partial<C> = {}) => { const did: string[] = [], c = { busy: true, status: "", error: "", armed: false, grant: null, retryActivation: () => { did.push("again"); }, ...o } as C; const Body = () => h(Sign, { c, moment: useMoment(c), name: "Moss" }); return { did, body: () => h(Body) }; };
  it("while it is under way nothing is called done, and there is nothing to press", () => on(page({ status: "sealing the permission grant…" }).body, (p) => { says(p, w("hHead"), w("hSign1")); never(p, w("hHeadDone"), w("hNotStored")); assert.equal(p.container.querySelectorAll("button").length, 0); }));
  it("it lands only when our service has it", async () => { await on(page({ grant: {}, status: "handing the grant to the worker…" }).body, (p) => { never(p, w("hHeadDone")); says(p, w("hHand")); }); await on(page({ grant: {}, armed: true, busy: false }).body, (p) => { says(p, w("hHeadDone")); never(p, /\b(running|trading now|is live)\b/i); }); });
  it("signed and not taken in is said as that, with why, and only a bow asks again", () => { const { body, did } = page({ grant: {}, busy: false, error: "The service did not answer." }); return on(body, async (p) => { says(p, w("hNotStored"), w("hNotStoredWhy"), "The service did not answer."); never(p, w("hHeadDone"), /nothing was signed/i); assert.ok(p.container.querySelector(".mw-bow"), "it asks for a new signature, so it is a bow"); assert.deepEqual(did, []); await p.press(w("hAgain")); assert.deepEqual(did, ["again"]); }); });
});

describe("the key", () => {
  const SECRET = `0x${"5e".repeat(32)}`, own = { smartAccount: "0x7a1F2b9C4d5E6f708192A3b4C5d6E7f8091a2B3c", demoOwnerPrivateKey: SECRET } as unknown as Grant, login = { smartAccount: own.smartAccount, binding: { version: "privy-did-owner-v1" } } as unknown as Grant;
  const page = (grant: Grant, way: "email" | "x" | null = "email") => { const did: string[] = []; const Body = () => { const [backupAck, setBackupAck] = useState(false), [reveal, setReveal] = useState(false); return h(TheKey, { c: { backupAck, setBackupAck, reveal, setReveal, confirmPrivyBackup: () => { did.push("login"); }, confirmKeyBackup: () => { did.push("own key"); } }, grant, way, onKept: () => { did.push("kept"); } }); }; return { did, body: () => h(Body) }; };
  const tick = async (p: Page) => { await act(async () => { p.container.querySelector<HTMLInputElement>("input[type=checkbox]")!.click(); }); await settle(); };
  it("nobody goes on before they have ticked it", () => { const { did, body } = page(own); return on(body, async (p) => { assert.ok(off(p, "Next")); await p.press("Next"); assert.deepEqual(did, []); says(p, w("kFirst")); await tick(p); await p.press("Next"); assert.deepEqual(did, ["own key", "kept"]); }); });
  it("a key of their own is not on the page until they ask, and goes again when they hide it", () => on(page(own).body, async (p) => { assert.ok(!p.container.innerHTML.includes(SECRET)); says(p, w("kOwnHead"), w("kOwnWhy")); await p.press(w("kShow")); assert.ok(p.text().replace(/\s/g, "").includes(SECRET)); await p.press(w("kHide")); assert.ok(!p.container.innerHTML.includes(SECRET)); assert.equal(p.sent.filter((s) => JSON.stringify(s).includes("5e5e")).length, 0, "and it is sent nowhere"); }));
  it("whoever came with mail or X is told what their key is, and no key is spoken of", async () => { await on(page(login).body, (p) => { says(p, "Your email is the only key to this money.", w("kWhy"), w("kTick")); never(p, w("kShow"), "0x"); }); await on(page(login, "x").body, (p) => says(p, "Your X account is the only key to this money.")); await on(page(login, null).body, (p) => says(p, "Your sign-in is the only key to this money.")); });
});

describe("what is still missing", () => {
  type S = Parameters<typeof Ending>[0]["status"];
  const page = (status: S, opening: Opening | null) => { const did: string[] = []; return { did, body: () => h(Ending, { name: "Moss", status, opening, onMoney: () => did.push("money"), onHome: () => did.push("home") }) }; }, has = (cashUsdg: string, ethWei: string, gasSponsored = false) => ({ balances: { cashUsdg, ethWei }, gasSponsored }) as unknown as S;
  it("where nobody may trade yet, waiting is the board and sending is only a word", () => { const { did, body } = page(has("0", "0"), "held"); return on(body, async (p) => { says(p, w("bWait"), w("bWaitWhy", { name: "Moss" })); assert.equal(p.find(w("sAddMoney")), null); await p.press(w("sHome", { name: "Moss" })); await p.press(w("bAnyway")); assert.deepEqual(did, ["home", "money"]); }); });
  it("open and empty: money is the next stone", () => { const { did, body } = page(has("0", "0"), "trade"); return on(body, async (p) => { says(p, w("sNeedDollars", { name: "Moss" })); await p.press(w("sAddMoney")); await p.press(w("bLater")); assert.deepEqual(did, ["money", "home"]); }); });
  it("what nobody could read is a question and never empty", () => on(page(null, "trade").body, (p) => { says(p, w("sMaybeDollars", { name: "Moss" })); never(p, w("sNeedDollars", { name: "Moss" })); assert.deepEqual(stonesOf({ status: null, opening: null }).map((s) => s.state), ["done", "unknown", "unknown", "unknown", "missing"]); }));
  it("dollars without ETH, and no ETH stone at all where the fee is paid for them", async () => { await on(page(has("20000000", "0"), "trade").body, (p) => says(p, w("sNeedEther", { name: "Moss" }), w("sAddEther"))); await on(page(has("20000000", "0", true), "trade").body, (p) => { says(p, w("sNeedLook", { name: "Moss" })); never(p, w("sEther")); }); });
  it("nothing here starts anybody: there is no such button, and no bow", async () => { for (const o of ["trade", "held", "unknown", null] as (Opening | null)[]) await on(page(has("20000000", "90000000000000000"), o).body, (p) => { assert.equal(p.container.querySelector(".mw-bow"), null); never(p, /\bstart\b/i); assert.deepEqual(p.asked(), []); }); });
});

describe("what the account says", () => {
  type V = Parameters<typeof Decide>[0]["view"];
  const page = (view: V, name: string | null = null) => { const did: string[] = []; return { did, body: () => h(Decide, { view, name, busy: false, onRetry: () => did.push("retry"), onFresh: () => did.push("fresh"), onSignedOut: () => did.push("out") }) }; };
  it("one sentence and one way on for each answer", async () => {
    for (const [view, name, sentence, board, href] of [["exists", "Robin", "You already have Robin.", w("dHome"), "/home"], ["exists", null, w("dHaveOne"), w("dHome"), "/home"], ["stopped", "Robin", "You have Robin. You stopped it.", w("dAgain"), "/home"], ["resume", null, w("dResume"), w("dResumeGo"), "/grant#resign"], ["check-failed", null, w("dCheck"), w("dPermission"), "/grant"], ["no-signer", null, w("dNoPrivy"), w("dPermission"), "/grant"], ["declined", null, w("dDeclined"), w("dApps"), "/connect/apps"]] as [V, string | null, string, string, string][])
      await on(page(view, name).body, (p) => { says(p, sentence); assert.equal(p.find(board)?.getAttribute("href"), href, view); assert.equal(p.container.querySelector(".mw-bow"), null); });
    const failed = page("failed"); await on(failed.body, async (p) => { says(p, w("dFailed"), w("dFailedWhy")); never(p, w("dHaveOne"), /no agent/i); await p.press(w("dTry")); assert.deepEqual(failed.did, ["retry"]); });
  });
  it("whoever may still have money in an old one is shown the way to it", async () => { for (const v of ["stopped", "resume"] as V[]) await on(page(v).body, (p) => assert.equal(p.find(w("dOut"))?.getAttribute("href"), "/withdraw", v)); });
});

