/**
 * THE ONE YES CARD, DRAWN AND PRESSED, with the real conversation behind it and a written-down network. What a press
 * sends, that nothing else ever sends anything, and what is said afterwards. A wrong answer here costs somebody money.
 */
import "../kit/test-window";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act, createElement as h, type ReactNode } from "react";
import { STOCK_TOKENS } from "@merrymen/core";
import { SLOW_DOWN, SLOW_ORDER } from "@/lib/pace-words";
import { ownerOfChatKey, useChatController, type ChatController, type Proposal } from "@/terminal/chat-controller";
import { seedSources } from "@/terminal/live";
import { json, testDom } from "@/terminal/test-dom";
import { Framed, OwnerIs } from "../frame/frame";
import { NowIs } from "../frame/now";
import { key, pointer, tap, typed, wait } from "../kit/test-hand";
import { Speak } from "../words";
import { OLD_AFTER_MS, OrderCard, OrderReceipt } from "./order";

const OWNER = `0x${"a1".repeat(20)}`, KEY = `merrymen.chat.${OWNER}`, ID = "0123456789abcdef0123456789abcdef", HASH = `0x${"9f".repeat(32)}`;
const PEPE = `0x12ab${"0".repeat(32)}ef00`, OTHER = `0x99ab${"0".repeat(32)}ef11`, FROG = `0x77ab${"0".repeat(32)}ef22`, NVDA = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!.address;
const realNow = Date.now, originalFetch = globalThis.fetch;

type Sent = { method: string; url: string; body: Record<string, unknown> | null };
let ui: ReturnType<typeof testDom>, chat: ChatController, sent: Sent[], routes: Record<string, (url: string, body: Record<string, unknown> | null) => Response | Promise<Response>>, reads: string[];
/** Everything about the owner that a test may want otherwise. */
type With = { chainId?: number; kind?: string; exists?: boolean; rule?: string | null; simulated?: boolean; recovery?: unknown; perTrade?: number | null; mode?: string; positions?: unknown[] | null; rows?: unknown[]; fresh?: unknown[]; tokens?: unknown[]; chatKey?: string; /** The permission reaches coins on a launch curve. */ curves?: boolean };

const coin = (token: string, name: string, more = {}) => ({ token, name, venue: "uniswap-v3-robinhood", priceUsd: 0.0000123, reserveUsd: 84_000, fdvUsd: 1_200_000, volume24hUsd: 310_000, change24hPct: 4, buyers24h: 210, ageDays: 3, graduated: false, onCurve: false, verdict: null, buckets: {}, poolId: null, dex: "uniswap-v3-robinhood", ...more });
const held = (symbol: string, token: string, value: number | null, more = {}) => ({ symbol, token, display_symbol: null, display_name: null, qty: "1", value_usdg: value, cost_usdg: 5, price_usd: 0.0000123, price_stale: 0, price_source: "pool", cost_from_quote: false, ...more });
const ok = (body: unknown) => ({ body, read: "ok" as const, text: "" });
const account = (w: With) => ({ session: { hosted: true, address: ownerOfChatKey(w.chatKey ?? KEY) }, status: { exists: w.exists ?? true, liveBlocker: null, grant: { chainId: w.chainId ?? 4663, grantFeatures: w.curves ? ["pons-adapter"] : [], grantTokens: [PEPE, OTHER, FROG, NVDA], ponsAdapterAddress: w.curves ? `0x${"ad".repeat(20)}` : null } } });
/** What the pages share, with one real conversation in it. */
function Bench({ w }: { w: With }) {
  chat = useChatController({ chatKey: w.chatKey ?? KEY, open: true, moves: null, deps: { sleep: () => new Promise((r) => setTimeout(r, 1)) } });
  const s = { kind: w.kind ?? "quiet" }, sources = { ...seedSources(), discoveries: ok({ fetchedAt: Math.floor(Date.now() / 1000) - 40, scanned: 20, indexUnreachable: false, rows: w.rows ?? [coin(PEPE, "PEPE / WETH 1%")], graduated: 0, fresh: w.fresh ?? [], chain: { launchpad: true }, verdictsWhy: null, truncated: false }), market: ok({ tokens: w.tokens ?? [{ symbol: "NVDA", address: NVDA, priceUsd: 141, priceUpdatedAt: Math.floor(Date.now() / 1000) - 60, paused: false, rialtoLiquid: true }] }), feed: w.positions === null ? seedSources().feed : ok({ positions: w.positions ?? [held("PEPE", PEPE, 5.6)] }) };
  const shell = { account: account(w), autonomy: { simulated: w.simulated ?? false, rule: w.rule ?? null, state: "live" }, chat, clockShell: { refreshReads: (...keys: string[]) => { reads.push(...keys); } }, sources, mine: { mode: w.mode ?? "steady-basket" }, perTrade: w.perTrade === undefined ? 100 : w.perTrade, perDay: 500, recovery: w.recovery ?? null, resignHref: "/grant#resign" };
  return h(OwnerIs, { shell: shell as never, children: h(NowIs, { value: { s, feed: null, nowMs: Date.now(), checked: false, simulated: false, owner: OWNER } as never }, h(OrderCard, {}), h(OrderReceipt, {})) });
}
const page = (w: With = {}): ReactNode => h(Speak, { tongue: null, children: h(Framed, { solana: false, perps: false, children: h(Bench, { w }) }) });

