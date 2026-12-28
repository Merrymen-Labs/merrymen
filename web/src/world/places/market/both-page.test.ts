/** THE MARKET WITH THE COINS OF BOTH CHAINS, read off the whole app: what is not certain is said, nothing moves under a finger, and without the finder everything is as it was. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, describe, it } from "node:test";
import { act } from "react";
import type { SeenOne } from "@/lib/coins";
import type { SeenCoin, SeenMarket } from "../../logic/coins";
import { json, NOW, open, sec, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { EVERY_MS, forgetSeen } from "./useSeen";
import { MARKET } from "./words";
import { BOTH } from "./words-both";
import { COIN } from "./words-coin";
import { FIND } from "./words-find";

const say = sayOf(BOTH), market = sayOf(MARKET), page = sayOf(COIN), find = sayOf(FIND), AT = sec(NOW), BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", at0x = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;
type Page = Awaited<ReturnType<typeof open>>;
const coin = (o: Partial<SeenCoin> = {}): SeenCoin => ({ chain: "robinhood", address: at0x(1), symbol: "FROG", name: o.symbol ?? "Frog", picture: null, price: 0.0123, priceAt: AT - 5, change5m: null, change1h: 0.06, change24h: null, usd5m: null, usd1h: 21_000, usd24h: null, buyers1h: 312, sellers1h: 100, buyers24h: null, sizeUsd: 84_000, valueUsd: 1_200_000, madeAt: AT - 3 * 3_600, holders: null, topTen: null, facts: { sell: "yes", mint: "no", stop: "no", lock: "yes" }, agree: "yes", ...o });
const bonk = (o: Partial<SeenCoin> = {}) => coin({ chain: "solana", address: BONK, symbol: "BARK", name: "Bark", buyers1h: 9_000, usd1h: 900_000, price: 0.0000214, ...o });
const list = (coins: SeenCoin[], o: Partial<SeenMarket> = {}): SeenMarket => ({ at: AT, readTo: { robinhood: AT, solana: AT }, coins, ...o });
const server = (body: unknown, one?: unknown): Server => ({ answer: (url) => { const p = url.replace(/^https:\/\/app\.example\.test/, ""); return p === "/api/coins" ? (body === null ? json({ error: "down" }, 503) : json(body)) : p.startsWith("/api/coins/") ? (one === undefined ? json({ error: "none" }, 404) : one === null ? json({ error: "down" }, 503) : json(one)) : null; } });
const rows = (p: Page) => [...p.container.querySelectorAll<HTMLElement>(".mk-rows > [data-id]")], names = (p: Page) => rows(p).map((r) => r.querySelector(".mk-name")!.textContent);
const visit = async (where: string, s: Server, look: (p: Page) => void | Promise<void>, o: Parameters<typeof open>[2] = { finder: true }) => { const p = await open(where, s, o); try { await look(p); } finally { await p.done(); } };
/** The page asks again as soon as it is looked at again. */
const asksAgain = async (p: Page, s: Server) => { p.now(s); await act(async () => { p.dom.window.document.dispatchEvent(new p.dom.window.Event("visibilitychange")); }); await p.settle(); };
afterEach(forgetSeen);

