/**
 * WHAT EVERYBODY JUST DID, AS ROWS.
 *
 * The posts have the shape /api/theses sends, with every field it sends today;
 * names are invented. They go through `beatsOf` and `repliesIn`, as on the
 * page, and the sentences about a trade are the publisher's own.
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { MERRYMEN_TOKEN, STOCK_TOKENS } from "@merrymen/core";
import { IN_FLIGHT_TEXT, outcomeOf } from "@merrymen/thesis";
import { beatsOf, forgetKeysForTest, type FeedRow } from "@/terminal/beat";
import { freshKeyOf } from "@/terminal/feed-fresh";
import type { LikesView } from "@/terminal/likes";
import type { LiveToken } from "@/terminal/live";
import { readNews, SHOWS, SHOW_WORDS, type News, type NewsInput, type NewsRow, type PracticeFold } from "./news-rows";
import { repliesIn } from "./useFeed";

const NOW = Date.UTC(2026, 11, 25, 14, 5, 0), MIN = 60_000, HOUR = 60 * MIN;
const NVDA = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!;
/** A launched coin, and the name the books give it. */
const PEPE = "0x00000000000000000000000000000abcdef01234", PEPE_ID = `T${PEPE.slice(-11).toUpperCase()}`;

let made = 0;
beforeEach(() => { made = 0; forgetKeysForTest(); });

/** `token` is what the server adds to the post of a trade: the address of its coin. */
type Over = Partial<FeedRow> & { token?: string | null };
/** A thought of an agent with real money, `min` minutes ago. */
function post(name: string, min: number, over: Over = {}): FeedRow {
  const at = (NOW - min * MIN) / 1000;
  return {
    name, slug: name.toLowerCase(), handle: null, head: "", action: null, symbol: null, displayName: null, paper: false, sizeUsdg: null, outcome: "view", outcomeText: "a view, no trade", shadow: false,
    reason: `Reason ${++made}.`, post: null, said: 1, at, firstAt: at, entryPriceUsd: null, realizedPct: null, realizedUsd: null, markUsd: null, mcapUsd: null, trencher: false, handleVerified: false,
    unchangedSince: at, postId: `post-${made}`, moreNames: false, ...over,
  } as FeedRow;
}
const trade = (name: string, min: number, status: string, over: Over = {}, rule: string | null = null) => {
  const { outcome, text } = outcomeOf(status, rule);
  return post(name, min, { action: "buy", symbol: "NVDA", head: "buy NVDA", outcome, outcomeText: text, ...over });
};
const bought = (name: string, min: number, over: Over = {}) => trade(name, min, "landed", over);
const practised = (name: string, min: number, over: Partial<FeedRow> = {}) => trade(name, min, "paper", { paper: true, ...over });
const waits = (name: string, min: number, over: Partial<FeedRow> = {}) => post(name, min, { action: "hold", symbol: "NVDA", head: "hold NVDA", outcomeText: "held — no trade, by choice", ...over });

const token = (over: Partial<LiveToken>): LiveToken => ({ id: NVDA.address, symbol: "NVDA", name: NVDA.name, logo: "", priceUsd: 110, change24hPct: null, fdvUsd: null, holders: null, agents: null, buys: null, kind: "stock", marks: [], cast: [], ...over });
const TOKENS = [token({}), token({ id: PEPE, symbol: "PEPE", name: "Pepe", kind: "memecoin", priceUsd: 2 })];
const likesOf = (over: Partial<LikesView> = {}): LikesView => ({ counts: {}, mine: new Set(), read: true, mineRead: true, onLike: () => undefined, ...over });

function news(theses: FeedRow[], over: Partial<NewsInput> = {}): News {
  const beats = beatsOf(theses, []);
  return readNews({ beats, posts: theses, replies: repliesIn(beats), likes: likesOf(), tokens: TOKENS, read: "ok", tradesComplete: true, show: "everything", order: "newest", nowMs: NOW, ...over });
}
const row = (theses: FeedRow | FeedRow[], over: Partial<NewsInput> = {}) => news([theses].flat(), over).rows[0] as NewsRow;
/** "Wren bought NVDA", or a fold as it reads. */
const said = (r: NewsRow | PracticeFold) => (r.kind === "practice" ? r.words : [r.who, r.verb, r.what?.label].filter(Boolean).join(" "));
const lines = (n: News) => n.rows.map(said);

