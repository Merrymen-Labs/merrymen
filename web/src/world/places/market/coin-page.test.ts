/**
 * WHAT A COIN'S PAGE MAY SAY, READ OFF THE WHOLE APP.
 *
 * The page of a coin is where a number most easily becomes a claim: a value nobody can cash, a reserve that is not
 * there, a halt nobody confirmed, a trade that was only practice, words an agent wrote about another coin of the same
 * name. Each of these was once on a page of ours, most of them as a one-line convenience that looked like a choice of
 * format. Here the server is put together by hand and the page an owner reads is read (stand-in.ts), so a rule that is
 * kept in some file and not drawn does not count as kept.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act } from "react";
import { STOCK_TOKENS } from "@merrymen/core";
import { json, NOW, open, PEPE, sec, type Server } from "../../stand-in";
import { wait } from "../../kit/test-hand";
import { sayOf } from "../../words";
import { DASH } from "./figures";
import { COIN } from "./words-coin";

const say = sayOf(COIN), AT = sec(NOW) - 60, HOUR = 3_600, STRANGER = "0x00000000000000000000000000000000000000c3";
type Page = Awaited<ReturnType<typeof open>>;
type Bag = Record<string, unknown>;

const span = (changePct: number | null, volumeUsd: number | null, buyers: number | null, sellers: number | null) => ({ changePct, volumeUsd, buys: 50, sells: 20, buyers, sellers });
const coin = (o: Bag = {}) => ({
  token: PEPE, name: "FROG / WETH 1%", venue: "uniswap-v3-robinhood", priceUsd: 0.0000123, reserveUsd: 84_000, fdvUsd: 1_200_000, volume24hUsd: 310_000, change24hPct: 42, buyers24h: 2_100, ageDays: 0.125, graduated: false,
  onCurve: false, verdict: null, buckets: { m5: span(-1.5, 900, 7, 3), h1: span(6, 21_000, 312, 200), h6: span(18, 90_000, 900, 700), h24: span(42, 310_000, 2_100, 1_700) }, poolId: `0x${"9".repeat(64)}`, dex: "uniswap-v3-robinhood", ...o,
});
const lists = (o: Bag = {}) => ({ fetchedAt: AT, scanned: 212, indexUnreachable: false, rows: [coin()], graduated: 0, fresh: [], chain: { launchpad: true, meta: true, facts: true, clock: true }, verdictsWhy: null, truncated: false, degraded: false, ...o });
/** What the index's refusal looks like from here. */
const REFUSED = lists({ rows: [], scanned: 0, indexUnreachable: true, chain: { launchpad: false, meta: false, facts: false, clock: false }, degraded: true });
const holder = (name: string, o: Bag = {}) => ({ slug: name.toLowerCase(), name, handle: null, paper: false, valueUsdg: 10, costUsdg: 9, pnlBps: 1_100, enteredAt: AT - 25 * HOUR, entryPriceUsd: 0.00001, basisSource: "receipt", ...o });
const ledger = (holders: unknown[] = [], o: Bag = {}) => ({ symbol: "FROG", holders, privateHolders: 0, fillsRead: true, ...o });
const candles = (o: Bag = {}) => ({ state: "ok", reason: null, stale: false, candles: [1, 2, 3].map((n) => ({ t: AT - (4 - n) * HOUR, o: 0.00001, h: 0.000013, l: 0.000009, c: 0.000012 })), ...o });
const STOCK = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!;
const stock = (o: Bag = {}) => ({ symbol: "NVDA", name: STOCK.name, kind: "stock", address: STOCK.address, logo: "", priceUsd: 200, priceUpdatedAt: AT - 5 * 60, paused: false, uiMultiplier: 1, rialtoLiquid: true, volume24hUsd: null, holders: null, ...o });

