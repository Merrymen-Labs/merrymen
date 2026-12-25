/** The whole way, from a stranger to what is still missing: what each press does, what is sent, and that only the bow signs. */
import { ACCOUNT, DID, hand, privy, SIGNER } from "./stand-in-wallet";
import { json, largeLetters, open, settle, type Standing } from "./stand-in";
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { act } from "react";
import { typed } from "../../kit/test-hand";
import First from "./index";
import { FIRST_KEY, NOTHING, type Kept } from "./kept";
import { FIRST } from "./words";

const LOOK = '{"body":"wren","seed":7}', DRAFT = "merryman.look.v1:draft", w = (k: keyof typeof FIRST, name = "Moss") => (FIRST[k] as string).replaceAll("{name}", name), wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
/** A server that remembers who is signed in and what it was told. */
function server(o: { opening?: string; session?: string | null; auth?: number } = {}) {
  const s = { session: o.session ?? null, answer: (url: string, init?: RequestInit): Response | null => {
    if (url === "/api/auth/session") return json({ hosted: true, address: s.session }); if (url.startsWith("/api/grants")) return json({ exists: false, grant: null, tenant: s.session, balances: null }); if (url === "/api/auth/privy") { if (init?.method !== "POST") return json({ nonce: "n", message: "It is me." }); if (o.auth) return json({ error: "That signature did not match this sign-in. Try again." }, o.auth); s.session = SIGNER; return json({ ok: true }); }
    if (url === "/api/settings") return init?.method === "PUT" ? json({ ok: true, ignored: [] }) : json({ values: {} }); if (url.startsWith("/api/opening")) return o.opening ? json({ level: o.opening }) : null; if (url.startsWith("/api/tier")) return json({ why: "unconfigured", agentTokens: null }); if (url.startsWith("/api/look")) return json({ slug: null, look: null, looks: [] }); return null;
  } }; return s;
}
type Page = Awaited<ReturnType<typeof open>>;
async function visit(at: string, o: { kept?: Partial<Kept>; face?: boolean; standing?: Standing; server?: ReturnType<typeof server>; before?: () => void }, look: (p: Page, s: ReturnType<typeof server>) => Promise<void>) {
  const s = o.server ?? server({ opening: "trade", session: o.standing?.signedIn ? SIGNER : null });
  const p = await open(at, First, o.standing ?? {}, { answer: s.answer, before: () => { if (o.kept) localStorage.setItem(FIRST_KEY, JSON.stringify({ ...NOTHING, ...o.kept })); if (o.kept || o.face) localStorage.setItem(DRAFT, LOOK); o.before?.(); } });
  try { await settle(12); assert.doesNotMatch(p.text(), /\{\w+\}|undefined|NaN|\[object/); await look(p, s); } finally { await p.done(); }
}
const says = (p: Page, ...words: string[]) => { for (const x of words) assert.ok(p.text().includes(x), `"${x}" is not in: ${p.text()}`); }, kept = () => JSON.parse(localStorage.getItem(FIRST_KEY)!) as Kept, at = () => window.location.pathname + window.location.hash;
const board = (p: Page) => p.find(/^Keep /)!, signed = () => [...hand.signed], wrote = (p: Page) => p.asked().map((s) => `${s.method} ${s.url}`);
afterEach(() => { privy.reset(); hand.reset(); });

describe("a stranger", () => {
  it("meets one, keeps it, connects, and nothing was sent before they pressed", () => visit("/create", { server: server({ opening: "trade" }) }, async (p) => {
    says(p, w("mHead"), w("mWhy")); assert.ok(localStorage.getItem(DRAFT), "whoever stands there is kept from their first second"); const name = kept().name; assert.ok(name); assert.equal(board(p).textContent, `Keep ${name}`); assert.deepEqual(wrote(p), []); assert.deepEqual(privy.asked, []);
    await p.press(/^Keep /); assert.equal(at(), "/create#connect"); says(p, w("cHead", name), w("cWhy")); assert.deepEqual(wrote(p), []); assert.deepEqual(privy.asked, [], "a page that opens asks nobody to sign in");
    await p.press("With email"); assert.deepEqual(privy.asked, ["login email"]); says(p, w("cAuthEmail")); await act(async () => privy.set({ who: "email" })); await settle(12); assert.deepEqual(wrote(p), ["POST /api/auth/privy"]); assert.deepEqual(privy.asked, ["login email", "personal_sign"]); says(p, w("cDone"));
  }));
  it("the first page of a visit leaves the focus alone; the one after signing in takes it, also when the account was read in between", () => visit("/create#connect", { face: true, kept: { name: "Moss", step: "connect" } }, async (p) => {
    const front = () => p.container.querySelector(".fi-front"); says(p, w("cHead")); assert.notEqual(document.activeElement, front());
    await p.press("With email"); await act(async () => privy.set({ who: "email" })); await settle(12); await p.become({ reading: true }); says(p, FIRST.vWait); await p.become({ signedIn: true }); await settle(12); says(p, w("nHead")); assert.ok(front()); assert.equal(document.activeElement, front());
  }));
  it("what the server sends says to a browser without scripts why nothing can be pressed, and to nobody else", async () => {
    const p = await open("/create", First, {}, { sent: true, answer: server({ opening: "trade" }).answer });
    try { await settle(12); assert.match(p.markup, /<noscript><p class="fhill-mute">This page needs scripts, and this browser has them switched off\.<\/p><\/noscript>/); assert.doesNotMatch(p.container.querySelector(".fhill-in")!.outerHTML.replace(/<noscript>.*?<\/noscript>/g, ""), /needs scripts/); } finally { await p.done(); }
  });
  it("a name our service would not take is said where it is written, and goes no further", () => visit("/create", {}, async (p) => {
    const write = (name: string) => typed(p.dom, p.container.querySelector<HTMLInputElement>(".fi-name-in")!, name);
    for (const name of ["🏹", "007", "<b>Hob</b>"]) { await write(name); assert.ok(!p.text().includes(w("mBadName")), "nothing is said while they write"); await p.press(/^Keep /); assert.equal(at(), "/create#meet"); says(p, w("mBadName")); }
    await write(" "); await p.press(/^Keep /); says(p, w("mNoName")); await write("Робин 7"); assert.ok(!p.text().includes(w("mBadName"))); await p.press(/^Keep /); assert.equal(at(), "/create#connect"); says(p, w("cHead", "Робин 7"));
  }));
  it("another one comes and the one before can be called back", () => visit("/create", {}, async (p) => { const first = kept().name, face = localStorage.getItem(DRAFT); await p.press("Another"); await settle(12); assert.notEqual(kept().name, first); assert.notEqual(localStorage.getItem(DRAFT), face); await p.press("Previous"); await settle(12); assert.equal(kept().name, first); assert.equal(localStorage.getItem(DRAFT), face); assert.deepEqual(wrote(p), []); }));
  it("where new ones have to wait, it is said before anybody is asked for a mail", () => visit("/create", { server: server({ opening: "held" }) }, async (p) => { says(p, w("mWhy"), w("mWait")); assert.ok(p.text().indexOf(w("mWhy")) < p.text().indexOf(w("mWait")), "it comes under what is being read, and takes nothing away"); assert.ok(!p.text().includes(w("cEmail"))); }));
  it("where they may trade, or nobody could say, nothing is said about waiting", async () => { await visit("/create", { server: server({ opening: "trade" }) }, async (p) => { says(p, w("mWhy")); assert.ok(!p.text().includes(w("mWait"))); }); });
  it("with large letters the name stands on the hill, and all that is said beside it stays", () => visit("/create", { before: largeLetters }, async (p) => { assert.ok(p.container.querySelector(".fi-page .fi-name"), "the name stands on the hill"); says(p, w("mHead"), w("mWhy")); assert.ok(board(p)); await p.press(/^Keep /); assert.equal(at(), "/create#connect"); }));
  it("a browser that does not remember says so", () => visit("/create", { before: () => { Object.getPrototypeOf(localStorage).setItem = () => { throw new Error("QuotaExceededError"); }; } }, async (p) => says(p, w("mForget"))));
  it("no address skips the way in", async () => { for (const step of ["number", "yes", "coins"]) await visit(`/create#${step}`, { kept: { name: "Moss", step: "yes", number: 10 } }, async (p) => { says(p, w("cHead")); assert.equal(p.container.querySelector(".mw-bow"), null); assert.deepEqual(wrote(p), []); }); });
});

describe("connecting goes wrong", () => {
  const here = { kept: { name: "Moss", step: "connect" as const } };
  it("the service does not start: its own reason, and both ways out", async () => { privy.set({ ready: false, error: new Error("Could not load") }); await visit("/create#connect", here, async (p) => { says(p, "Sign-in couldn't start: Could not load", w("cStuckWhy"), w("cResetWhy")); assert.ok(p.find(w("cTry"))); assert.ok(p.find(w("cReset"))); }); });
  it("it is still starting: both boards are there and hear nothing", async () => { privy.set({ ready: false }); await visit("/create#connect", here, async (p) => { says(p, w("cStarting")); await p.press("With email"); assert.deepEqual(privy.asked, []); }); });
  it("they closed the window: said once, and both boards are there again", () => visit("/create#connect", here, async (p) => { await p.press("With X"); assert.deepEqual(privy.asked, ["login twitter"]); says(p, w("cAuthX")); await act(async () => privy.fails()); says(p, "Sign-in didn't finish. Try again."); assert.ok(p.find("With email")); assert.ok(p.find("Start over")); assert.deepEqual(wrote(p), []); }));
  it("our server says no: its own words, and one board that tries again", () => visit("/create#connect", { ...here, server: server({ auth: 401 }) }, async (p) => { await p.press("With email"); await act(async () => privy.set({ who: "email" })); await settle(12); says(p, "That signature did not match this sign-in. Try again."); assert.ok(p.find(w("cTry"))); assert.equal(p.find("With email"), null, "they are signed in there already"); }));
  it("no wallet came with it: one is made, once", () => visit("/create#connect", here, async (p) => { await p.press("With email"); await act(async () => privy.set({ who: "email", wallet: false })); await settle(12); assert.equal(privy.asked.filter((x) => x === "createWallet").length, 1); assert.deepEqual(wrote(p), ["POST /api/auth/privy"]); }));
});

describe("signed in", () => {
  const signedIn: Standing = { signedIn: true }, here = (o: Partial<Kept> = {}) => ({ kept: { name: "Moss", step: "yes" as const, number: 10, ...o }, standing: signedIn });
  const inside = async (at0: string, o: Parameters<typeof visit>[1], look: Parameters<typeof visit>[2]) => { privy.set({ who: "email" }); await visit(at0, o, look); };
  it("a reload opens the page they were on, and does nothing", () => inside("/create", here(), async (p) => { says(p, w("yHead"), "Moss may buy and sell by itself: up to $10 at once, $50 a day, until ", "They can lose all their value, and then the money is gone."); assert.equal(at(), "/create#yes"); assert.deepEqual(wrote(p), []); assert.equal(signed().length, 0); }));
  it("a yes without a number goes back to the number", () => inside("/create#yes", here({ number: null }), async (p) => { says(p, w("nHead")); assert.equal(p.container.querySelector(".mw-bow"), null); }));
  it("number, day, deal: nothing is sent until the bow is drawn, and then exactly what stood there", () => inside("/create#number", here({ number: null, step: "number" }), async (p) => {
    await p.press("$25"); says(p, "And $125 at most in one day."); await p.press("$10"); await p.press("Next"); assert.equal(at(), "/create#yes"); says(p, "up to $10 at once, $50 a day, until "); assert.deepEqual(wrote(p), []); assert.equal(signed().length, 0);
    hand.slowly(); await p.press("Let Moss trade real money"); await settle(20); assert.deepEqual(wrote(p), ["PUT /api/settings"]); const put = p.asked()[0]!.body as Record<string, unknown>;
    assert.equal(put.owner, SIGNER); assert.equal(put.agentName, "Moss"); assert.equal(put.strategy, "trencher"); assert.equal(put.liveTradingEnabled, true); assert.equal(put.trencherLiveEnabled, true); assert.deepEqual(put.basketSymbols, []);
    assert.equal(signed().length, 1); assert.deepEqual(signed()[0]!.caps, { perTradeUsdg: 10, dailyUsdg: 50, expiryDays: 30, maxDrawdownPct: 5, maxOpsPerDay: 24 });
    for (let i = 0; i < 4; i++) { says(p, w("hHead")); assert.ok(!p.text().includes(w("hHeadDone")), "not before our service has it"); assert.equal(p.find("Let Moss trade real money"), null); await act(async () => hand.step!.go()); await settle(12); }
    says(p, w("hHeadDone")); await wait(1000); says(p, "Your email is the only key to this money."); assert.equal(signed().length, 1, "signed once"); assert.equal(kept().made, "0x7a1f2b9c4d5e6f708192a3b4c5d6e7f8091a2b3c");
    await p.press("Next"); says(p, w("kFirst")); await act(async () => { p.container.querySelector<HTMLInputElement>("input[type=checkbox]")!.click(); }); await p.press("Next"); says(p, w("sHead")); assert.ok(p.container.querySelector(`[aria-label="${w("sList")}"]`), "the stones"); assert.deepEqual(wrote(p), ["PUT /api/settings"], "nothing else was written on the way");
  }));
  it("the day they set themselves is what is signed", () => inside("/create#yes", here({ day: 20 }), async (p) => { says(p, "up to $10 at once, $20 a day, until "); await p.press("Let Moss trade real money"); await settle(20); assert.equal(signed()[0]!.caps.dailyUsdg, 20); }));
  it("a list they picked is what is saved, and nothing of the new coins", () => inside("/create#yes", here({ list: ["TSLA", "NVDA"] }), async (p) => { says(p, "It buys NVIDIA and Tesla. That can lose all its value, and then the money is gone."); await p.press("Let Moss trade real money"); await settle(20); const put = p.asked()[0]!.body as Record<string, unknown>; assert.equal(put.strategy, "steady-basket"); assert.deepEqual([...(put.basketSymbols as string[])].sort(), ["NVDA", "TSLA"]); assert.equal("trencherLiveEnabled" in put, false); }));
  it("the wallet said no: that stands first on the deal, and the bow is there again", () => inside("/create#yes", here(), async (p) => { hand.refuses = "User rejected the request.\n\nRequest Arguments:\n  from: 0x3f5C\n\nVersion: viem@2.0.0"; await p.press("Let Moss trade real money"); await settle(20); says(p, w("hFailed"), w("hSaidNo")); assert.doesNotMatch(p.text(), /viem|Request Arguments|nothing was signed/i); assert.ok(p.text().indexOf(w("hSaidNo")) < p.text().indexOf("Moss may buy and sell")); assert.equal(signed().length, 1); hand.refuses = null; await p.press("Let Moss trade real money"); await settle(20); says(p, w("hHeadDone")); assert.equal(signed().length, 2); }));
  it("signed and not taken in: nothing is signed again by itself, and only the bow asks once more", () => inside("/create#yes", here(), async (p) => {
    hand.handoff = "The service did not answer."; await p.press("Let Moss trade real money"); await settle(20); says(p, w("hNotStored"), w("hNotStoredWhy"), "The service did not answer."); assert.ok(!p.text().includes(w("hHeadDone"))); assert.equal(hand.again, 0); assert.equal(at(), "/create#yes"); await wait(60); assert.equal(signed().length, 1); assert.equal(hand.again, 0);
  }));
  it("Merrymen has not opened: said on the number and on the deal, and signing later keeps them", () => inside("/create#number", { ...here({ step: "number" }), server: server({ opening: "held", session: SIGNER }) }, async (p) => { says(p, w("nHeld"), w("nHeldWhy")); await p.press("Next"); says(p, "It can't start yet: Merrymen has not opened real trading for new agents. It needs money, too.", "They can lose all their value, and then the money is gone."); await p.press("Not yet"); await p.press(w("nLater")); assert.equal(at(), "/home"); assert.equal(kept().name, "Moss"); assert.equal(kept().number, 10); assert.equal(signed().length, 0); }));
  it("one was made in another window meanwhile: the account is read again and its own page comes, and nothing is written or signed", () => {
    const s = server({ opening: "trade", session: SIGNER }), other = { ...s, answer: (url: string, init?: RequestInit) => (url.startsWith("/api/grants") ? json({ exists: true, grant: null, tenant: SIGNER, balances: null }) : s.answer(url, init)) }; let read = 0;
    return inside("/create#yes", { ...here(), server: other, standing: { signedIn: true, shell: { refreshAccount: () => { read++; } } } }, async (p) => { assert.equal(read, 0); await p.press("Let Moss trade real money"); await settle(20); assert.equal(read, 1); assert.deepEqual(wrote(p), []); assert.equal(signed().length, 0); await p.become({ signedIn: true, owner: "live", status: { exists: true } }); says(p, w("dHaveOne")); assert.ok(p.find(w("dHome"))); });
  });
  it("whoever has one already is told, whatever this browser remembers", () => inside("/create#yes", { ...here(), standing: { signedIn: true, owner: "live", status: { exists: true } } }, async (p) => { says(p, w("dHaveOne")); assert.equal(p.container.querySelector(".mw-bow"), null); }));
});

describe("the list they pick is the list that is signed", () => {
  const COIN = { symbol: "TEST", address: `0x${"d".repeat(40)}`, decimals: 18 }, BOW = "Let Moss trade real money", ours = (o: Partial<Kept> = {}) => ({ kept: { name: "Moss", step: "yes" as const, number: 10, ...o }, standing: { signedIn: true } });
  const inside = async (at0: string, o: Parameters<typeof visit>[1], look: Parameters<typeof visit>[2]) => { privy.set({ who: "email" }); await visit(at0, o, look); };
  const back = () => act(async () => { window.history.back(); await new Promise((r) => setTimeout(r, 30)); }), field = (p: Page, label: string) => [...p.container.querySelectorAll("input")].find((i) => [i.getAttribute("aria-label"), i.labels?.[0]?.textContent?.trim()].includes(label))!;
  const add = async (p: Page, coin = COIN) => { if (p.find(w("oAdd"))?.getAttribute("aria-expanded") !== "true") await p.press(w("oAdd")); await typed(p.dom, field(p, w("oAddress")), coin.address); await typed(p.dom, field(p, w("oSymbol")), coin.symbol); await p.press(w("oAddGo")); };
  const asksFor = (p: Page) => { says(p, w("oHead")); assert.equal(p.container.querySelector(".mw-bow"), null, "no bow for it"); assert.deepEqual(wrote(p), []); assert.equal(signed().length, 0); };
  const sentList = (p: Page) => { const put = p.asked()[0]!.body as { basketSymbols: string[]; customTokens: unknown; strategy: string }; return { on: put.basketSymbols, coins: put.customTokens, strategy: put.strategy }; };

  it("an address that opens the yes with nothing on the list opens the coins, and nothing is sent", () => inside("/create#yes", ours({ list: [] }), async (p) => { asksFor(p); says(p, w("oNothing")); assert.equal(at(), "/create#coins"); await p.press(w("oKeep")); asksFor(p); }));
  it("nor does a reload, or the browser's Back after the last ring went off", () => inside("/create", ours({ list: ["TSLA"] }), async (p) => {
    says(p, "It buys Tesla."); await p.press("Tesla"); await p.press(w("yRepick")); assert.equal(at(), "/create#coins"); await p.press("Tesla, TSLA"); assert.deepEqual(kept().list, []); await back(); asksFor(p); says(p, w("oNothing")); await back(); assert.equal(p.container.querySelector(".mw-bow"), null); assert.deepEqual(wrote(p), []); assert.equal(signed().length, 0);
  }));
  it("a coin they added, and no stock: after a reload the same list stands there, and that one is signed", async () => {
    let left = ""; await inside("/create#coins", ours({ step: "coins", list: ["TSLA"] }), async (p) => { await add(p); await p.press("Tesla, TSLA"); await p.press(w("oKeep")); says(p, "TEST"); assert.ok(!p.text().includes("Tesla")); left = localStorage.getItem(FIRST_KEY)!; });
    await inside("/create", { ...ours(), before: () => localStorage.setItem(FIRST_KEY, left) }, async (p) => { says(p, w("yHead"), "TEST"); assert.ok(p.find(BOW)); await p.press(BOW); await settle(20); assert.deepEqual(sentList(p), { on: ["TEST"], coins: [COIN], strategy: "steady-basket" }); assert.equal(signed().length, 1); assert.deepEqual(signed()[0]!.extraTokens, [COIN]); });
  });
  it("beside stocks it is still there after a reload, and what was added and put aside again is not", async () => {
    const other = { ...COIN, symbol: "OTHER", address: `0x${"e".repeat(40)}` }; let left = ""; await inside("/create#coins", ours({ step: "coins", list: ["TSLA"] }), async (p) => { await add(p); await add(p, other); await p.press("OTHER"); left = localStorage.getItem(FIRST_KEY)!; });
    await inside("/create#yes", { ...ours(), before: () => localStorage.setItem(FIRST_KEY, left) }, async (p) => { says(p, "It buys Tesla and TEST."); assert.doesNotMatch(p.text(), /OTHER/); await p.press(BOW); await settle(20); assert.deepEqual(sentList(p), { on: ["TSLA", "TEST"], coins: [COIN], strategy: "steady-basket" }); });
  });
  it("what cannot be read again is named and asked about before there is a bow, and going on without it is their own word", () => inside("/create#yes", ours({ list: ["TSLA", "TEST"], coins: [{ ...COIN, address: "0x12" }] }), async (p) => {
    asksFor(p); says(p, w("oLost").replace("{list}", "TEST")); assert.equal(p.find("Tesla, TSLA")?.getAttribute("aria-pressed"), "true"); assert.deepEqual(kept().lost, ["TEST"], "another reload asks again"); await p.press(w("oKeep")); assert.equal(at(), "/create#yes"); says(p, w("yHead"), "Tesla"); assert.deepEqual(kept().lost, []); await p.press(BOW); await settle(20); assert.deepEqual(sentList(p), { on: ["TSLA"], coins: [], strategy: "steady-basket" });
  }));
  it("added once more, it is on the list again and no longer asked about", () => inside("/create#yes", ours({ list: ["TEST"], coins: [] }), async (p) => { asksFor(p); says(p, w("oLost").replace("{list}", "TEST"), w("oNothing")); await add(p); assert.ok(!p.text().includes("couldn't be read again")); await p.press(w("oKeep")); says(p, w("yHead"), "TEST"); assert.ok(p.find(BOW)); }));
  it("the wallet said no after the list was saved: the second yes sends each coin once, and theirs before an older one of that name", () => {
    const older = { ...COIN, address: `0x${"a".repeat(40)}` }, s = server({ opening: "trade", session: SIGNER }), usual = s.answer; let saved: unknown[] = [older]; s.answer = (url, init) => { if (url !== "/api/settings") return usual(url, init); if (init?.method === "PUT") saved = (JSON.parse(String(init.body)) as { customTokens: unknown[] }).customTokens; return json(init?.method === "PUT" ? { ok: true, ignored: [] } : { values: { customTokens: saved } }); };
    return inside("/create#yes", { ...ours({ list: ["TEST"], coins: [COIN] }), server: s }, async (p) => { hand.refuses = "User rejected the request."; await p.press(BOW); await settle(20); says(p, w("hSaidNo")); hand.refuses = null; await p.press(BOW); await settle(20); says(p, w("hHeadDone")); const puts = p.asked().map((x) => (x.body as { customTokens: unknown }).customTokens); assert.deepEqual(puts, [[COIN, older], [COIN, older]]); });
  });
  it("a coin can't take a name that is taken, by a stock or by another coin", () => inside("/create#coins", ours({ step: "coins", list: ["AAPL"] }), async (p) => {
    for (const symbol of ["TSLA", "tsla"]) { await add(p, { ...COIN, symbol }); says(p, `Something else is called ${symbol} here.`); } await add(p); await add(p, { ...COIN, symbol: "Test", address: `0x${"e".repeat(40)}` }); says(p, "Something else is called Test here."); assert.deepEqual(kept().coins, [COIN]); assert.deepEqual(kept().list, ["AAPL", "TEST"]);
  }));
  it("more than our service takes is said on the list, before anybody signs", () => inside("/create#coins", ours({ step: "coins", list: [] }), async (p) => {
    const all = [...p.container.querySelectorAll<HTMLElement>(`[aria-label="${w("oStocks")}"] .fi-ring`)].slice(0, 11); assert.equal(all.length, 11); for (const e of all) await act(async () => { e.click(); }); await settle(); says(p, "That's 11. A list holds 10 at most."); assert.equal(p.find(w("oKeep"))!.getAttribute("aria-disabled"), "true"); await act(async () => { all[0]!.click(); }); await settle(); assert.notEqual(p.find(w("oKeep"))!.getAttribute("aria-disabled"), "true"); await p.press(w("oKeep")); assert.ok(p.find(BOW));
  }));
});

describe("coming back afterwards", () => {
  const made = ACCOUNT.toLowerCase(), day = 86_400, sec = Math.floor(Date.UTC(2027, 0, 13, 13) / 1000), local = { smartAccount: ACCOUNT, owner: SIGNER, sessionKeyAddress: "0x9f00000000000000000000000000000000000001", caps: { perTradeUsdg: 10, dailyUsdg: 50, expiryDays: 30, maxDrawdownPct: 5, maxOpsPerDay: 24 }, chainId: 4663, grantedAt: sec, expiresAt: sec + 30 * day, grantFeatures: ["trencher-pool"], grantTokens: [], binding: { version: "privy-did-owner-v1", did: DID, nonce: "n", ownerSignature: "0x" } };
  it("their own agent is called by its name, and not by one that was only met here", async () => { privy.set({ who: "email" }); await visit("/create", { kept: { made }, standing: { signedIn: true, owner: "live", status: { exists: true, grant: local, balances: null }, shell: { mine: { name: "Ketu" } } }, server: server({ opening: "trade", session: SIGNER }), before: () => { localStorage.setItem("merrymen.grant.v1", JSON.stringify(local)); localStorage.setItem(`merrymen.backup.${made}`, "1"); } }, async (p) => {
    says(p, w("sHead", "Ketu")); assert.doesNotMatch(p.text(), /Rook/, "the name that goes with the face they met"); assert.equal(kept().name, ""); assert.equal(kept().made, made, "their face still finds its way to them"); assert.deepEqual(wrote(p), []); assert.equal(signed().length, 0);
  }); });
});

describe("a setup from an assistant", () => {
  const id = `prp_${"4a".repeat(16)}`;
  it("is read on a page of its own first: from here nothing leads to a signature", async () => {
    privy.set({ who: "email" }); for (const standing of [{}, { signedIn: true }] as Standing[]) await visit(`/create?proposal=${id}#yes`, { kept: { name: "Moss", step: "yes", number: 10 }, standing }, async (p) => {
      says(p, w("dSetup"), w("dSetupWhy")); assert.equal(p.find(w("dSetupGo"))?.getAttribute("href"), `/connect/setup/${id}`); assert.equal(p.container.querySelector(".mw-bow"), null); await wait(30); assert.deepEqual(wrote(p), []); assert.equal(signed().length, 0);
    });
  });
});