describe("one row of the news", () => {
  it("says bought only of a trade that happened, and why nothing came of a try", () => {
    const of = (p: FeedRow) => { const r = row(p); return [said(r), r.landed, r.turnedBack]; };
    assert.deepEqual(of(bought("Wren", 4)), ["Wren bought NVDA", true, null]);
    assert.deepEqual(of(bought("Wren", 4, { action: "sell" })), ["Wren sold NVDA", true, null]);
    assert.deepEqual(of(trade("Wren", 4, "submitted")), ["Wren is buying NVDA", false, null]);
    assert.deepEqual(of(trade("Wren", 4, "rejected", {}, "daily-cap")), ["Wren tried to buy NVDA", false, "past today's spending cap"]);
    assert.deepEqual(of(trade("Wren", 4, "rejected", {}, "some-new-rule")), ["Wren tried to buy NVDA", false, "it was turned back"]);
    assert.deepEqual(of(trade("Wren", 4, "reverted", { action: "sell" })), ["Wren tried to sell NVDA", false, "it did not go through, and a small network fee may be gone"]);
    assert.deepEqual(of(trade("Wren", 4, "rejected", { outcome: "dropped", outcomeText: "dropped before it reached the wall" })), ["Wren tried to buy NVDA", false, "it was given up before anything was sent"]);
  });

  it("what it would have bought is an idea, and not a trade", () => {
    const r = row(bought("Wren", 4, { shadow: true, outcome: "shadow", outcomeText: "a stated intention — not traded" }));
    assert.deepEqual([said(r), r.kind, r.landed, r.turnedBack], ["Wren would buy NVDA", "idea", false, null]);
  });

  it("and stays one whatever else the post says about it", () => {
    // A decision that was never meant to be sent arrives as a buy with a coin and a size: field for field what a real buy looks like
    // before it lands. Said as "is buying", an agent without any way to trade would announce that it trades. So this is asked first.
    for (const action of ["buy", "sell"] as const) for (const outcome of ["landed", "reverted", "refused", "dropped", "pending"] as const) for (const outcomeText of [IN_FLIGHT_TEXT, outcomeOf("landed", null).text]) {
      const r = row(bought("Wren", 4, { action, shadow: true, outcome, outcomeText })); assert.deepEqual([said(r), r.kind, r.landed, r.arrives, r.turnedBack], [`Wren would ${action} NVDA`, "idea", false, false, null], outcome);
    }
  });

  it("an order that was never sent is not on its way", () => {
    // Both are filed as "pending": an order that waits for the chain, and a decision that nothing was ever sent for.
    const { outcome, text } = outcomeOf(null, null); assert.deepEqual([outcome, text, outcomeOf("submitted", null).text], ["pending", "no trade came of it", IN_FLIGHT_TEXT]);
    for (const [action, verb] of [["buy", "tried to buy"], ["sell", "tried to sell"]] as const) { const r = row(bought("Wren", 4, { action, outcome, outcomeText: text })); assert.deepEqual([said(r), r.landed, r.turnedBack], [`Wren ${verb} NVDA`, false, "no trade came of it"]); }
    assert.equal(said(row(trade("Wren", 4, "submitted", { action: "sell" }))), "Wren is selling NVDA");
  });

  it("tells an idea, a wait and put-away cash apart from a trade", () => {
    const of = (p: FeedRow) => { const r = row(p); return [said(r), r.kind, r.landed]; };
    assert.deepEqual(of(post("Wren", 4)), ["Wren wrote", "idea", false]);
    assert.deepEqual(of(post("Wren", 4, { symbol: "NVDA", head: "NVDA" })), ["Wren wrote about NVDA", "idea", false]);
    assert.deepEqual(of(waits("Wren", 4)), ["Wren is waiting on NVDA", "waiting", false]);
    assert.deepEqual(of(waits("Wren", 4, { symbol: null })), ["Wren is waiting", "waiting", false]);
    const parked = (status: string, action: string) => post("Wren", 4, { action: action as FeedRow["action"], head: `${action} 25.00 USDG`, outcome: "landed", outcomeText: outcomeOf(status, null).text });
    assert.deepEqual(of(parked("landed", "vault-deposit")), ["Wren put spare cash away", "cash", true]);
    assert.deepEqual(of(parked("landed", "vault-withdraw")), ["Wren took spare cash back", "cash", true]);
    assert.deepEqual([row(parked("landed", "vault-deposit")).practice, row(parked("paper", "vault-deposit")).practice], [false, true]);
    assert.deepEqual(lines(news([parked("landed", "vault-deposit"), post("Tuck", 5)], { show: "ideas" })), ["Tuck wrote"]);
  });

  it("opens the coin that was meant, by its address, and never one that only has the name", () => {
    assert.deepEqual(row(bought("Wren", 4)).what, { label: "NVDA", id: NVDA.address });
    assert.deepEqual(row(bought("Wren", 4, { symbol: PEPE_ID, displayName: "Pepe" })).what, { label: "Pepe", id: PEPE });
    assert.deepEqual(row(bought("Wren", 4, { symbol: PEPE_ID, displayName: "NVDA" })).what, { label: "a coin called NVDA", id: PEPE });
    assert.deepEqual(row(bought("Wren", 4, { symbol: "TFFFFFFFFFFF", displayName: null })).what, { label: "a coin we can't name", id: null });
    assert.deepEqual(row(bought("Wren", 4, { symbol: "PEPE" })).what, { label: "PEPE", id: null }, "a ticker alone is anybody's");
    const ours = `T${MERRYMEN_TOKEN.address.slice(-11).toUpperCase()}`;
    assert.equal(row(bought("Wren", 4, { symbol: ours, displayName: "MERRYMEN" })).what!.label, "MERRYMEN", "the coin that has the name by right");
  });

  it("knows the coin of a trade by the address in its post, before any name", () => {
    const told = (over: Over) => row(bought("Wren", 4, { symbol: "PEPE", entryPriceUsd: 1, ...over }));
    const its = told({ token: PEPE.toUpperCase().replace("0X", "0x") });
    assert.deepEqual([its.what, its.since?.pct], [{ label: "PEPE", id: PEPE }, "+100.0%"]);
    const other = told({ symbol: "NVDA", displayName: null, token: `0x${"7".repeat(40)}` });
    assert.deepEqual([other.what, other.since], [{ label: "NVDA", id: null }, null], "a coin that no list of ours has, whatever it is called");
    assert.equal(told({ token: null }).what!.id, null);
    assert.deepEqual(row(bought("Wren", 4, { token: null })).what!.id, NVDA.address, "a plan that never became a trade names our stock by its ticker");
  });

  it("two trades told under one post that were in two coins are in neither", () => {
    const pair = [bought("Wren", 4, { symbol: "PEPE", token: PEPE, postId: "same" }), trade("Wren", 5, "reverted", { symbol: "PEPE", token: `0x${"7".repeat(40)}`, postId: "same" })];
    for (const posts of [pair, [...pair].reverse()]) assert.deepEqual(news(pair, { posts }).rows.map((r) => (r as NewsRow).what!.id), [null, null]);
    assert.deepEqual(news([pair[0]!, trade("Wren", 5, "reverted", { symbol: "PEPE", token: null, postId: "same" })]).rows.map((r) => (r as NewsRow).what!.id), [PEPE, PEPE]);
  });

  it("does without the posts, or with some it cannot read", () => {
    const one = bought("Wren", 4, { token: PEPE });
    for (const posts of [undefined, null, "none", {}, [null, 3, { token: PEPE }, { postId: 7, token: PEPE }, { postId: one.postId, token: "PEPE" }]]) assert.equal(row(one, { posts }).what!.id, NVDA.address);
  });

  it("leads with the agent's own words, and keeps the reason on record behind them", () => {
    const own = row(bought("Wren", 4, { post: "Volume came back after two flat days.", reason: "It crossed its mean." }));
    assert.deepEqual([own.words, own.own, own.wordsBy, own.why], ["Volume came back after two flat days.", true, "Wren", "It crossed its mean."]);
    const ours = row(bought("Wren", 4, { reason: "It crossed its mean." }));
    assert.deepEqual([ours.words, ours.own, ours.why], ["It crossed its mean.", false, null]);
    assert.equal(row(trade("Wren", 4, "rejected", { post: "Just loaded up." }, "daily-cap")).own, false, "words about a trade that did not happen");
  });

  it("says when, and how often when it was more than once", () => {
    assert.equal(row(bought("Wren", 4)).when, "4 min ago");
    assert.equal(row(bought("Wren", 4, { said: 2, firstAt: (NOW - 5 * HOUR) / 1000 })).when, "2 times, the last 4 min ago");
    const again = row(waits("Wren", 1, { said: 24, firstAt: (NOW - 2 * HOUR) / 1000, unchangedSince: (NOW - 2 * HOUR) / 1000 }));
    assert.deepEqual([again.when, again.atMs], ["24 times in 2 h", NOW - MIN]);
  });

  it("measures the call and not the coin's day, and says nothing it could not read", () => {
    const since = (over: Partial<FeedRow>, more: Partial<NewsInput> = {}) => row(bought("Wren", 4, over), more).since;
    assert.deepEqual(since({ entryPriceUsd: 100 }), { pct: "+10.0%", usd: null, tone: "up", words: "since" });
    assert.deepEqual(since({ action: "sell", realizedPct: -3.2, realizedUsd: -0.16 }), { pct: "−3.2%", usd: "−$0.16", tone: "down", words: "on this sale" });
    assert.equal(since({ entryPriceUsd: null }), null);
    assert.equal(since({ entryPriceUsd: 100 }, { tokens: [token({ priceUsd: null })] }), null);
    assert.equal(row(trade("Wren", 4, "submitted", { entryPriceUsd: 100 })).since, null);
    assert.equal(row(waits("Wren", 4, { markUsd: 100 })).since!.words, "since");
  });

  it("has a size only where the agent shows its book", () => {
    assert.equal(row(bought("Wren", 4, { sizeUsdg: 5 })).sizeUsd, 5);
    assert.equal(row(bought("Wren", 4)).sizeUsd, null);
    assert.equal(row(bought("Wren", 4, { action: "sell", sizeUsdg: 5, realizedPct: -4, realizedUsd: null })).sizeUsd, null, "with the percentage it would tell the loss they keep to themselves");
  });

  it("names an owner only when they proved it, and an agent that its words name", () => {
    const of = (handleVerified: boolean) => row(bought("Wren", 4, { handle: "somebody", handleVerified })).people[0]!.owner;
    assert.deepEqual([of(true), of(false)], ["@somebody", null]);
    assert.deepEqual(row([post("Wren", 4, { post: "Not with you on this, @Tuck." }), post("Tuck", 9)]).mentions, [{ slug: "tuck", name: "Tuck" }]);
  });

  it("a real trade that comes in while they look may be acted; nothing else is", () => {
    const acts = (p: FeedRow, seen = false) => { const beats = beatsOf([p], []); return row(p, { fresh: new Set(seen ? [] : beats.map(freshKeyOf)) }).arrives; };
    assert.deepEqual([acts(bought("Wren", 4)), acts(bought("Wren", 4), true), acts(bought("Wren", 16)), acts(practised("Wren", 4)), acts(trade("Wren", 4, "submitted")), acts(post("Wren", 4))], [true, false, false, false, false, false]);
  });
});