type Told = { lists?: unknown; ledger?: Bag; clash?: boolean; coin?: unknown; evidence?: unknown; candles?: unknown; market?: unknown[]; theses?: unknown[]; /** The coin's own read, or the exchange's, does not answer. */ pageDown?: boolean; venue?: Response | (() => Response) };
const server = (t: Told = {}): Server => ({
  answer: (url) => {
    const path = url.replace(/^https:\/\/app\.example\.test/, "");
    if (path === "/api/discoveries") return json(t.lists ?? lists());
    if (path === "/api/market") return json({ source: "db", tokens: t.market ?? [] });
    if (path === "/api/theses") return json({ source: "db", theses: t.theses ?? [], tradesComplete: true });
    if (path.startsWith("/api/tokens/") && path.includes("activity=1")) return t.pageDown ? json({ error: "down" }, 503) : json({ ledger: t.ledger ?? ledger(), market: { symbolClash: t.clash ?? false, coin: t.coin === undefined ? coin() : t.coin }, evidence: t.evidence ?? null });
    if (path.startsWith("/api/tokens/")) return json({ candles: t.candles === undefined ? candles() : t.candles });
    if (path.startsWith("/api/venue?desk=chart")) return typeof t.venue === "function" ? t.venue() : json({ error: "venue unavailable", status: 503 }, 502);
    return null;
  },
});
const at = async (told: Told, look: (p: Page) => void | Promise<void>, where = `/t/${PEPE}`, before?: (w: Window) => void) => { const p = await open(where, server(told), { before }); try { await look(p); } finally { await p.done(); } };
/** On the whole page: what hangs in the sky and what stands on the hill. */
const has = (p: Page, words: string) => assert.ok(p.text().includes(words), `“${words}” is missing in: ${p.text()}`), not = (p: Page, words: string | RegExp) => assert.ok(typeof words === "string" ? !p.text().includes(words) : !words.test(p.text()), `${words} stands in: ${p.text()}`);

describe("the price itself", () => {
  it("a new reading that moved it turns over the digits that changed, and only those; the first one and one that moved nothing turn nothing", async () => {
    // Every half minute digits changed in place, and nothing said that they had moved. The window of these tests asks for less motion, so nothing turns in it until it stops asking.
    let less = true;
    await at({}, async (p) => {
      const digits = () => p.container.querySelector(".mk-price [aria-hidden]")!.textContent, turning = () => [...p.container.querySelectorAll(".mk-price [data-was]")].map((e) => `${e.getAttribute("data-was")}>${e.textContent}`);
      const again = async (priceUsd: number, minutes: number) => { p.now(server({ lists: lists({ fetchedAt: AT + minutes * 60, rows: [coin({ priceUsd })] }), coin: coin({ priceUsd }) })); p.later(minutes * 60_000); const asked = p.sent.length; less = false; await act(async () => { document.dispatchEvent(new p.dom.window.Event("visibilitychange")); }); for (let i = 0; i < 60 && !turning().length; i++) await wait(5); less = true; assert.ok(p.sent.length > asked, "it was read again"); };
      const first = digits(); assert.deepEqual(turning(), []); await again(0.0000123, 5); assert.deepEqual([digits(), turning()], [first, []]);
      await again(0.0000129, 10); assert.notEqual(digits(), first); assert.deepEqual(turning(), ["3>9"]);
    }, undefined, (w) => { const was = w.matchMedia.bind(w); w.matchMedia = (q) => (/reduce/.test(q) ? { ...was(q), matches: less } : was(q)); });
  });
});

