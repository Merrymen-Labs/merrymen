/**
 * What Home says, as plain sentences: the big number and what kind of number it is, one trade, the stepping stones, and
 * what he says aloud. No page, no chain. The rule behind most of it: nothing is made up where nothing was read, and
 * practice is never one figure with money.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { amount } from "../../logic/amount";
import type { MoreOrLess, OwnerFeed, OwnerTrade } from "../../logic/owner-feed";
import { REFUSED } from "../../logic/refusals";
import type { Item } from "../../logic/show";
import { sayOf } from "../../words";
import { SHOW } from "../../words-show";
import { linesOf, short, whenWords } from "./lines";
import { told } from "./said";
import { stepsOf, stoodOn } from "./steps";
import { HOME } from "./words";
import { worthOf, type WorthFacts } from "./worth";

const NOW = new Date(2026, 11, 25, 14, 0, 0).getTime(), MIN = 60_000, DAY = 86_400_000;
const feed = (equityUsdg: number | null, atMs: number | null): OwnerFeed => ({ measured: equityUsdg === null ? null : { equityUsdg, atMs } }) as unknown as OwnerFeed;
const facts = (o: Partial<WorthFacts> = {}): WorthFacts => ({ kind: "quiet", equity: 21.4, simulated: false, realCash: 11.4, paperLabel: "Practice money", feed: feed(20, NOW - DAY), moved: { usdg: 3.1, way: "more" } as unknown as MoreOrLess, stopped: null, ...o });
const trade = (o: Partial<OwnerTrade> = {}): OwnerTrade => ({ key: "1:landed", id: 1, kind: "swap", op: "trade", side: "buy", status: "landed", outcome: "landed", rule: null, label: null, remedy: null, token: "0xpepe", symbol: "PEPE", name: null, sizeUsdg: 5, cashUsdg: 5, realizedUsdg: null, realizedVouched: false, reason: "Volume came back.", atMs: NOW - MIN, ...o }) as unknown as OwnerTrade;
const lines = linesOf(sayOf(HOME), sayOf(REFUSED), sayOf(SHOW)), item = (kind: Item["kind"], o: Partial<Item> = {}): Item => ({ key: "k", kind, ...o }) as Item;

test("the big number is his worth, with what it moved since the money came in", () => {
  assert.deepEqual(worthOf(facts()), { usd: 21.4, under: { kind: "moved", way: "more", usd: 3.1 } });
  assert.deepEqual(worthOf(facts({ moved: { usdg: -2, way: "less" } as unknown as MoreOrLess })), { usd: 21.4, under: { kind: "moved", way: "less", usd: 2 } });
  assert.deepEqual(worthOf(facts({ sent: 4 })), { usd: 17.4, under: { kind: "moved", way: "more", usd: 3.1 } }, "what they took out is off the worth, and changes no result");
  assert.deepEqual(worthOf(facts({ moved: { usdg: null, why: "unread" } as unknown as MoreOrLess })), { usd: 21.4, under: { kind: "hold" } });
});
test("practice money is never the big number: that one is the real cash, or a dash", () => {
  assert.deepEqual(worthOf(facts({ simulated: true, equity: 1000, realCash: 0 })), { usd: 0, under: { kind: "practice", label: "Practice money", paper: 1000 } });
  assert.deepEqual(worthOf(facts({ simulated: true, equity: 1000, realCash: null })), { usd: null, under: { kind: "practice", label: "Practice money", paper: 1000 } });
});
test("a number nobody can read now is the last one that was written down, with its day, and never a zero", () => {
  const held = worthOf(facts({ kind: "check", simulated: true, equity: 1000 }))!.under; assert.equal(held?.kind === "recorded" && held.paper, true, "practice says so while its books are counted");
  assert.deepEqual(worthOf(facts({ kind: "unread", equity: null })), { usd: 20, under: { kind: "recorded", atMs: NOW - DAY, paper: false } });
  assert.deepEqual(worthOf(facts({ kind: "unread", equity: null, feed: feed(null, null), realCash: 11.4 })), { usd: 11.4, under: { kind: "cash" } });
  assert.deepEqual(worthOf(facts({ kind: "unread", equity: null, feed: null, realCash: null })), { usd: null, under: { kind: "recorded", atMs: null, paper: false } });
  assert.equal(worthOf(facts({ kind: "unreached", equity: null })), null);
});
test("nor is it one of now while nobody counts: silent, or out of its permission, it carries its time", () => {
  for (const kind of ["silent", "ended"] as const) {
    assert.deepEqual(worthOf(facts({ kind })), { usd: 20, under: { kind: "recorded", atMs: NOW - DAY, paper: false } }, "no “more than you put in” beside it, which would be of now");
    assert.deepEqual(worthOf(facts({ kind, feed: feed(null, null) })), { usd: 21.4, under: { kind: "moved", way: "more", usd: 3.1 } }, "where nothing was written down what is known stands there");
    assert.deepEqual(worthOf(facts({ kind, simulated: true, equity: 1000 })), { usd: 11.4, under: { kind: "practice", label: "Practice money", paper: 1000 } });
  }
});
test("while the books are checked no figure of today stands there", () => assert.deepEqual(worthOf(facts({ kind: "check", equity: 99 })), { usd: 20, under: { kind: "recorded", atMs: NOW - DAY, paper: false } }));
test("somebody who only looks, and somebody still being read, get no number", () => { assert.equal(worthOf(facts({ kind: "visitor" })), null); assert.equal(worthOf(facts({ kind: "reading", equity: null })), null); assert.deepEqual(worthOf(facts({ kind: "reading" })), { usd: 21.4, under: null }); });
test("a stopped agent shows its own last count, with its date in seconds turned to a day, and says when that was practice", () => {
  assert.deepEqual(worthOf(facts({ kind: "stopped", stopped: { equityUsdg: 7, equityAt: NOW / 1000, book: "live" } })), { usd: 7, under: { kind: "recorded", atMs: NOW, paper: false } });
  assert.deepEqual(worthOf(facts({ kind: "stopped", stopped: { equityUsdg: 7, equityAt: NOW / 1000, book: "live", held: true } })), { usd: 7, under: { kind: "recorded", atMs: NOW, paper: false, held: true } }, "and when that count still waited to be checked");
  assert.deepEqual(worthOf(facts({ kind: "stopped", stopped: { equityUsdg: 1000, equityAt: null, book: "paper" } })), { usd: 1000, under: { kind: "recorded", atMs: null, paper: true } });
  assert.deepEqual(worthOf(facts({ kind: "stopped", stopped: { equityUsdg: null, equityAt: 5, book: null } })), { usd: null, under: { kind: "recorded", atMs: null, paper: false } });
  assert.equal(worthOf(facts({ kind: "stopped", stopped: null })), null);
});

test("money in a sentence keeps its cents only where they say something", () => {
  assert.deepEqual([5, 6.1, 1284.4, 0, -3.5, 2.999].map(amount), ["$5", "$6.10", "$1,284", "$0", "-$3.50", "$3"]);
  assert.match(amount(0.0042), /^\$0\.0042/); assert.doesNotMatch(amount(null), /0/); assert.doesNotMatch(amount(Number.NaN), /NaN|0/);
});

test("a sale says what it made only where the cost is proven", () => {
  assert.deepEqual(told(trade({ side: "sell", realizedUsdg: 1.2, realizedVouched: true })).made, { key: "cost", way: "more", usd: 1.2 });
  assert.deepEqual(told(trade({ side: "sell", realizedUsdg: -1.2, realizedVouched: true })).made, { key: "cost", way: "less", usd: 1.2 });
  assert.deepEqual(told(trade({ side: "sell", realizedUsdg: 0.001, realizedVouched: true })).made, { key: "costEven" });
  assert.deepEqual(told(trade({ side: "sell", realizedUsdg: 1.2, realizedVouched: false })).made, { key: "costUnknown" });
  assert.deepEqual(told(trade({ side: "sell", realizedUsdg: null, realizedVouched: true })).made, { key: "costUnknown" });
  assert.equal(told(trade()).made, null);
});
test("what never happened is never told as a trade, and carries no reason that sounds like one", () => {
  for (const [outcome, head] of [["reverted", "failed"], ["dropped", "dropped"], ["pending", "sentOff"], ["unknown", "notKnown"]] as const) { const t = told(trade({ outcome })); assert.equal(t.head, head); assert.equal(t.reason, null); }
  const no = told(trade({ outcome: "refused", rule: "daily-cap" })); assert.deepEqual([no.head, no.rule, no.reason, no.refused], ["triedBuy", "daily-cap", null, true]);
  // Which way it went is not always on record. Then nobody says "bought".
  assert.deepEqual([told(trade({ side: null })).head, told(trade({ side: null, outcome: "paper" })).head, told(trade({ side: null, outcome: "refused" })).head], ["traded", "tradedP", "tried"]);
  assert.equal(told(trade({ outcome: "unknown" })).why, null, "an outcome nobody knows is not waiting on the chain");
  assert.equal(told(trade({ outcome: "refused", side: "sell" })).head, "triedSell");
  assert.equal(told(trade({ outcome: "paper" })).head, "boughtP"); assert.equal(told(trade({ outcome: "paper", side: "sell" })).head, "soldP");
  assert.equal(told(trade({ reason: null })).why, "noReason");
});

test("the time of a thing, in words", () => {
  const say = sayOf(HOME), at = (ms: number | null) => whenWords(ms, NOW, say);
  assert.equal(at(NOW - 2 * MIN), "just now"); assert.match(at(NOW - 30 * MIN), /^at /); assert.match(at(NOW - DAY), /^yesterday/i); assert.match(at(NOW - 9 * DAY), /^on /); assert.equal(at(null), "some time ago");
  assert.equal(short("AVERYLONGNAMEINDEED"), "AVERYLONGNAME…"); assert.equal(short("PEPE"), "PEPE");
});
test("aloud he says one whole sentence, with amount, coin, time and reason", () => {
  assert.equal(lines.aloud(item("buy", { trade: trade() }), NOW), "Bought $5 of PEPE just now. Volume came back.");
  assert.equal(lines.aloud(item("buy", { trade: trade(), first: true }), NOW), "My first. $5 of PEPE. It can fall as well as rise. Volume came back.");
  assert.equal(lines.aloud(item("sell", { trade: trade({ side: "sell", cashUsdg: 6.1, realizedUsdg: 1.2, realizedVouched: true, reason: null }) }), NOW), "Sold $6.10 of PEPE just now. That is $1.20 more than it cost, before the network fee.");
  assert.match(lines.aloud(item("buy", { trade: trade({ outcome: "paper" }), practice: true }), NOW), /^Practice: bought /);
  assert.equal(lines.aloud(item("refused", { trade: trade({ outcome: "refused", rule: "no-such-rule-anywhere" }) }), NOW), "Tried to buy PEPE. It was turned back. No reason was recorded.");
  assert.doesNotMatch(lines.aloud(item("refused", { trade: trade({ outcome: "refused", rule: "daily-cap" }) }), NOW), /daily-cap/);
  assert.equal(lines.aloud(item("moneyIn", { usd: 25 }), NOW), "$25 came in. That's money in, not profit.");
  assert.equal(lines.aloud(item("stopped"), NOW), "Stopped. I buy nothing and sell nothing.");
});
test("somebody who answered is read out with the line that was really said, and what it answers stands beside it", () => {
  const answer = { id: 1, atMs: NOW - MIN, by: { slug: "john", name: "Little John" }, line: "I sold mine an hour ago.", to: "agent", said: "I still hold some.", practice: false } as Item["answer"];
  assert.equal(lines.aloud(item("said", { answer }), NOW), "Little John answered me just now. I sold mine an hour ago.");
  assert.deepEqual(lines.own(item("said", { answer }), NOW), { head: "Little John answered me just now.", under: "I had said: “I still hold some.”" });
  assert.match(lines.own(item("said", { answer: { ...answer!, to: "owner", practice: true } }), NOW)!.head, /answered you/); assert.match(lines.own(item("said", { answer: { ...answer!, to: "owner", practice: true } }), NOW)!.under!, /practice trade\.$/);
});
test("the tag of a peek says what happened and nothing it cannot know", () => {
  assert.equal(lines.tag(item("buy", { trade: trade() })), "Bought $5 of PEPE"); assert.equal(lines.tag(item("buy", { trade: trade({ outcome: "paper" }), practice: true })), "Practice: bought $5 of PEPE");
  assert.equal(lines.tag(item("refused", { trade: trade({ outcome: "refused" }) })), "Turned back: PEPE"); assert.equal(lines.tag(item("expiring", { days: 1 })), "My permission ends tomorrow");
  assert.equal(lines.tag(item("buy", { trade: trade({ symbol: null, name: null, sizeUsdg: null, cashUsdg: null }) })), "Bought a coin");
});

const status = (o: object = {}) => ({ exists: true, grant: { grantedAt: 100 }, balances: { ethWei: "1", cashUsdg: "0", vaultUsdg: "0" }, workerAliveAt: 200, gasSponsored: false, ...o }) as unknown as Parameters<typeof stepsOf>[0]["status"], auto = (state: string, rule: string | null = null) => ({ state, rule }) as unknown as Parameters<typeof stepsOf>[0]["autonomy"];
test("the stones stand under a first start only, and he stands on the first one that is missing", () => {
  const s = stepsOf({ kind: "no-money", status: status(), autonomy: auto("live"), tradedBefore: false })!;
  assert.deepEqual(s.map((x) => [x.id, x.state]), [["permission", "done"], ["dollars", "missing"], ["ether", "done"], ["open", "done"], ["look", "done"]]); assert.equal(stoodOn(s), "dollars");
  assert.equal(stepsOf({ kind: "no-money", status: status(), autonomy: auto("live"), tradedBefore: true }), null); assert.equal(stepsOf({ kind: "bought", status: status(), autonomy: auto("live"), tradedBefore: false }), null);
  assert.equal(stepsOf({ kind: "never", status: status({ exists: false }), autonomy: auto("live"), tradedBefore: false }), null);
});
test("what nobody read is not called missing, and where Merrymen pays the fee no ETH is asked for", () => {
  const s = stepsOf({ kind: "picked", status: status({ balances: null, workerAliveAt: null, gasSponsored: true }), autonomy: auto("idle", "not-armed"), tradedBefore: false })!;
  assert.deepEqual(s.map((x) => [x.id, x.state]), [["permission", "done"], ["dollars", "unknown"], ["open", "unknown"], ["look", "unknown"]]); assert.equal(stoodOn(s), "dollars");
  const held = stepsOf({ kind: "held", status: status({ balances: { ethWei: "1", cashUsdg: "5000000" } }), autonomy: auto("idle", "rollout-hold"), tradedBefore: false })!; assert.equal(stoodOn(held), "open");
});