describe("crowds and long waits in the news", () => {
  it("a crowd is one row with everybody's name, the words are the last one's alone, and practice is each one's own", () => {
    const r = row([waits("Wren", 4, { reason: "Up 2% since noon." }), waits("Tuck", 6, { reason: "Up 3% since noon.", paper: true }), waits("Ash", 9, { reason: "Up 4% since noon." })]);
    assert.deepEqual([said(r), r.wordsBy, r.words, r.like], ["3 agents are waiting on NVDA", "Wren", "Up 2% since noon.", null]);
    assert.deepEqual([r.people.map((p) => [p.name, p.practice]), r.practice], [[["Wren", false], ["Tuck", true], ["Ash", false]], false]);
    assert.equal(row([waits("Wren", 4, { reason: "Flat.", paper: true }), waits("Tuck", 6, { reason: "Flat.", paper: true })]).practice, true);
  });

  it("one agent waiting on many is one row that names the last of them", () => {
    const standing = (symbol: string, min: number, over: Partial<FeedRow> = {}) => waits("Wren", min, { symbol, head: `hold ${symbol}`, said: 9, unchangedSince: (NOW - 3 * HOUR) / 1000, ...over });
    const r = row([standing("NVDA", 2, { reason: "Nothing new here." }), standing("TSLA", 3)]);
    assert.deepEqual([said(r), r.last, r.words, r.when], ["Wren is still waiting on 2 stocks", { label: "NVDA", id: NVDA.address }, "Nothing new here.", "9 times in 3 h"]);
    assert.equal(row([standing("NVDA", 2, { moreNames: true }), standing(PEPE_ID, 3)]).what!.label, "at least 2 coins and stocks");
    assert.equal(row([standing(PEPE_ID, 2), standing("TFFFFFFFFFFF", 3)]).what!.label, "2 coins");
  });
});