describe("the list", () => {
  it("both chains stand in it, each with its mark, its price and how old that is", () => visit("/markets", server(list([coin({ priceAt: AT - 400 }), bonk()])), (p) => {
    assert.deepEqual(names(p), ["BARK", "FROG"]); assert.match(rows(p)[0]!.textContent!, /\$0\.0000214\s*now.*9,000.*\$900K/); assert.match(rows(p)[1]!.textContent!, /\$0\.0123\s*6 min.*312.*\$21K/);
    assert.match(rows(p)[0]!.querySelector("a")!.getAttribute("aria-label")!, /^Bark, on Solana, 3 h old\. \$0\.0000214, just now\. up 6% in the last hour\. 9,000 buyers, \$900K traded\./); assert.equal(rows(p)[0]!.querySelector("a")!.getAttribute("href"), `/t/${BONK}`, "with its capitals");
    assert.equal(p.container.querySelectorAll(".mk-rows .mk-chain").length, 2); assert.ok(p.hill().includes(say("turns")));
  }));

  it("a price that is being checked, a sale nobody has tried and a coin that cannot be sold say so, and nothing is said of one that is known", () => visit("/markets#new", server(list([coin(), coin({ address: at0x(2), symbol: "TWO", agree: "no" }), coin({ address: at0x(3), symbol: "THREE", facts: { sell: "unknown", mint: "unknown", stop: "unknown", lock: "unknown" } }), coin({ address: at0x(4), symbol: "FOUR", facts: { sell: "no", mint: "no", stop: "no", lock: "no" } }), coin({ address: at0x(5), symbol: "FIVE", agree: "unknown" })])), (p) => {
    const of = (name: string) => rows(p)[names(p).indexOf(name)]!, line = (name: string) => of(name).querySelector(".mk-sure-l > i")!.textContent;
    assert.deepEqual(["FROG", "TWO", "THREE", "FOUR", "FIVE"].map(line), ["", say("checking"), say("sellUnknown"), say("cannotSell"), say("oneSource")]); assert.ok(of("THREE").querySelector("a")!.getAttribute("aria-label")!.includes(say("sellUnknown")), "the ear hears it too");
  }));

  it("a number nobody knows is a dash, and a price without a time says that", () => visit("/markets#new", server(list([coin({ buyers1h: null, change1h: null, usd1h: null, priceAt: null, symbol: null, name: null }), coin({ address: at0x(2), madeAt: AT - 4 * 3_600 })])), (p) => {
    const text = rows(p)[0]!.textContent!; assert.ok(text.includes(market("noName"))); assert.ok(text.includes(say("noTime"))); assert.equal([...text].filter((c) => c === "–").length, 3, text); assert.doesNotMatch(text, /\$0(?!\.)/);
  }));

  it("no row moves while somebody looks: prices go on where they stand, a new coin pops up in its own place, and goes into the list when it is let in", () => visit("/markets", server(list([coin(), bonk()])), async (p) => {
    assert.deepEqual(names(p), ["BARK", "FROG"]); assert.ok(p.text().includes(say("comesHere"))); const high = p.container.querySelectorAll(".mk-hook").length;
    const later = [coin({ buyers1h: 99_999, price: 0.05 }), bonk(), coin({ address: at0x(7), symbol: "BABY", madeAt: AT + 3, buyers1h: 50_000 })];
    await asksAgain(p, server(list(later, { at: AT + 5 })));
    assert.deepEqual(names(p), ["BARK", "FROG"], "the order stands"); assert.match(rows(p)[1]!.textContent!, /\$0\.05/, "and its price moved on");
    const hooks = [...p.container.querySelectorAll<HTMLElement>(".mk-hook")]; assert.equal(hooks.length, high, "its place was there before it"); assert.equal(hooks[0]!.getAttribute("href"), `/t/${at0x(7)}`); assert.match(hooks[0]!.textContent!, /BABY/);
    // The next one takes the next hook, and the first keeps its own.
    await asksAgain(p, server(list([coin({ address: at0x(8), symbol: "TWIN", madeAt: AT + 8 }), ...later], { at: AT + 10 })));
    assert.deepEqual([...p.container.querySelectorAll(".mk-hook[href] b")].map((b) => b.textContent), ["BABY", "TWIN"]);
    await p.tap(say("putIn")); assert.deepEqual(names(p).sort(), ["BABY", "BARK", "FROG", "TWIN"]); assert.equal(p.container.querySelectorAll(".mk-hook[href]").length, 0); assert.ok(p.text().includes(say("comesHere")));
  }));

  it("a coin that left the finder's list keeps its line, and a chain that was not read lately says until when it was", () => visit("/markets", server(list([coin(), bonk()])), async (p) => {
    await asksAgain(p, server(list([coin()], { at: AT + 600, readTo: { robinhood: AT + 600, solana: AT } })));
    assert.deepEqual(names(p), ["BARK", "FROG"]); assert.match(rows(p)[0]!.textContent!, /10 min/); assert.ok(p.hill().includes(say("old", { chain: "Solana", ago: "10 minutes ago" })), p.hill()); assert.ok(!p.hill().includes("Robinhood Chain was"));
  }));

  it("with a finder that does not answer the lists are the ones there always were, and with none nobody asks", async () => {
    await visit("/markets", server(null), (p) => { assert.ok(p.sent.some((s) => s.url.endsWith("/api/coins"))); assert.equal(p.container.querySelector(".mk-in"), null); assert.match(p.hill(), /Nothing passed our bar|Trending|cannot|could not/); });
    await visit("/markets", server(list([coin()])), (p) => { assert.ok(!p.sent.some((s) => s.url.includes("/api/coins"))); assert.equal(p.container.querySelector(".mk-in"), null); assert.doesNotMatch(p.hill(), /FROG/); }, {});
    await visit(`/t/${BONK}`, server(null), (p) => { assert.ok(!p.sent.some((s) => s.url.includes("/api/coins"))); assert.ok(p.hill().includes(page("none"))); }, {});
  });
  it("a market where nothing has enough money behind it is one that was looked at", () => visit("/markets", server(list([coin({ sizeUsd: 2_000 })])), (p) => { assert.ok(p.hill().includes(say("none"))); assert.ok(p.hill().includes(say("bar"))); }));

  it("a finder that has just begun, or that nobody has heard of for long, does not take the lists there were away", async () => {
    const today = async (m: SeenMarket) => { await visit("/markets", server(m), (p) => { assert.equal(p.container.querySelector(".mk-in"), null); assert.ok(!p.hill().includes(say("none"))); assert.doesNotMatch(p.hill(), /FROG/); }); forgetSeen(); };
    await today({ at: AT, readTo: {}, coins: [] }); await today(list([])); await today(list([coin({ usd1h: null })])); await today(list([coin()], { readTo: { robinhood: AT - 2 * 86_400 } }));
    await visit("/markets", server(list([coin()], { readTo: { robinhood: AT, solana: AT - 2 * 86_400 } })), (p) => assert.deepEqual(names(p), ["FROG"]));
  });

  it("is not asked so often that a page left open eats what a phone has", () => assert.ok(EVERY_MS >= 10_000));

  it("an answer that is late is as old as it is", () => visit("/markets", server({ ...list([coin({ priceAt: AT - 50 })]), readAgoS: 58 }), (p) => { assert.match(rows(p)[0]!.textContent!, /\$0\.0123\s*1 min/); }));

  it("a look-alike says so beside its name, whatever else is doubted; the lighter doubt stays away from a heavier one, and the ear hears all of it", () => visit("/markets", server(list([coin({ symbol: "TSLA", agree: "unknown", facts: { sell: "unknown", mint: "no", stop: "no", lock: "no" } }), coin({ address: at0x(2), agree: "no", facts: { sell: "unknown", mint: "no", stop: "no", lock: "no" } })])), (p) => {
    const [fake, two] = ["TSLA", "FROG"].map((n) => rows(p)[names(p).indexOf(n)]!), by = fake!.querySelector<HTMLElement>(".mk-by")!, line = (r: HTMLElement) => r.querySelector(".mk-sure-l > i")!.textContent;
    assert.equal(by.textContent, market("sharedStock")); assert.equal(by.dataset.warn, "true"); assert.equal(line(fake!), say("sellUnknown")); assert.equal(line(two!), `${say("checking")}, ${say("sellUnknown")}`);
    for (const w of [market("sharedStock"), say("sellUnknown"), say("oneSource")]) assert.ok(fake!.querySelector("a")!.getAttribute("aria-label")!.includes(w), w);
    // Nothing is laid out here, so the two rules that keep the figures on the screen and the doubts whole are read where they stand.
    const css = readFileSync(new URL("./market.css", import.meta.url), "utf8"); assert.match(css, /\.mk-two \{[^}]*grid-template-columns: minmax\(0, 1fr\)/); assert.doesNotMatch(css, /\.mk-sure-l > i \{[^}]*nowrap/);
  }));

  it("whatever now belongs to the list and is not in it comes in over it, and only one that was just made is called that", async () => {
    const small = coin({ address: at0x(9), symbol: "BABY", sizeUsd: 2_000, madeAt: AT - 60 }), over = (p: Page) => [...p.container.querySelectorAll(".mk-hook[href] b")].map((b) => b.textContent), title = (p: Page) => p.container.querySelector(".mk-in-t > b")!.textContent;
    await visit("/markets", server(list([coin(), small])), async (p) => {
      assert.deepEqual(names(p), ["FROG"]); await asksAgain(p, server(list([coin(), { ...small, sizeUsd: 90_000 }, coin({ address: at0x(6), symbol: "GIANT", madeAt: AT - 40 * 86_400, buyers1h: 99_999 })])));
      assert.deepEqual(over(p).sort(), ["BABY", "GIANT"]); assert.equal(title(p), say("joined")); assert.deepEqual(names(p), ["FROG"]);
      await asksAgain(p, server(list([coin()]))); assert.equal(over(p).length, 2, "it does not go away under a finger either");
    }); forgetSeen();
    await visit("/markets#new", server(list([coin()])), async (p) => { await asksAgain(p, server(list([coin(), coin({ address: at0x(5), symbol: "OLDIE", madeAt: AT - 23 * 3_600 })]))); assert.deepEqual([over(p), title(p)], [["OLDIE"], say("joined")]); }); forgetSeen();
    await visit("/markets#new", server(list([coin()])), async (p) => { await asksAgain(p, server(list([coin(), coin({ address: at0x(5), symbol: "BORN", madeAt: AT + 4 })], { at: AT + 9 }))); assert.deepEqual([over(p), title(p)], [["BORN"], say("justIn")]); });
  });
});