beforeEach(() => {
  ui = testDom(); localStorage.clear(); sent = []; reads = [];
  Object.assign(ui.dom.window.Element.prototype, { scrollIntoView() {} });
  routes = {
    "GET /api/settings": () => json({ values: { slippageBps: 100, basketSymbols: ["NVDA"], customTokens: [{ symbol: "PEPE", address: PEPE }, { symbol: "FROG", address: FROG }] }, defaults: {} }),
    "GET /api/orders/ceiling": () => json({ ceilingUsdg: 25 }),
    "GET /api/eligible": (url) => json({ coins: { [new URL(url, "https://x.test").searchParams.get("addresses")!]: { can: "yes", say: "I can buy it.", fix: null } } }),
    "GET /api/orders": () => json({ id: ID, state: "queued" }),
    "POST /api/orders": () => json({ id: ID, state: "queued", expiresAt: Date.now() + 600_000, expiresInMs: 600_000 }),
  };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input), method = init?.method ?? "GET", body = typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : null; if (method !== "GET") sent.push({ method, url, body });
    const route = routes[`${method} ${url.split("?")[0]}`]; return route ? route(url, body) : json({ error: "nobody wrote this down" }, 404);
  }) as typeof fetch;
});
afterEach(async () => { await ui.close(); globalThis.fetch = originalFetch; Date.now = realNow; });

/** What can be read, without the line that is only said aloud. */
const text = () => { const all = ui.container.cloneNode(true) as HTMLElement; for (const el of all.querySelectorAll("p.mw-sr[role=status]")) el.remove(); return all.textContent!.replace(/\s+/g, " "); }, card = () => ui.container.querySelector(".t-card"), bow = () => ui.container.querySelector<HTMLButtonElement>(".t-card .mw-bow"), title = () => { const by = ui.container.querySelector(".t-card [aria-labelledby]")?.getAttribute("aria-labelledby"); return by ? ui.dom.window.document.getElementById(by)?.textContent ?? "" : ""; };
const words = (what: string): HTMLElement => { const all = [...ui.container.querySelectorAll<HTMLElement>("button, a")], el = all.find((b) => b.textContent!.trim() === what); assert.ok(el, `"${what}" is there; there are: ${all.map((b) => b.textContent!.trim()).join(" | ")}`); return el; };
const has = (what: string) => [...ui.container.querySelectorAll("button, a")].some((b) => b.textContent!.trim() === what);
/** Puts a question, as a page does it from a press. */
const ask = async (p: Proposal, w: With = {}, ms = 420) => { await ui.render(page(w)); await wait(20); await act(async () => { chat.setProposal(p); }); await wait(ms); };
const buy = (usdgAmount: number | null = 5, more = {}): Proposal => ({ id: "buy", args: { symbol: "PEPE", address: PEPE, name: "PEPE", ...(usdgAmount === null ? {} : { usdgAmount }), ...more } }), sell = (usdgAmount: number | null = null, more = {}): Proposal => ({ id: "sell", args: { symbol: "PEPE", address: PEPE, ...(usdgAmount === null ? {} : { usdgAmount }), ...more } });
const press = async (el: Element | null) => { assert.ok(el, "there is something to press"); await tap(ui.dom, el); await wait(170); };
const orders = () => sent.filter((s) => s.url === "/api/orders"), all = (): Sent[] => sent;