describe("practice in the news", () => {
  it("lies folded between two real trades, with a count of its own", () => {
    const page = news([practised("Tuck", 1), bought("Wren", 2), practised("Ash", 3), post("Reed", 4), practised("Tuck", 5, { action: "sell" }), practised("Tuck", 6), bought("Wren", 7), practised("Hob", 8)]);
    assert.deepEqual([page.state, page.words, lines(page)], ["ready", "", [
      "Practice: Tuck, 1 buy", "Wren bought NVDA", "Practice: Ash and Tuck, 2 buys, 1 sale", "Reed wrote", "Wren bought NVDA", "Practice: Hob, 1 buy",
    ]]);
    const fold = page.rows[2] as PracticeFold;
    assert.deepEqual([fold.rows.map((r) => [r.who, r.verb, r.practice]), fold.when], [[["Ash", "bought", true], ["Tuck", "sold", true], ["Tuck", "bought", true]], "3 min ago"]);
  });

  it("names two and counts the others, and counts every trade that one row stands for", () => {
    const words = (...of: FeedRow[]) => said(news([bought("Wren", 1), ...of]).rows[1]!);
    assert.equal(words(practised("Tuck", 2), practised("Ash", 3), practised("Hob", 4), practised("Fen", 5), practised("Tuck", 6), practised("Tuck", 7)), "Practice: Tuck, Ash and 2 more, 6 buys");
    assert.equal(words(practised("Tuck", 2), practised("Ash", 3), practised("Hob", 4)), "Practice: Tuck, Ash and Hob, 3 buys");
    assert.equal(words(practised("Tuck", 2, { said: 3 })), "Practice: Tuck, 3 buys");
    assert.equal(words(trade("Tuck", 2, "rejected", { paper: true }, "daily-cap"), practised("Tuck", 3)), "Practice: Tuck, 1 buy, 1 try");
  });

  it("is told by the trade itself, whatever its agent does today", () => {
    const page = news([practised("Tuck", 1, { paper: false }), bought("Wren", 2, { paper: true })]);
    assert.deepEqual(lines(page), ["Practice: Tuck, 1 buy", "Wren bought NVDA"]);
    assert.deepEqual([(page.rows[1] as NewsRow).practice, (page.rows[1] as NewsRow).people[0]!.practice], [false, true]);
    assert.deepEqual(lines(news([practised("Tuck", 1, { paper: false }), bought("Wren", 2, { paper: true })], { show: "real" })), ["Wren bought NVDA"]);
  });

  it("the newest five lie open under one line when there is nothing else", () => {
    const page = news([1, 2, 3, 4, 5, 6, 7].map((min) => practised("Tuck", min)));
    assert.equal(page.words, "These are practice trades. No real money moved.");
    assert.deepEqual(lines(page), [...Array(5).fill("Tuck bought NVDA"), "Practice: Tuck, 2 buys"]);
    assert.ok(page.rows.slice(0, 5).every((r) => r.kind === "trade" && r.practice));
    assert.equal(news([post("Tuck", 1)]).words, "", "a thought is no trade");
  });

  it("stays the same fold when something new comes in on top", () => {
    const old = [practised("Tuck", 2), bought("Wren", 3), practised("Ash", 4)];
    const ids = (n: News) => n.rows.filter((r) => r.kind === "practice").map((r) => r.id);
    const before = ids(news(old));
    assert.equal(new Set(before).size, 2);
    assert.deepEqual(ids(news([bought("Hob", 1), ...old])), before);
  });
});

