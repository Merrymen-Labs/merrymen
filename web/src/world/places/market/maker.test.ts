/**
 * WHAT A MAKER WROTE, AND WHAT A STOCK'S TOKEN STANDS FOR, read off the whole app.
 *
 * Whoever launches a coin writes what they like into it, so it is folded away, in quotes, and every link is written out
 * as the place it leads to. A coin that wrote nothing and one that could not be read are two answers: saying the first
 * for the second once accused coins that had published plenty.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STOCK_TOKENS } from "@merrymen/core";
import { GRANT, json, NOW, open, PEPE, sec, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { COIN } from "./words-coin";

const say = sayOf(COIN), AT = sec(NOW) - 60, WISP = "0x00000000000000000000000000000000000000d4", STOCK = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!;
type Page = Awaited<ReturnType<typeof open>>; type Bag = Record<string, unknown>;
const launch = (o: Bag = {}) => ({ token: WISP, curve: PEPE, trades: 41, traders: 9, description: "", twitter: "", telegram: "", website: "", bare: false, symbol: "WISP", name: "Will o the Wisp", logo: "", ageSec: 120, progressBps: 6_499, ...o });
const stock = (o: Bag = {}) => ({ symbol: "NVDA", name: STOCK.name, kind: "stock", address: STOCK.address, logo: "", priceUsd: 200, priceUpdatedAt: AT, paused: false, uiMultiplier: 1, rialtoLiquid: true, volume24hUsd: null, holders: null, ...o });
const server = (fresh: unknown[], tokens: unknown[] = [], can: Bag | null = null, status?: Bag): Server => ({ status, answer: (url) => {
  const path = url.replace(/^https:\/\/app\.example\.test/, "");
  if (path.startsWith("/api/eligible")) return can ? json({ asOf: AT, coins: can }) : json({ error: "down" }, 503);
  if (path === "/api/discoveries") return json({ fetchedAt: AT, scanned: 212, indexUnreachable: false, rows: [], graduated: 0, fresh, chain: { launchpad: true, meta: true, facts: true, clock: true }, verdictsWhy: null, truncated: false, degraded: false });
  if (path === "/api/market") return json({ source: "db", tokens });
  if (path.startsWith("/api/tokens/")) return json({ ledger: { symbol: "WISP", holders: [], privateHolders: 0, fillsRead: true }, market: { symbolClash: false, coin: null }, evidence: null, candles: null });
  return null;
} });
const at = async (o: Bag, look: (p: Page) => void | Promise<void>) => { const p = await open(`/t/${WISP}`, server([launch(o)])); try { await look(p); } finally { await p.done(); } };
const token = async (o: Bag, look: (p: Page) => void | Promise<void>) => { const p = await open(`/t/${STOCK.address}`, server([], [stock(o)])); try { await look(p); } finally { await p.done(); } };
const has = (p: Page, words: string) => assert.ok(p.text().includes(words), `“${words}” is missing in: ${p.text()}`), not = (p: Page, words: string | RegExp) => assert.ok(typeof words === "string" ? !p.text().includes(words) : !words.test(p.text()), `${words} stands in: ${p.text()}`);

describe("what its maker wrote", () => {
  it("is folded away, is said to be theirs, and each link names its place and opens outside", () => at({ description: "Follow the light.", twitter: "https://x.com/wisp", website: "https://claim.example.com/x.com/wisp", telegram: "http://t.me/wisp" }, async (p) => {
    not(p, "Follow the light."); assert.equal(p.container.querySelector(".mk-lead"), null, "nothing leads out of here unasked");
    await p.tap(say("makerSays")); assert.equal(p.text(".mk-said"), "Follow the light."); has(p, say("makerNote")); has(p, say("makerOut"));
    const links = [...p.container.querySelectorAll<HTMLAnchorElement>(".mk-lead")]; assert.deepEqual(links.map((a) => a.textContent), ["claim.example.com", "x.com/wisp"], "and what is not https is no link");
    for (const a of links) { assert.equal(a.target, "_blank"); assert.match(a.rel, /noreferrer/); }
  }));
  it("nothing, and not read: two sentences", async () => {
    await at({ bare: true }, (p) => { has(p, say("makerSilent")); not(p, say("makerUnread")); });
    await at({}, (p) => { has(p, say("makerUnread")); not(p, say("makerSilent")); });
  });
  it("a coin that has no pool yet has no prices, and that is no trouble of ours", () => at({}, (p) => { has(p, say("landNoPool")); not(p, say("landUnreached")); }));
  it("a name that we do not know is not a coin without one", () => at({ symbol: "", name: "" }, (p) => { has(p, say("noName")); assert.ok(p.container.querySelector(`[aria-label="${say("star", { coin: say("thisCoin") })}"]`)); not(p, /no name/i); }));
});

describe("a coin that is still on its launch curve", () => {
  const no = { can: "no", code: "not-allowed", whose: "owner", fix: "list-and-sign", say: "You haven't allowed me to touch this one.", token: { symbol: "WISP", decimals: 18 } }, plate = say("allow");
  // An answer is kept for a minute, so each case is about a coin of its own.
  let n = 0; const asks = async (o: Bag, can: unknown, status: Bag | undefined, look: (p: Page) => void) => { const token = `0x${"0".repeat(36)}e0${String(++n).padStart(2, "0")}`, p = await open(`/t/${token}`, server([launch({ ...o, token })], [], { [token]: can }, status)); try { look(p); } finally { await p.done(); } };
  it("a permission that reaches no curve could not buy it, so nobody is sent to pay for a new one", () => asks({}, no, undefined, (p) => { has(p, say("whyCurve")); not(p, plate); not(p, no.say); }));
  it("in practice it cannot be bought with any permission, so none is offered there either", () => asks({}, no, { mode: "paper", grant: { ...GRANT, grantFeatures: ["pons-adapter"], ponsAdapterAddress: `0x${"5".repeat(40)}` } }, (p) => { has(p, say("whyCurveP")); not(p, plate); not(p, no.say); }));
  it("one that reaches curves gets the server's own answer and its remedy", () => asks({}, no, { grant: { ...GRANT, grantFeatures: ["pons-adapter"], ponsAdapterAddress: `0x${"5".repeat(40)}` } }, (p) => { has(p, no.say); has(p, plate); not(p, say("whyCurve")); }));
  it("and so does a coin that has its pool, an agent that is stopped, and one that finds such coins by itself", async () => {
    await asks({ progressBps: 10_000 }, no, undefined, (p) => { has(p, no.say); has(p, plate); });
    await asks({}, { can: "no", code: "paused", whose: "owner", fix: "telegram", say: "You paused me on Telegram.", token: undefined }, undefined, (p) => { has(p, "You paused me on Telegram."); not(p, say("whyCurve")); });
    await asks({}, { ...no, code: "only-by-myself", say: "I may buy it if I find it myself." }, undefined, (p) => has(p, "I may buy it if I find it myself."));
  });
});

describe("what a stock's token stands for", () => {
  it("a split is said, because it is why a price jumped; dividends are told apart from it", async () => {
    await token({ uiMultiplier: 8 }, (p) => has(p, say("split", { n: "8" })));
    await token({ uiMultiplier: 1.0019043440088464 }, (p) => { has(p, say("dividends", { n: "1.0019" })); not(p, /a split/); });
  });
  it("one for one is not worth a word, and neither is what was not read", async () => { for (const uiMultiplier of [1, 1.00001, null, 0]) await token({ uiMultiplier }, (p) => not(p, /One token stands|one token stands/)); });
  it("who holds it on the chain is said where it was counted, and few of them are a warning", async () => {
    await token({ holders: 8214, volume24hUsd: 1_240_000 }, (p) => { has(p, say("onChain", { n: "8,214" })); has(p, say("tradedDay", { usd: "$1.2M" })); });
    await token({ holders: 23 }, (p) => has(p, say("thin", { n: "23" })));
    // Not counted is not few.
    await token({ holders: null }, (p) => not(p, /on the chain/));
  });
});