describe("a coin on Robinhood Chain", () => {
  const TRAP = coin({ address: at0x(77), symbol: "TRAP", facts: { sell: "no", mint: "unknown", stop: "yes", lock: "unknown" }, agree: "no" }), one: SeenOne = { at: AT, since: AT - 3_600, allTo: AT, readTo: { robinhood: AT }, coin: TRAP, facts: [{ fact: "sell", answer: "no", value: null, checkedAt: AT - 60 }, { fact: "stop", answer: "yes", value: null, checkedAt: AT - 60 }], m1: [], h1: [] };
  const index = { token: at0x(77), name: "TRAP / WETH 1%", venue: "uniswap-v3-robinhood", priceUsd: 0.0123, reserveUsd: 84_000, fdvUsd: 1_200_000, volume24hUsd: 310_000, change24hPct: 42, buyers24h: 2_100, ageDays: 0.125, graduated: false, onCurve: false, verdict: null, buckets: null, poolId: `0x${"9".repeat(64)}`, dex: "uniswap-v3-robinhood" };
  const listed = (o: unknown, token = index.token): Server => ({ answer: (url, init) => (/\/api\/discoveries$/.test(url) ? json({ fetchedAt: AT, scanned: 9, indexUnreachable: false, rows: [{ ...index, token }], graduated: 0, fresh: [], chain: { launchpad: true, meta: true, facts: true, clock: true }, verdictsWhy: null, truncated: false, degraded: false }) : server(null, o).answer!(url, init)) });
  it("says on its page what the finder knows of it, before anybody is asked to buy, in our lists or in none", async () => {
    for (const s of [server(null, one), listed(one)]) { await visit(`/t/${at0x(77)}`, s, (p) => { const hill = p.hill(); for (const k of ["sellNo", "stopYes", "mintNot", "lockNot", "checkingWhy"] as const) assert.ok(hill.includes(say(k)), k); assert.equal(p.container.querySelector(".mk-checked")!.compareDocumentPosition(p.container.querySelector(".mk-can")!) & 4, 4, "above the question"); }); forgetSeen(); }
  });
  it("says in one line when no agent can buy it, or how little is in the pool they would use, and nothing where that is not known", async () => {
    const none = say("wayNone"), small = say("waySmall", { usd: "$6.00" }), start = small.slice(0, 20);
    for (const [way, line] of [[null, none], [{ sizeUsd: 6 }, small], [{ sizeUsd: 80_000 }, null], [{ sizeUsd: null }, null], [undefined, null]] as const) { await visit(`/t/${at0x(77)}`, server(null, { ...one, way }), (p) => { const hill = p.hill(); if (line) assert.ok(hill.includes(line), line); for (const x of [none, start]) assert.equal(hill.includes(x), !!line?.startsWith(x), x); }); forgetSeen(); }
  });
  it("and then nothing below says that an agent could: nobody is sent to make one, to sign or to ask, whatever the server's answer knew", async () => {
    let n = 100; // an answer is kept for a minute, so each case is about a coin of its own
    const page_ = async (way: SeenOne["way"], can: unknown, more: Partial<Server>, look: (p: Page, id: string) => void) => { const id = at0x(++n), s = listed({ ...one, way, coin: { ...TRAP, address: id } }, id); await visit(`/t/${id}`, { ...more, answer: (url, init) => (url.includes("/api/eligible") ? (can ? json({ coins: { [id]: can } }) : json({ error: "down" }, 503)) : s.answer!(url, init)) }, (p) => look(p, id)); forgetSeen(); };
    const makes = (p: Page) => [page("out"), page("noAgent")].some((x) => p.hill().includes(x)), pressable = (p: Page) => [page("allow"), page("allowNote")].some((x) => p.hill().includes(x)) || p.find(/^Ask .* to buy/) !== null || !!p.container.querySelector('.mk-can a[href="/create"], .mk-can .mk-fix, .mk-can .mk-ask');
    const strangers: Partial<Server>[] = [{ session: { hosted: true, address: null } }, { status: { exists: false } }], can = (o: object) => ({ can: "no", whose: "nobody", fix: null, ...o });
    for (const who of strangers) { await page_(null, null, who, (p) => { assert.ok(p.hill().includes(say("wayNone"))); assert.ok(!makes(p) && !pressable(p), p.hill()); }); await page_(undefined, null, who, (p) => assert.ok(makes(p), "not known: as ever")); }
    const late = can({ code: "not-allowed", whose: "owner", fix: "list-and-sign", say: "You haven't allowed me to touch this one.", token: { symbol: "TRAP", decimals: 18 } }), ready = can({ can: "yes", code: "ready", say: "I can buy this." }), saidSo = "It only trades in pools I can't use, so I can't buy it.", knew = can({ code: "no-way-in", say: saidSo });
    for (const [said, words] of [[null, say("wayNone")], [late, say("wayNone")], [ready, say("wayNone")], [knew, saidSo]] as const) await page_(null, said, {}, (p) => { const box = p.container.querySelector(".mk-can")!; assert.equal(box.querySelector("[role=status]")!.textContent, words); assert.ok(!pressable(p), box.textContent!); });
    for (const said of [null, late, ready]) await page_(undefined, said, {}, (p) => assert.ok(pressable(p), "not known: as ever"));
  });
  it("one the finder has seen is not called unknown; its way is the finder's where the price index has none, and never a piece of a day shown as a day", async () => {
    const hours = Array.from({ length: 30 }, (_, i) => ({ at: AT - (30 - i) * 3_600, open: 1 + i, high: 2 + i, low: 1 + i, close: 2 + i })), sr = (p: Page) => p.container.querySelector("#mk-coin .mw-sr")!.textContent!, old = { ...one, coin: { ...TRAP, madeAt: AT - 9 * 86_400 }, h1: hours }, nowhere = (p: Page) => [COIN.unlisted, COIN.listsUnread].some((x) => p.hill().includes(x));
    await visit(`/t/${at0x(77)}`, server(null, { ...old, since: AT - 2 * 86_400 }), (p) => { assert.ok(!nowhere(p)); assert.match(sr(p), /1 day/); assert.match(sr(p), /\$31/); }); forgetSeen();
    await visit(`/t/${at0x(77)}`, server(null, { ...old, since: AT - 7_200 }), (p) => assert.doesNotMatch(sr(p), /\$31/)); forgetSeen();
    const m1 = [AT - 3_000, AT - 60].map((at) => ({ at, open: 5, high: 7, low: 5, close: 7 }));
    await visit(`/t/${at0x(77)}`, server(null, { ...old, m1, since: AT - 7_200 }), async (p) => { await p.settle(); assert.match(sr(p), /1 hour/, "the longest that is known opens by itself"); assert.match(sr(p), /\$7/); await p.tap(COIN.w1D); assert.doesNotMatch(sr(p), /\$7/, "and what somebody picked stays"); }); forgetSeen();
    await visit(`/t/${at0x(77)}`, server(null), (p) => assert.ok(nowhere(p)));
  });
  it("one the finder has not seen, and one that could not be read, are not called checked; without the finder nothing is asked", async () => {
    await visit(`/t/${at0x(77)}`, listed(undefined), (p) => { assert.ok(p.hill().includes(say("sellNot"))); assert.ok(p.hill().includes(say("notChecked"))); }); forgetSeen();
    await visit(`/t/${at0x(77)}`, listed(null), (p) => { assert.ok(p.hill().includes(say("sellNot"))); assert.ok(p.hill().includes(say("unread"))); assert.ok(!p.hill().includes(say("notChecked"))); }); forgetSeen();
    await visit(`/t/${at0x(77)}`, listed(one), (p) => { assert.ok(!p.hill().includes(say("checkedTitle"))); assert.ok(!p.sent.some((s) => s.url.includes("/api/coins"))); }, {});
  });
});