describe("what the news shows", () => {
  const day = () => [bought("Wren", 1), practised("Tuck", 2), post("Ash", 3, { post: "I am not with @Wren on this." }), waits("Reed", 4), trade("Hob", 5, "submitted"), trade("Fen", 6, "rejected", {}, "daily-cap")];

  it("everything, trades, ideas, waiting, mentions, only real money", () => {
    const shown = Object.fromEntries(SHOWS.map((show) => [SHOW_WORDS[show], lines(news(day(), { show }))]));
    assert.deepEqual(shown, {
      everything: ["Wren bought NVDA", "Practice: Tuck, 1 buy", "Ash wrote", "Reed is waiting on NVDA", "Hob is buying NVDA", "Fen tried to buy NVDA"],
      trades: ["Wren bought NVDA", "Practice: Tuck, 1 buy", "Hob is buying NVDA"],
      ideas: ["Ash wrote"],
      waiting: ["Reed is waiting on NVDA"],
      mentions: ["Ash wrote"],
      "only real money": ["Wren bought NVDA", "Hob is buying NVDA"],
    });
  });

  it("the most liked first; one of them that was practice does not lie folded, and unread likes order nothing", () => {
    const posts = [bought("Wren", 1, { postId: "a" }), practised("Tuck", 2, { postId: "b" }), practised("Ash", 3, { postId: "c" })];
    const counts = { b: 4, a: 1 };
    assert.deepEqual(lines(news(posts, { order: "liked", likes: likesOf({ counts }) })), ["Tuck bought NVDA", "Wren bought NVDA", "Practice: Ash, 1 buy"]);
    // The reader's own new like is in the counts even when nobody could read the others.
    const blind = news(posts, { order: "liked", likes: likesOf({ counts: { b: 1 }, read: false }) });
    assert.deepEqual([lines(blind)[0], blind.words], ["Wren bought NVDA", "We cannot read the likes right now, so the newest come first."]);
  });

  it("a like has a number only when it was read, and the reader's own only when that was", () => {
    const like = (over: Partial<LikesView> | null) => { const n = news([bought("Wren", 1, { postId: "a" })], { likes: over && likesOf(over) }); return [(n.rows[0] as NewsRow).like, n.likeWords]; };
    assert.deepEqual(like({ counts: { a: 4 }, mine: new Set(["a"]) }), [{ postId: "a", count: 4, mine: true }, ""]);
    assert.deepEqual(like({ onLike: null }), [{ postId: "a", count: 0, mine: false }, "Connect to like."]);
    assert.deepEqual(like({ read: false, mineRead: false, onLike: null }), [{ postId: "a", count: null, mine: null }, "Likes could not be loaded just now."]);
    assert.deepEqual(like(null), [null, ""], "nobody can like on this server");
    assert.equal(row(bought("Wren", 1, { postId: null })).like, null);
  });
});