describe("a yes", () => {
  it("nothing is sent before it, and it sends exactly what stands on the card, once", async () => {
    await ask(buy()); assert.match(text(), /Spend \$5 buying PEPE\./); assert.match(text(), /0x12ab…ef00/); assert.match(text(), /\$0\.0000123, read 40s ago/); assert.match(text(), /pool \$84/); assert.match(text(), /may slip 1% at most/); assert.match(text(), /limits still decide/);
    assert.deepEqual(sent, [], "a question that is only read places nothing");
    await press(bow()); assert.deepEqual(orders(), [{ method: "POST", url: "/api/orders", body: { side: "buy", symbol: "PEPE", usdgAmount: 5, token: PEPE, owner: OWNER } }], "the coin that stands on the card, by its address, and nothing the server does not ask for");
    assert.equal(card(), null); assert.match(text(), /You asked me to buy \$5 of PEPE\./); assert.match(text(), /Placed, not bought\./); assert.doesNotMatch(text(), /Bought/);
  });
  it("two quick presses are one order", async () => {
    let let_go!: () => void; const slow = new Promise<void>((r) => { let_go = r; }); routes["POST /api/orders"] = async () => { await slow; return json({ id: ID, state: "queued", expiresInMs: 600_000 }); };
    await ask(buy()); const b = bow()!; await tap(ui.dom, b); await tap(ui.dom, b); await wait(200); assert.match(text(), /Doing it…/); await tap(ui.dom, bow()!); await wait(180); assert.equal(orders().length, 1); await act(async () => { let_go(); }); await wait(30); assert.equal(orders().length, 1);
  });
  it("a finger or a key that came down before it could be read says nothing", async () => {
    await ask(buy(), {}, 0); await tap(ui.dom, bow()!); await wait(60); await key(ui.dom, bow()!, "keydown", "Enter"); await wait(400); await key(ui.dom, bow()!, "keyup", "Enter"); await wait(60); assert.deepEqual(orders(), []); assert.ok(bow(), "and the question still stands");
    await key(ui.dom, bow()!, "keydown", "Enter", true); await key(ui.dom, bow()!, "keyup", "Enter"); await wait(60); assert.deepEqual(orders(), [], "nor does one that is only still held");
  });
  it("a finger that is down while the question becomes another one says yes to neither", async () => {
    await ask(buy()); await pointer(ui.dom, bow()!, "pointerdown"); await act(async () => { chat.setProposal(buy(20)); }); await pointer(ui.dom, bow()!, "pointerup"); await pointer(ui.dom, bow()!, "click"); await wait(200); assert.deepEqual(orders(), []); assert.match(text(), /Spend \$20 buying/);
  });
  it("Not now, and Escape, send nothing and put the question away", async () => {
    await ask(buy()); await press(words("Not now")); assert.equal(card(), null); await act(async () => { chat.setProposal(buy(6)); }); await wait(400); await key(ui.dom, bow()!, "keydown", "Escape"); await wait(20); assert.equal(card(), null); assert.deepEqual(sent, []);
  });
  it("what a mind wrote beside the question is not sent", async () => {
    await ask(buy(5, { side: "sell", purpose: "energy", to: OTHER, recipient: OTHER })); await press(bow()); assert.deepEqual(orders()[0]!.body, { side: "buy", symbol: "PEPE", usdgAmount: 5, token: PEPE, owner: OWNER });
  });
  it("a name that nobody could look up goes out as a name", async () => {
    await ask({ id: "buy", args: { symbol: "MOSS", usdgAmount: 5 } }); await press(bow()); assert.deepEqual(orders()[0]!.body, { side: "buy", symbol: "MOSS", usdgAmount: 5, owner: OWNER });
  });
  it("on the test network the order carries the name alone", async () => {
    await ask(buy(), { chainId: 46630 }); await press(bow()); assert.deepEqual(orders()[0]!.body, { side: "buy", symbol: "PEPE", usdgAmount: 5, owner: OWNER });
  });
  it("energy is asked for in the registry's own words, with its mark, and the dollars that stand there", async () => {
    await ask({ id: "get-energy", args: { usdgAmount: 3 } }); assert.match(title(), /Spend up to \$3 of/); await press(bow()); assert.deepEqual(orders()[0]!.body, { side: "buy", symbol: "MERRYMEN", usdgAmount: 3, purpose: "energy", owner: OWNER });
  });
});

