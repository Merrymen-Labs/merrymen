/**
 * HUNTING NEW COINS, PRESSED ON THE PAGE ITSELF. One bow turns on real money, the search and the fast exits together, so
 * what it sends, what it leaves alone and what is said afterwards each have to be true: no limit, no key and no coin on
 * the list moves with it, and nobody is told it works before it was read back. What `useKeeping` sends by itself is in
 * save.test.ts; the locks for real money are in gate.test.ts.
 */
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { act } from "react";
import { json, openHouse, OWNER_A, OWNER_B, settle, type Answer, type House, type Standing, type Stored, type Tentative } from "./stand-in";

let house: House, p: Tentative;
const BEFORE = { strategy: "steady-basket", tickSeconds: 60, assetMode: "stocks", basketSymbols: ["AAPL"], slippageBps: 100, llmMaxActionUsdg: 10, scoutBudgetUsdg: 0, officialCoinsEnabled: false, discoveryEnabled: false };
before(async () => { house = await openHouse(); });
after(() => house.close());
beforeEach(async () => { await house.store(OWNER_A, BEFORE); await house.store(OWNER_B, { strategy: "even-keel" }); });
afterEach(() => p.done());

const open = async (answer?: Answer, standing: Standing = {}, at = "/settings#trencher-setup") => { p = await house.open(at, standing, answer); };
const BOW = "Hunt with real money", PRESET = { strategy: "trencher", assetMode: "crypto", tickSeconds: "15", officialCoinsEnabled: true, discoveryEnabled: true, trencherFastEnabled: true, liveTradingEnabled: true, trencherLiveEnabled: true, owner: OWNER_A };
const isPut = (init?: RequestInit) => init?.method === "PUT", way = () => p.container.querySelector('a[href="/grant#resign"]');
/** A server that takes a save, but not these parts of it. It names them beside its ok. */
const leavingOut = (...left: string[]): Answer => async (url, init) => { if (url !== "/api/settings" || !isPut(init)) return null; const body = JSON.parse(String(init!.body)) as Stored; const r = await house.settings(url, { ...init!, body: JSON.stringify(Object.fromEntries(Object.entries(body).filter(([k]) => !left.includes(k)))) }); return r.ok ? json({ ok: true, ignored: left }) : r; };
const kept = async () => { const s = await house.stored(); return Object.fromEntries(Object.keys(BEFORE).map((k) => [k, s[k]])); };