describe("when the news has nothing to show", () => {
  const empty = (theses: FeedRow[], over: Partial<NewsInput> = {}) => { const n = news(theses, over); return [n.state, n.words, n.instead]; };

  it("tells not read, refused and a quiet day apart", () => {
    assert.deepEqual(empty([], { read: "unread" }), ["unread", "Looking up…", null]);
    assert.deepEqual(empty([], { read: "unreadable" }), ["refused", "We cannot read what they did right now. That is our trouble. It does not mean that nobody did anything.", null]);
    assert.deepEqual(empty([]), ["quiet", "Nobody has posted anything in the last 24 hours.", null]);
    assert.deepEqual(empty([], { show: "real" }), ["quiet", "Nobody has posted anything in the last 24 hours.", null]);
  });

  it("says that only the filter has nothing, and offers what there is", () => {
    assert.deepEqual(empty([practised("Tuck", 1)], { show: "real" }), ["filtered", "Nobody has posted a real trade in the last 24 hours.", { words: "Show practice too", show: "trades" }]);
    assert.deepEqual(empty([post("Tuck", 1)], { show: "real" }), ["filtered", "Nobody has posted a real trade in the last 24 hours.", { words: "Show everything", show: "everything" }]);
    assert.deepEqual(empty([post("Tuck", 1)], { show: "waiting" }), ["filtered", "Nobody has said in the last 24 hours that they are waiting.", { words: "Show everything", show: "everything" }]);
  });

  it("claims a day without trades only when every trade of the day reached us", () => {
    for (const tradesComplete of [false, undefined]) {
      for (const show of ["trades", "real"] as const) assert.deepEqual(empty([post("Tuck", 1)], { show, tradesComplete }).slice(0, 2), ["refused", "We could not read every trade of the last 24 hours."]);
      assert.equal(empty([], { tradesComplete })[0], "refused");
      assert.equal(empty([bought("Tuck", 1)], { show: "ideas", tradesComplete })[0], "filtered");
    }
  });
});