describe("the figures under the price", () => {
  it("what all of it is worth is called fully diluted, never the market cap; nothing here says four hours; buyers and sellers are people and not dollars", () => at({}, (p) => {
    // The index hands out the fully diluted figure wherever it lacks a circulating supply. The word is all that tells the two apart.
    assert.match(p.text(".mk-facts"), /fully diluted value\s?\$1\.2M/); not(p, /market ?cap/i);
    // A product we were measured against has 5M, 1H, 4H and 1D. This index has no four hours, and calling its six "4H" would be made up where nobody could notice.
    assert.doesNotMatch(`${p.text(".mk-facts")} ${p.text(".mk-tug")}`, /\b4 ?h/i); assert.match(p.text(".mk-facts"), /traded in 24 hours/);
    // What was traded comes as one number for each time, with no side to it. So there is no dollar split between buying and selling, and nobody has to look for one again.
    const rope = p.container.querySelector(".mk-tug")!; assert.equal(rope.getAttribute("aria-label"), "In 24 hours: 2,100 buyers and 1,700 sellers."); assert.doesNotMatch(rope.textContent!, /\$/);
  }));

  it("the four times the index has stand beside each other for whoever asks, with where it is traded; a time that was not read is a dash and never a nought", async () => {
    const table = (p: Page) => [...p.container.querySelectorAll(".mk-spans tbody tr")].map((r) => [...r.children].map((c) => c.textContent).join(" | "));
    await at({}, async (p) => {
      assert.equal(p.container.querySelector(".mk-spans"), null, "it is folded away until somebody asks"); await p.tap(say("spans"));
      assert.deepEqual(table(p), ["5 minutes | −1.5% | $900 | 7 | 3", "1 hour | +6% | $21K | 312 | 200", "6 hours | +18% | $90K | 900 | 700", "24 hours | +42% | $310K | 2,100 | 1,700"]); has(p, "Its pool is on Uniswap v3."); has(p, "One person can have many.");
    });
    const half = coin({ buckets: { m5: span(null, null, null, null), h1: span(6, 21_000, 312, null), h6: span(null, null, null, null), h24: span(null, null, null, null) }, venue: "" });
    await at({ lists: lists({ rows: [half] }), coin: half }, async (p) => { await p.tap(say("spans")); assert.deepEqual(table(p).slice(0, 2), [`5 minutes | ${DASH} | ${DASH} | ${DASH} | ${DASH}`, `1 hour | +6% | $21K | 312 | ${DASH}`]); not(p, "Its pool is on"); });
    const none = coin({ buckets: { m5: span(null, null, null, null), h1: span(null, null, null, null), h6: span(null, null, null, null), h24: span(null, null, null, null) } });
    await at({ lists: lists({ rows: [none] }), coin: none }, (p) => assert.equal(p.find(say("spans")), null, "nothing was read, so there is nothing to open"));
  });

  it("on a launch curve the reserve is never shown as money in a pool", () => at({ lists: lists({ rows: [coin({ onCurve: true, reserveUsd: 4_100 })] }), coin: coin({ onCurve: true, reserveUsd: 4_100 }), evidence: { trades: { data: [], failed: false, observedAt: NOW } } }, (p) => {
    // A curve that has just begun reports about $4,100 and holds none of it.
    has(p, say("curveLabel")); has(p, say("curveNote")); not(p, /\$4\.1K|\$4,1/);
  }));

  it("the rope needs both of its ends, and where nobody traded it hangs in the middle with both noughts beside it", async () => {
    const one = coin({ buckets: { m5: span(0, 0, 1, null), h1: span(0, 0, 4, null), h6: span(0, 0, 9, null), h24: span(0, 0, 9, null) } });
    await at({ lists: lists({ rows: [one] }), coin: one }, (p) => assert.equal(p.container.querySelector(".mk-tug"), null, "half of a comparison is none"));
    const none = coin({ buckets: { m5: span(0, 0, 0, 0), h1: span(0, 0, 0, 0), h6: span(0, 0, 0, 0), h24: span(0, 0, 0, 0) } });
    await at({ lists: lists({ rows: [none] }), coin: none }, (p) => {
      const rope = p.container.querySelector(".mk-tug")!; assert.equal(rope.getAttribute("aria-label"), "In 24 hours: 0 buyers and 0 sellers."); assert.equal(rope.querySelector<HTMLElement>(".mk-ribbon")!.style.left, "50%"); not(p, /NaN|Infinity/);
    });
  });
});