describe("one bow for real money", () => {
  it("nothing is agreed to by coming here; drawn, it sends the whole of it once, for this owner, and moves no limit and no coin", async () => {
    await open(); assert.equal(p.asked().length, 0); assert.equal(way(), null); await p.press(BOW); assert.deepEqual(p.puts(), [PRESET]);
    assert.deepEqual(await kept(), { ...BEFORE, strategy: "trencher", tickSeconds: 15, assetMode: "crypto", officialCoinsEnabled: true, discoveryEnabled: true }); assert.ok(way(), "and now the way to the permission stands there"); assert.equal(p.nods.length, 1); assert.equal(p.refreshed.chat, 1);
  });
  it("two quick presses are one order", async () => { let go!: () => void; const wait = new Promise<void>((ok) => { go = ok; }); await open(async (url, init) => { if (url === "/api/settings" && isPut(init)) await wait; return null; }); const bow = p.find(BOW)!; await act(async () => { bow.click(); bow.click(); }); await act(async () => { p.find(/^(Hunt with real money|Setting out)$/)?.click(); }); assert.equal(p.puts().length, 1); go(); await settle(); assert.equal(p.puts().length, 1); assert.ok(way()); });
  it("a yes from the server with nothing changed behind it is not reported as hunting", async () => {
    await open((url, init) => (url === "/api/settings" && isPut(init) ? json({ ok: true }) : null)); await p.press(BOW); assert.equal(p.puts().length, 1); assert.equal(way(), null); assert.deepEqual(p.nods, []); assert.match(p.text(), /It was accepted, but I couldn't check all of it\. I may already trade with real money\./); assert.ok(p.find("Look again")); assert.ok(p.find(BOW), "it is still off as far as anybody can see");
  });
  it("a refusal is said in the server's words, and the next press sends the very same", async () => {
    let busy = true; await open((url, init) => (busy && url === "/api/settings" && isPut(init) ? json({ errors: ["Settings are busy. Try again."] }, 503) : null)); await p.press(BOW); assert.match(p.text(), /Settings are busy\. Try again\./); assert.equal(way(), null); assert.deepEqual(p.nods, []); busy = false; await settle(1200); await p.press(BOW); const [one, two] = p.puts(); assert.deepEqual(one, two); assert.equal(p.puts().length, 2); assert.ok(way());
  });
  it("the service still restores this agent: that stays said after it was switched on, and nobody is sent to sign for it", async () => {
    const hold = /The service is still restoring this agent\. Settings can be saved now; wallet signatures will not remove that hold\./; await open(undefined, { down: "recovery" }); assert.match(p.text(), hold); await p.press(BOW); assert.deepEqual(p.puts(), [PRESET]); assert.match(p.text(), hold); assert.equal(way(), null); assert.doesNotMatch(p.text(), /I'm at it\./);
  });
});

describe("only set up", () => {
  const TRY = "Only set it up", SET = /It is set up\. Keep it, and I hunt from my next look, without touching either switch for real money\./;
  it("sends nothing and turns on nothing, however often it is pressed; kept, it is everything but the two switches for real money", async () => {
    await open(); await p.press(TRY); assert.match(p.text(), SET); assert.equal(p.find(TRY), null); assert.equal(p.puts().length, 0); assert.equal(way(), null); await p.press("Keep"); assert.equal(p.puts().length, 1); const sent = p.puts()[0]!; assert.ok(!("liveTradingEnabled" in sent) && !("trencherLiveEnabled" in sent)); assert.equal(sent.strategy, "trencher"); assert.equal(sent.owner, OWNER_A);
    const s = await house.stored(); assert.deepEqual([s.strategy, s.tickSeconds, s.assetMode, s.officialCoinsEnabled, s.discoveryEnabled, s.trencherFastEnabled], ["trencher", 15, "crypto", true, true, true]); assert.notEqual(s.liveTradingEnabled, true); assert.notEqual(s.trencherLiveEnabled, true); assert.deepEqual([s.slippageBps, s.llmMaxActionUsdg, s.scoutBudgetUsdg, s.basketSymbols], [100, 10, 0, ["AAPL"]]);
  });
  it("what the owner changes about it afterwards is what is kept", async () => { await open(); await p.press(TRY); await p.goto("/settings#fast"); assert.equal(p.find("Leave fast")!.getAttribute("aria-checked"), "true"); await p.press("Leave fast"); await p.press("Keep"); assert.equal(p.puts()[0]!.strategy, "trencher"); assert.notEqual(p.puts()[0]!.trencherFastEnabled, true); assert.notEqual((await house.stored()).trencherFastEnabled, true); });
  it("other changes that wait are kept with it, and the bow for real money says that they come first", async () => { await open(); await p.press(TRY); await p.goto("/settings#name"); await p.write(/name/i, "Captain"); await p.goto("/settings#trencher-setup"); await p.press(BOW); assert.equal(p.puts().length, 0, "real money never travels with something else"); await p.press("Keep"); assert.equal(p.puts()[0]!.agentName, "Captain"); assert.equal(p.puts()[0]!.strategy, "trencher"); });
  it("a pace that can't be read is replaced by it; anything else that can't be read still holds the whole save back, and is named", async () => {
    await open(undefined, {}, "/settings#lookevery"); await p.write("Another amount", "oops"); await p.goto("/settings#trencher-setup"); await p.press(TRY); await p.press("Keep"); assert.equal(Number(p.puts()[0]!.tickSeconds), 15); await p.done(); await house.store(OWNER_A, BEFORE);
    await open(undefined, {}, "/settings#lookevery"); await p.write("Another amount", "oops"); await p.goto("/settings#slip"); await p.write("Another amount", "nope"); await p.goto("/settings#trencher-setup"); await p.press(TRY); await p.press("Keep"); assert.equal(p.puts().length, 0); assert.match(p.text(), /Not kept\. ?How far a price may slip: I can't read that figure\./);
  });
});

describe("what a save says afterwards", () => {
  const wait = () => { let go!: () => void; const until = new Promise<void>((ok) => { go = ok; }); return { until, go }; };
  it("while it is on its way nothing can be changed and nothing is sent again", async () => {
    const hand = wait(); await open(async (url, init) => { if (url === "/api/settings" && isPut(init)) await hand.until; return null; }, {}, "/settings#huntlive"); await p.goto("/settings#fast"); await p.press("Leave fast"); await p.goto("/settings#huntlive"); const keep = p.find("Keep")!; await act(async () => { keep.click(); keep.click(); }); assert.equal(p.puts().length, 1); await act(async () => { p.find("Use real money in the hunt")!.click(); }); assert.equal(p.find("Use real money in the hunt")!.getAttribute("aria-checked"), "false"); await act(async () => { p.find("Keep")?.click(); }); assert.equal(p.puts().length, 1); hand.go(); await settle(); assert.equal(p.puts().length, 1); await p.press("Use real money in the hunt"); assert.equal(p.find("Use real money in the hunt")!.getAttribute("aria-checked"), "true", "and afterwards it can");
  });
  it("another login's settings that come back are not taken for this owner's", async () => {
    await open(async (url, init) => { if (url !== "/api/settings" || !isPut(init)) return null; const r = await house.settings(url, init!); p.another(OWNER_B); return r; }, {}, "/settings#fast"); await p.press("Leave fast"); await p.press("Keep"); assert.equal(p.puts().length, 1); assert.deepEqual(p.nods, []); assert.doesNotMatch(p.text(), /From my next look/); assert.equal((await house.stored(OWNER_B)).trencherFastEnabled, undefined);
  });
  it("what the server left out is named and shown as it really is, the rest is kept, and only that part is sent again", async () => {
    let left = ["tickSeconds"]; await open((url, init) => (left.length ? leavingOut(...left)(url, init) : null), {}, "/settings#lookevery"); await p.write("Another amount", "15"); await p.goto("/settings#fast"); await p.press("Leave fast"); await p.press("Keep"); assert.match(p.text(), /But not this one: How often I look\./); assert.match(p.nods.at(-1) ?? "", /fast/); await p.goto("/settings#lookevery"); assert.match(p.text(), /60 seconds/); assert.equal((await house.stored()).trencherFastEnabled, true);
    left = []; await p.write("Another amount", "15"); await p.press("Keep"); assert.deepEqual(p.puts().at(-1), { tickSeconds: "15", owner: OWNER_A }); assert.equal((await house.stored()).tickSeconds, 15);
  });
  it("a part left out, and the rest not read back: both are said, and nothing is called kept", async () => {
    let sent = false; await open(async (url, init) => { if (url !== "/api/settings") return null; if (isPut(init)) { sent = true; return leavingOut("tickSeconds")(url, init); } return sent ? json({ error: "Settings are busy." }, 503) : null; }, {}, "/settings#lookevery"); await p.write("Another amount", "15"); await p.goto("/settings#fast"); await p.press("Leave fast"); await p.press("Keep"); assert.equal(p.puts().length, 1); assert.match(p.text(), /the server left out "how often it checks the market \(seconds\)"\. It was accepted, but I couldn't read it back\. Look again before you rely on it\./); assert.deepEqual(p.nods, []);
  });
  it("all of it left out is not a save", async () => { await open(leavingOut("agentBrief"), {}, "/settings#orders"); await p.write("What should I always keep in mind?", "Dry, please"); await p.press("Keep"); assert.deepEqual(p.puts(), [{ agentBrief: "Dry, please", owner: OWNER_A }]); assert.match(p.text(), /The server left out: .+\./); assert.deepEqual(p.nods, []); });
  it("the three switches for posts on X wait and are kept like any other", async () => {
    await open(undefined, {}, "/settings#xwallet"); for (const [at, key] of [["xwallet", "xPublicWalletIntro"], ["xaddresses", "xTokenAddresses"], ["xresults", "xTradeResults"]] as const) { await p.goto(`/settings#${at}`); const turn = p.container.querySelector<HTMLElement>(`#s-${at} [role=switch]`)!; assert.equal(turn.getAttribute("aria-checked"), "false"); await p.press(turn.textContent!.trim()); await p.press("Keep"); assert.deepEqual(p.puts().at(-1), { [key]: true, owner: OWNER_A }); } assert.equal(p.puts().length, 3);
  });
});