describe("no yes is drawn", () => {
  const none = async (p: Proposal, w: With, says: RegExp) => { await ask(p, w); assert.ok(card(), "the question still says why"); assert.equal(bow(), null, `no bow: ${text()}`); assert.match(text(), says); assert.deepEqual(sent, []); };
  it("while the books are checked", () => none(buy(), { kind: "check" }, /paused while my books are checked/));
  it("while a money question is open", () => none(sell(), { recovery: { state: "paused" } }, /paused while my books are checked/));
  it("while the agent is stopped, or stopping", async () => { await none(buy(), { kind: "stopped" }, /I'm stopped/); await none(sell(), { kind: "stopping" }, /I'm stopped/); });
  it("when nobody is there to do it", () => none(buy(), { exists: false }, /nobody here to do it yet/));
  it("after the permission ended, and the way to sign again stands there", async () => { await none(buy(), { rule: "expired" }, /permission has ended/); assert.equal(words("Renew it").getAttribute("href"), "/grant#resign"); });
  it("to buy a name that another coin has, even with its address", async () => { await none(buy(), { rows: [coin(PEPE, "PEPE / WETH 1%"), coin(OTHER, "PEPE / WETH 1%")] }, /Another coin has this name\. I will not risk the wrong one\./); assert.equal(words("Market").getAttribute("href"), "/markets"); });
  it("to buy a coin that calls itself after a stock", () => none({ id: "buy", args: { symbol: "NVDA", usdgAmount: 5, address: OTHER, name: "NVDA" } }, { rows: [coin(OTHER, "NVDA / WETH 1%")] }, /Another coin has this name/));
  it("to sell a name that two of theirs have, and taking it out stands there", async () => { await none(sell(), { positions: [held("PEPE", PEPE, 5.6), held("PEPE", OTHER, 3)] }, /Another coin has this name/); assert.equal(words("Take money out").getAttribute("href"), "/withdraw"); assert.equal(has("Half"), false, "no amount would change that"); });
  it("to sell what the worker would not sell on a word", async () => { await none({ id: "sell", args: { symbol: "MOSS", address: OTHER, usdgAmount: 2 } }, { positions: [held("MOSS", OTHER, 4)] }, /isn't on my list of coins/); });
  it("for more than was signed for one trade, until it is less", async () => {
    await none(buy(20), { perTrade: 10 }, /over the \$10 you signed for one trade/); await press(words("Make it $10")); await wait(380); assert.match(text(), /Spend \$10 buying/); await press(bow()); assert.equal(orders()[0]!.body!.usdgAmount, 10);
  });
  it("for more than one order from here may be; that limit can be raised", async () => { await none(buy(40), {}, /over your limit of \$25 for an order from here/); assert.equal(words("Raise the limit").getAttribute("href"), "/settings#chatsize"); });
  it("of a halted stock, to buy it", () => none({ id: "buy", args: { symbol: "NVDA", usdgAmount: 5 } }, { tokens: [{ symbol: "NVDA", address: NVDA, priceUsd: 141, priceUpdatedAt: Math.floor(Date.now() / 1000), paused: true, rialtoLiquid: true }] }, /halted right now/));
  it("when the server says this one cannot be bought", async () => { routes["GET /api/eligible"] = () => json({ coins: { [FROG]: { can: "no", say: "It has no pool deep enough.", fix: "list" } } }); await none({ id: "buy", args: { symbol: "FROG", usdgAmount: 5, address: FROG } }, { rows: [coin(FROG, "FROG / WETH 1%")] }, /no pool deep enough/); });
  it("without an amount", async () => { await none(buy(null), {}, /How much PEPE shall I buy\?/); assert.ok(ui.container.querySelector(".t-another input, .t-another textarea"), "it can be written"); });
  it("after two minutes, and asked again it is a new question", async () => {
    await ask(buy()); assert.ok(bow()); Date.now = () => realNow() + OLD_AFTER_MS + 1000; await wait(1100); assert.equal(bow(), null); assert.match(text(), /This one is old\./); await press(words("Ask me again")); await wait(380); assert.ok(bow()); assert.ok(reads.includes("discoveries"), "the price is read again"); assert.deepEqual(sent, []);
  });
  it("while an order is under way: one at a time", async () => {
    await ask(buy()); await press(bow()); await act(async () => { chat.setProposal(buy(6)); }); await wait(400); assert.equal(bow(), null); assert.match(text(), /I take one at a time/); assert.equal(orders().length, 1);
    routes["GET /api/orders"] = () => json({ id: ID, state: "done", result: "✅ bought 4.98 USDG of PEPE. It is on your tape.", receipt: { status: "filled", side: "buy", symbol: "PEPE", token: PEPE, usdgActual: 4.98, txHash: HASH, rejectRule: null } }); await wait(400); assert.ok(bow(), "and when that one ended there is a yes again");
  });
});

describe("a sale", () => {
  it("begins with all of it, asks for a little more than it is worth, and says so", async () => {
    await ask(sell()); assert.match(title(), /^Sell all of PEPE, \$5\.60 now\./); assert.match(text(), /I ask for \$6\.16, more than it is worth now/); assert.equal(words("All").getAttribute("aria-current") !== null, true); await press(bow()); assert.deepEqual(orders()[0]!.body, { side: "sell", symbol: "PEPE", usdgAmount: 6.16, token: PEPE, owner: OWNER });
  });
  it("half is half", async () => { await ask(sell()); await press(words("Half")); await wait(380); assert.match(title(), /Sell \$2\.80 of PEPE/); await press(bow()); assert.equal(orders()[0]!.body!.usdgAmount, 2.8); });
  it("while another amount is written there is no yes, because it would be one to the old amount", async () => {
    await ask(sell()); await press(words("Another amount")); assert.equal(bow(), null); const field = ui.container.querySelector<HTMLTextAreaElement>(".t-another textarea, .t-another input")!; await typed(ui.dom, field, "1.50"); await wait(20); assert.equal(bow(), null);
    await key(ui.dom, field, "keydown", "Enter"); await wait(420); assert.match(title(), /Sell \$1\.50 of PEPE/); assert.deepEqual(sent, [], "writing an amount is no yes"); await press(bow()); assert.equal(orders()[0]!.body!.usdgAmount, 1.5);
  });
  it("a written amount is read with a comma or a point; what can't be read changes nothing, and a field that closes gives the caret back", async () => {
    const line = () => ui.container.querySelector<HTMLInputElement>(".t-another textarea, .t-another input")!; await ask(sell()); await press(words("Another amount")); assert.equal(ui.dom.window.document.activeElement, line(), "the caret is in it at once");
    for (const bad of ["0", "some", "1.2.3"]) { await typed(ui.dom, line(), bad); await wait(10); await key(ui.dom, line(), "keydown", "Enter"); await wait(20); assert.match(text(), /I can't read that as an amount\./, bad); assert.ok(line(), "the field stays"); }
    await typed(ui.dom, line(), "2,5"); await wait(10); await key(ui.dom, line(), "keydown", "Enter"); await wait(420); assert.match(title(), /Sell \$2\.50 of PEPE/); assert.equal(line(), null); assert.ok(!ui.dom.window.document.activeElement?.matches("input, textarea"), "nobody is writing any more: the caret went to the card"); assert.deepEqual(sent, []);
  });
  it("more than one order may be is said before the yes", async () => { await ask(sell(null, {}), { positions: [held("PEPE", PEPE, 60)] }); assert.match(text(), /Your chat limit is \$25, so this sells \$25 of \$60\./); await press(bow()); assert.equal(orders()[0]!.body!.usdgAmount, 25); });
  it("a coin on its launch curve goes whole, and nobody is offered half of it", async () => {
    const it = { positions: [held("FROG", FROG, 8, { price_source: "curve" })], rows: [] }; await ask({ id: "sell", args: { symbol: "FROG", address: FROG, usdgAmount: 2 } }, { ...it, curves: true }); assert.equal(has("Half"), false); assert.equal(has("Another amount"), false); assert.match(title(), /^Sell all of FROG, \$8 now\./); assert.match(text(), /can only be sold whole/); await press(bow()); assert.equal(orders()[0]!.body!.usdgAmount, 8.8, "all of it is asked for, whatever was said before");
  });
  it("a coin on its curve that the permission does not reach is not sold on a word, and the way to sign stands there", async () => { await ask({ id: "sell", args: { symbol: "FROG", address: FROG } }, { positions: [held("FROG", FROG, 8, { price_source: "curve" })], rows: [] }); assert.equal(bow(), null); assert.match(text(), /My permission doesn't cover it/); assert.equal(words("Sign a new permission").getAttribute("href"), "/grant#resign"); });
  it("a price that nobody could read stops no sale: what cannot be priced may still be sold", async () => {
    await ask(sell(3), { positions: [held("PEPE", PEPE, null, { price_usd: null, price_source: null })], rows: [] }); assert.ok(bow(), text()); assert.match(text(), /haven't read its price|haven't read how much/); await press(bow()); assert.equal(orders().length, 1);
  });
  it("what only concerns buying does not hold a sale back", async () => { routes["GET /api/eligible"] = () => json({ coins: { [PEPE]: { can: "no", say: "No.", fix: null } } }); await ask(sell(), { perTrade: 2 }); assert.ok(bow(), text()); });
});

describe("what became of it", () => {
  const ended = async (answer: Record<string, unknown>, p = buy()) => { routes["GET /api/orders"] = () => json({ id: ID, ...answer }); await ask(p); await press(bow()); await wait(120); };
  const receipt = (status: string, more = {}) => ({ status, side: "buy", symbol: "PEPE", token: PEPE, usdgActual: null, txHash: null, rejectRule: null, ...more });
  it("bought is said with what the chain has, and its proof", async () => { await ended({ state: "done", result: "✅ bought 4.98 USDG of PEPE. It is on your tape.", receipt: receipt("filled", { usdgActual: 4.98, txHash: HASH }) }); assert.match(text(), /Bought \$4\.98 of PEPE\./); const proof = [...ui.container.querySelectorAll("a")].find((a) => a.href.includes(HASH)); assert.ok(proof, "the proof can be opened"); });
  it("turned back is not broken, with its reason and what helps", async () => { await ended({ state: "done", result: "🧱 refused. Nothing was sent and nothing was spent. (daily-cap)", receipt: receipt("refused", { rejectRule: "daily-cap" }) }); assert.match(text(), /Turned back\./); assert.match(text(), /Nothing was bought\./); assert.doesNotMatch(text(), /fail|daily-cap/i); });
  it("one that ran out of time sent nothing", async () => { await ended({ state: "expired", result: null }); assert.match(text(), /Nothing was sent\./); assert.match(text(), /ran out/); });
  it("practice is never drawn as done", async () => { await ended({ state: "done", result: "📝 simulated buy 5.00 USDG of PEPE instead of trading for real (live-not-enabled). Your money did not move." }); assert.match(text(), /That was practice\./); assert.match(text(), /only pretended to buy \$5 of PEPE/); assert.doesNotMatch(text(), /Bought/); });
  it("when the placing got no answer, nobody says that it failed, nothing is sent again, and it says where to look", async () => {
    routes["POST /api/orders"] = () => { throw new TypeError("connection lost"); }; routes["GET /api/orders"] = () => json({ id: null, state: null }); await ask(buy()); await press(bow()); await wait(120);
    assert.equal(orders().length, 1); assert.equal(card(), null, "the card is gone: another press could be a second order"); assert.match(text(), /You asked me to buy \$5 of PEPE\./); assert.match(text(), /I don't know if it was placed\./); assert.match(text(), /Look at your trades before you ask again\./); assert.doesNotMatch(text(), /fail|didn't go through/i); assert.equal(words("Your trades").getAttribute("href"), "/home#trades");
  });
  it("inside our phone app a no is felt in the hand once, wherever it was said, and nothing else about an order is", async () => {
    const felt: string[] = [], put = () => { Object.defineProperty(navigator, "userAgent", { configurable: true, value: "x MerrymenShell/1 (ios; 1.0.0)" }); (window as unknown as Record<string, unknown>).webkit = { messageHandlers: { merrymenShell: { postMessage: async (t: string) => { const q = JSON.parse(t) as { id: number; ask: string; kind?: string }; if (q.ask === "buzz") felt.push(q.kind!); return JSON.stringify({ id: q.id, ok: true }); } } } }; };
    // An order of its own: what was felt once is not felt again, and the others here have the same number.
    const id = ID.replace("0", "f"); routes["POST /api/orders"] = () => json({ id, state: "queued", expiresAt: Date.now() + 600_000, expiresInMs: 600_000 }); routes["GET /api/orders"] = () => json({ id, state: "done", result: "🧱 refused. Nothing was sent and nothing was spent. (daily-cap)", receipt: receipt("refused", { rejectRule: "daily-cap" }) });
    put(); await ask(buy()); await press(bow()); await wait(160); assert.match(text(), /Turned back\./); assert.deepEqual(felt, ["bad"]);
    felt.length = 0; routes["GET /api/orders"] = () => json({ id: ID, state: "queued" }); routes["POST /api/orders"] = () => json({ error: "another order is still open" }, 409); await ask(buy()); await press(bow()); await wait(60); assert.deepEqual(felt, ["bad"]);
    // Our own outage is no refusal.
    routes["POST /api/orders"] = () => json({ error: "down" }, 503); await press(bow()); await wait(60); assert.deepEqual(felt, ["bad"]);
  });
  it("refused at the door: the reason stands on the card, and the question stays", async () => { routes["POST /api/orders"] = () => json({ error: "another order is still open" }, 409); await ask(buy()); await press(bow()); await wait(60); assert.match(text(), /That didn't go through: another order is still open/); assert.ok(card()); assert.equal(orders().length, 1); });
  it("it stands there again after the page was closed, and can be put away", async () => {
    await ask(buy()); await press(bow()); assert.match(text(), /Placed, not bought\./); await ui.remount(page()); await wait(60); assert.match(text(), /Placed, not bought\./); assert.equal(orders().length, 1);
    routes["GET /api/orders"] = () => json({ id: ID, state: "done", result: "✅ bought 4.98 USDG of PEPE. It is on your tape.", receipt: receipt("filled", { usdgActual: 4.98, txHash: HASH }) }); await wait(120); assert.match(text(), /Bought \$4\.98 of PEPE\./); await press(words("Put it away")); assert.doesNotMatch(text(), /Bought/);
  });
});

describe("a setting, a place, a name nobody looked up", () => {
  it("a change shows was and will be, and one yes writes that and nothing else", async () => {
    routes["PUT /api/settings"] = () => json({ ok: true }); await ask({ id: "set-slippage", args: { slippageBps: 50, maxImpactBps: 9999 } }); assert.match(text(), /1%.*→.*0\.5%/); assert.deepEqual(sent, []); await press(bow()); assert.deepEqual(all(), [{ method: "PUT", url: "/api/settings", body: { slippageBps: 50, owner: OWNER } }]);
  });
  it("a place is only gone to", async () => { await ask({ id: "open-deposit", args: {} }); assert.equal(bow(), null); await press(words("Take me there")); assert.deepEqual(sent, []); assert.equal(chat.proposal, null); });
  it("a name is looked up first, places nothing, and becomes a question about one coin", async () => {
    routes["POST /api/snipe"] = () => json({ outcome: "resolved", target: { symbol: "PEPE", address: PEPE }, usdgAmount: 5, say: "Found it." }); await ask({ id: "snipe", args: { query: "pepe", usdgAmount: 5 } }); assert.deepEqual(orders(), []); assert.equal(sent.length, 1); assert.deepEqual(sent[0]!.body, { query: "pepe", usdgAmount: 5, owner: OWNER });
    assert.match(text(), /Spend \$5 buying PEPE\./); assert.match(text(), /0x12ab…ef00/); await press(bow()); assert.deepEqual(orders()[0]!.body, { side: "buy", symbol: "PEPE", usdgAmount: 5, token: PEPE, owner: OWNER });
  });
  it("a name that means more than one coin, or none, never gets a yes", async () => {
    for (const outcome of ["ambiguous", "not-found", "needs-signature"]) { routes["POST /api/snipe"] = () => json({ outcome, say: "Hm.", target: { symbol: "PEPE", address: PEPE } }); await ask({ id: "snipe", args: { query: "pepe", usdgAmount: 5 } }); assert.equal(bow(), null, outcome); await act(async () => { chat.setProposal(null); }); }
    assert.deepEqual(orders(), []);
  });
  it("too many looked up in a minute: the card says that nothing was ordered and when to ask again, and asks again on a touch", async () => {
    routes["POST /api/snipe"] = () => json({ error: SLOW_ORDER, code: SLOW_DOWN }, 429); await ask({ id: "snipe", args: { query: "pepe", usdgAmount: 5 } }); assert.equal(bow(), null); assert.match(text(), /That was a lot at once\. Nothing was ordered\. Ask me again in a minute\./); assert.doesNotMatch(text(), /429|slow-down/);
    routes["POST /api/snipe"] = () => json({ outcome: "resolved", target: { symbol: "PEPE", address: PEPE }, usdgAmount: 5, say: "Found it." }); await press(words("Ask me again")); assert.match(text(), /Spend \$5 buying PEPE\./); assert.deepEqual(orders(), []);
  });
});

it("another login in this browser: what the first one said yes to is not said or followed in the other's conversation", async () => {
  let let_go!: () => void; const slow = new Promise<void>((r) => { let_go = r; }); routes["POST /api/orders"] = async () => { await slow; return json({ id: ID, state: "queued", expiresInMs: 600_000 }); };
  await ask(buy()); await tap(ui.dom, bow()!); await wait(170); await ui.render(page({ chatKey: `merrymen.chat.0x${"b2".repeat(20)}` })); await wait(20); await act(async () => { let_go(); }); await wait(60);
  assert.equal(card(), null); assert.doesNotMatch(text(), /Placed|PEPE/); assert.equal(orders()[0]!.body!.owner, OWNER, "it names whose order it is, so that the server can refuse it");
});