describe("what we could not read is said about us, and before anything is said about the coin", () => {
  it("our lists refused, or answered and it is in none of them", async () => {
    // The other way round, a refusal of ours read as "the index has nothing", which is a claim about the market made out of our own outage.
    await at({ lists: REFUSED, coin: null }, (p) => { has(p, say("listsUnread")); not(p, say("unlisted")); }, `/t/${STRANGER}`);
    // They are three lists of an index and not all that anybody knows of.
    await at({ coin: null }, (p) => { has(p, say("unlisted")); not(p, say("listsUnread")); not(p, /not indexed|does not exist|unknown to/i); }, `/t/${STRANGER}`);
  });

  it("each reason why there is no land has its own sentence, and only one of them is about the coin", async () => {
    // All of them once arrived at the page as "This pool has no trades yet", said on a pool whose index had just asked us to wait.
    for (const [candle, sentence] of [
      [{ state: "refused", reason: "rate-limited", candles: [] }, "landLimited"], [{ state: "refused", reason: "unreadable", candles: [] }, "landUnreadable"], [{ state: "refused", reason: "unreachable", candles: [] }, "landUnreached"],
      [null, "landUnreached"], [{ state: "none", reason: null, stale: false, candles: [] }, "landNone"],
    ] as const) await at({ candles: candle }, (p) => { has(p, say(sentence)); if (sentence !== "landNone") { not(p, say("landNone")); assert.ok(p.find(say("again")), "and it can be asked for again"); } });
  });

  it("hours in which nobody traded are a hole in the land, and whoever cannot see it is told", async () => {
    // A line drawn straight across them would be prices that nobody paid.
    const bars = (...ago: number[]) => ({ candles: candles({ candles: ago.map((h) => ({ t: AT - h * HOUR, o: 0.00001, h: 0.000013, l: 0.000009, c: 0.000012 })) }) });
    await at(bars(9, 8, 7, 4, 3, 2), (p) => has(p, say("gap"))); await at(bars(9, 8, 7, 4, 3, 1), (p) => has(p, say("gaps", { n: 2 }))); await at(bars(5, 4, 3, 2), (p) => not(p, /nobody traded/i));
  });

  it("a land from an earlier reading is called that", () => at({ candles: candles({ state: "refused", reason: "rate-limited", stale: true }) }, (p) => has(p, say("staleChart"))));

  it("a stock whose prices we could not reach is not called one that nobody trades", () => at({ market: [stock()] }, async (p) => {
    has(p, say("landUnreached")); await p.tap("1 h"); has(p, say("landUnreached")); not(p, say("landQuiet"));
  }, `/t/${STOCK.address}`));
});