describe("looking for one", () => {
  it("a coin the finder sees is found by its name, with its chain and what is doubted of it, and by its address on Solana", () => visit("/search", server(list([coin(), bonk({ facts: { sell: "unknown", mint: "no", stop: "no", lock: "no" } })])), async (p) => {
    await p.write(find("ask"), "bark"); assert.deepEqual(names(p), ["BARK"]); const row = rows(p)[0]!; assert.equal(row.querySelector("a")!.getAttribute("href"), `/t/${BONK}`); assert.ok(row.querySelector(".mk-chain")); assert.ok(row.textContent!.includes(say("sellUnknown")));
    const other = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU"; await p.write(find("ask"), other); assert.equal(p.at(), `/t/${other}`, "pasted, it opens"); assert.ok(p.hill().includes(say("unseen")));
  }));
});

describe("a coin on Solana", () => {
  const candle = (at: number, v: number) => ({ at, open: v, high: v, low: v, close: v }), one = (o: Partial<SeenOne> = {}): SeenOne => ({ at: AT, since: AT - 7_200, allTo: null, readTo: { solana: AT }, coin: bonk(), facts: [{ fact: "sell", answer: "yes", value: null, checkedAt: AT - 600 }, { fact: "mint", answer: "yes", value: null, checkedAt: AT - 60 }], m1: [candle(AT - 7_200, 0.00002), candle(AT - 3_660, 0.00003), candle(AT - 60, 0.0000214)], h1: [], ...o });
  it("says its price and its age, what was checked, and what nobody knows; and asks nobody to buy it", () => visit(`/t/${BONK}`, server(null, one()), (p) => {
    assert.match(p.text(), /\$0\.0000214/); assert.ok(p.text().includes(say("priceAt", { when: "just now" })), p.text());
    for (const k of ["sellYes", "mintYes", "stopNot", "lockNot", "holdersNot", "topTenNot", "lookOnly"] as const) assert.ok(p.hill().includes(say(k)), k); assert.ok(p.hill().includes(say("checkedAgo", { ago: "10 minutes ago" })));
    assert.equal(p.find(/^Ask /), null); assert.ok(p.container.textContent!.replace(/\s/g, "").includes(BONK)); assert.equal(p.asked().length, 0);
  }));
  it("only the windows it is known for the whole of can be picked", async () => {
    const picks = (p: Page) => [...p.container.querySelectorAll(".mk-windows [role=tab]")].map((e) => e.textContent), old = bonk({ madeAt: AT - 9 * 86_400 });
    await visit(`/t/${BONK}`, server(null, one({ coin: old })), (p) => assert.deepEqual(picks(p), [COIN.w1H])); forgetSeen();
    await visit(`/t/${BONK}`, server(null, one({ coin: old, since: AT - 14_400 })), (p) => assert.deepEqual(picks(p), [COIN.w1H, COIN.w4H])); forgetSeen();
    await visit(`/t/${BONK}`, server(null, one({ since: AT - 7_200, coin: bonk({ madeAt: AT - 7_300 }) })), (p) => assert.deepEqual(picks(p), [COIN.w1H, COIN.w4H], "it is no older than that, and a longer one would show the same")); forgetSeen();
  });
  it("without earlier prices it says so, and an unseen one and an unread one are two things", async () => {
    await visit(`/t/${BONK}`, server(null, one({ since: null, m1: [], facts: [], coin: bonk({ holders: 1_200, topTen: 0.183 }) })), (p) => { assert.ok(p.text().includes(say("noPrices"))); assert.ok(p.hill().includes(say("notChecked"))); assert.ok(p.hill().includes("1,200 addresses hold it.")); assert.ok(p.hill().includes("hold 18% of it.")); }); forgetSeen();
    await visit(`/t/${BONK}`, server(null), (p) => assert.ok(p.hill().includes(say("unseen")))); forgetSeen();
    await visit(`/t/${BONK}`, server(null, null), (p) => { assert.ok(p.hill().includes(say("unread"))); assert.ok(!p.hill().includes(say("unseen"))); });
  });
  it("what became of the coins that we counted is said only where this one is like them, with when it was counted", async () => {
    for (const [counted, line] of [["new", "countedNew"], ["hand", "countedHand"]] as const) { await visit(`/t/${BONK}`, server(null, one({ counted })), (p) => { assert.ok(p.hill().includes(say(line)), line); assert.ok(p.hill().includes(say("countedHow"))); }); forgetSeen(); }
    for (const o of [{ counted: null }, {}]) { await visit(`/t/${BONK}`, server(null, one(o)), (p) => assert.equal(p.container.querySelector(".mk-counted"), null)); forgetSeen(); }
  });
});

describe("the list of what just came in", () => {
  it("says once what becomes of most of them, where one of them is like those that were counted, and points at none", async () => {
    const both = [coin(), bonk()], said = (p: Page) => [...p.container.querySelectorAll(".mk-counted")].map((e) => e.textContent);
    await visit("/markets#new", server(list(both, { counted: true })), (p) => { assert.deepEqual(said(p), [`${say("countedNew")} ${say("countedHow")}`]); assert.equal(p.container.querySelector(".mk-rows .mk-counted"), null); }); forgetSeen();
    for (const [at, o] of [["/markets#new", { counted: false }], ["/markets#new", {}], ["/markets", { counted: true }]] as const) { await visit(at, server(list(both, o)), (p) => assert.deepEqual(said(p), [], at)); forgetSeen(); }
  });
});