describe("whoever reads here is known to nobody else", () => {
  // Every chart once went through a path of our own to Yahoo, and with it went the session of whoever looked (lib/venue.test.ts).
  it("the page of a coin and the page of a stock ask our own server and no other", async () => {
    const ours = (p: Page) => { const all = p.sent.map((s) => s.url); assert.deepEqual(all.filter((u) => !/^(https:\/\/app\.example\.test)?\/api\//.test(u)), []); return all; };
    await at({}, (p) => { assert.ok(ours(p).some((u) => u.includes(`/api/tokens/${PEPE}`)), "its own figures were asked for"); });
    await at({ market: [stock()] }, (p) => { assert.ok(ours(p).some((u) => u.includes("/api/venue?desk=chart")), "and a stock's prices come through our own route"); }, `/t/${STOCK.address}`);
  });
});

describe("a stock without a price", () => {
  const none = STOCK_TOKENS.find((t) => t.chainlinkFeed === null)!, unread = { priceUsd: null, priceUpdatedAt: null };
  it("that nobody publishes one for is told apart from one whose price we could not read", async () => {
    // The first stays so, the second is our trouble and passes. Said alike, somebody waits for a price that never comes.
    await at({ market: [stock({ symbol: none.symbol, name: none.name, address: none.address, ...unread })] }, (p) => { assert.equal(p.container.querySelector(".mk-price")!.textContent, say("priceNone")); not(p, say("priceNotRead")); }, `/t/${none.address}`);
    await at({ market: [stock(unread)] }, (p) => { assert.equal(p.container.querySelector(".mk-price")!.textContent, say("priceNotRead")); not(p, say("priceNone")); }, `/t/${STOCK.address}`);
  });
});

describe("a halt is said when it is true, and never guessed at", () => {
  // Null is what the chain's refusal looks like: nobody knows. It is neither trading as usual nor a halt.
  for (const [paused, halted] of [[true, true], [false, false], [null, false]] as const) it(`${paused}`, () => at({ market: [stock({ paused })] }, (p) => (halted ? has : not)(p, say("halted")), `/t/${STOCK.address}`));
});

describe("who holds it", () => {
  it("says of how many it speaks", () => at({ ledger: ledger([holder("Wren"), holder("Tuck")], { privateHolders: 3 }) }, (p) => has(p, "2 of 5 agents publish their positions.")));
  it("counts those too who publish nothing, also when nobody does", () => at({ ledger: ledger([], { privateHolders: 3 }) }, (p) => { has(p, "None of the 3 agents that hold it publish their positions."); not(p, say("whoNone")); }));

  it("a read that failed is not an empty list", async () => {
    // The books of an older ledger throw on this question. What stood there instead was a claim about how long the ledger keeps a trade.
    for (const told of [{ pageDown: true }, { ledger: ledger([], { fillsRead: false }) }] satisfies Told[]) await at(told, (p) => { has(p, say("whoFailed")); not(p, say("whoNone")); });
    await at({}, (p) => { has(p, say("whoNone")); not(p, say("whoFailed")); });
  });

  it("an entry price is worth what stands behind it: practice, an estimate, or a settled trade and then not a word", () => at({ ledger: ledger([holder("Real"), holder("Play", { paper: true, basisSource: "paper" }), holder("Guess", { basisSource: "quote" }), holder("Nobody", { basisSource: null }), holder("Unpriced", { basisSource: null, entryPriceUsd: null, enteredAt: null })]) }, (p) => {
    // A pretend fill must not look like a real one, and the price alone cannot say which it is.
    const row = (slug: string) => p.container.querySelector(`a[href="/a/${slug}"]`)!.getAttribute("aria-label")!;
    assert.doesNotMatch(row("real"), /practice|estimate/); assert.match(row("play"), /practice/); assert.match(row("guess"), /an estimate/);
    assert.match(row("nobody"), /an estimate/, "nobody wrote down where this price came from: that is not a settled trade"); assert.match(row("unpriced"), /nobody knows when it got in/);
  }));

  it("what an agent wrote about a coin never stands on another coin of the same name", async () => {
    // Both names are the choice of a stranger: the index has the pool's label, the ledger the contract's own. Joined by name alone,
    // an agent's real reasoning about a listed coin stood on an impostor's page, under a holder of the impostor.
    const theses = [{ name: "Wren", slug: "wren", handle: null, action: "buy", symbol: "FROG", token: PEPE, displayName: null, sizeUsdg: 5, reason: "cheap into the weekend", paper: false, head: "buy FROG", outcome: "landed", outcomeText: "landed", shadow: false, said: 1, at: AT - 600, postId: "p1" }];
    await at({ clash: true, ledger: ledger([holder("Wren")]), theses }, (p) => { has(p, say("clash")); assert.equal(p.container.querySelector(".mk-quote"), null); });
    await at({ clash: false, ledger: ledger([holder("Wren")]), theses }, (p) => { not(p, say("clash")); assert.equal(p.text(".mk-quote"), "cheap into the weekend", "and only then is it left out"); });
  });
});

describe("the last trades in the pool", () => {
  const TX = `0x${"3".repeat(64)}`, trade = (o: Bag = {}) => ({ id: "a", tx: TX, time: AT - 30, side: "buy", usd: 5.25, priceUsd: 0.2, ...o }), pool = (o: Bag = {}) => ({ trades: { failed: false, observedAt: NOW - 1_000, data: [trade()], ...o } });

  it("could not be read, are none, and are about no pool that anybody knows: three answers", async () => {
    // An empty list under a failed read says that nobody trades a coin whose trades we could not see.
    await at({ evidence: null }, (p) => { has(p, say("tradesFailed")); not(p, say("tradesNone")); });
    await at({ evidence: pool({ data: [], failed: true }) }, (p) => { has(p, say("tradesFailed")); not(p, say("tradesNone")); });
    await at({ evidence: pool({ data: [] }) }, (p) => { has(p, say("tradesNone")); not(p, say("tradesFailed")); });
    await at({ coin: null }, (p) => { has(p, say("poolNone")); not(p, say("tradesNone")); not(p, say("tradesFailed")); });
  });

  it("are everybody's and are said to be, and each opens its own record on the chain", () => at({ evidence: pool({ data: [trade(), trade({ id: "b", tx: `0x${"4".repeat(64)}`, side: "sell", usd: null })] }) }, (p) => {
    // Under an agent's coin they would else be read as what that agent did.
    has(p, say("tradesNote")); has(p, say("poolNote"));
    const [a, b] = [...p.container.querySelectorAll<HTMLAnchorElement>(".mk-trade")]; assert.equal(a!.href, `https://robinhoodchain.blockscout.com/tx/${TX}`); assert.match(a!.getAttribute("aria-label")!, /^bought /); assert.ok(b!.getAttribute("aria-label")!.startsWith(`sold ${DASH} at`), "a size nobody read is a dash and not a nought");
  }));

  it("a list from earlier says from when, and one without a time says that nobody knows", async () => {
    await at({ evidence: pool({ observedAt: NOW - 20 * 60_000 }) }, (p) => has(p, "An older list, from 20 min ago."));
    await at({ evidence: pool({ observedAt: null }) }, (p) => has(p, say("tradesOldNo")));
    await at({ evidence: pool() }, (p) => not(p, /An older list/));
  });
});
