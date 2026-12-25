/** The page where somebody plays: what it may say, that nobody needs a gesture for any toy, and when nobody plays at all. */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ToyNews } from "../../../engine/api";
import { TOYS } from "../../../engine/toys";
import { isWell, type Kind, type Sentence } from "../../../logic/sentence";
import { comesFirst, lineOf, mayPlay, WORDS, type Moment } from "./rules";
import { PLAY } from "./words";

/** SPEC part 8: words that promise too much, that are not true, or that nobody says. And what a toy never has anything to do with. */
const NEVER = [/24\/7/, /never sleeps/i, /while you sleep/i, /guarantee/i, /\bsafe\b/i, /risk-?free/i, /\bsmart\b/i, /beats? the market/i, /you will make/i, /hard on-chain/i, /never have to trust/i, /e-?mail you/i, /market cap/i, /\bheld by\b/i, /\bfailed\b/i, /\bdone\b/i, /last four/i, /replying to/i, /overt[oa]ok/i, /\bfollow/i, /\bcopy(ing)?\b/i, /group chat/i, /\bepoch\b/i, /\bslot\b/i, /\blegs?\b/i, /\bthee\b|\bye\b|\bsire\b/i, /—/];
const MONEY = [/\$/, /\bdollars?\b/i, /\bcoins?\b/i, /\bmoney\b/i, /\bprofit/i, /\bprice/i, /\bbuy/i, /\bbought\b/i, /\bsell/i, /\bsold\b/i, /\btrad/i, /\bwin(s|ner)?\b/i, /\bwon\b/i, /\bpoints?\b/i, /\bscore/i, /\breward/i, /\blevel/i, /\bstreak/i, /\bluck/i, /\d/];
test("no word on this page is one we promised not to say, none is about money, and nobody is called he or she", () => { for (const [key, words] of Object.entries(PLAY)) for (const no of [...NEVER, ...MONEY, /\b(he|she|him|her|his|hers)\b/i]) assert.ok(!no.test(words), `${key}: "${words}" has ${no}`); });
test("the page's own sentence is short, and every answer is one breath long", () => { assert.ok(PLAY.play.split(" ").length <= 6); for (const [key, words] of Object.entries(PLAY)) assert.ok(words.length <= 48, `${key} is ${words.length} letters long`); });

test("every toy has a word to tap, says something when it begins, and something when it is over", () => {
  assert.deepEqual([...WORDS].sort(), [...TOYS].sort()); for (const toy of WORDS) { assert.ok(PLAY[toy], toy); for (const is of ["on", "over"] as const) { const key = lineOf({ toy, is }); assert.ok(key && PLAY[key], `${toy} ${is}`); } } assert.equal(new Set(WORDS.map((t) => PLAY[t])).size, WORDS.length);
});
test("the big one says other things when somebody wants to lift him, and the same as anybody else for the rest", () => {
  const big = (n: Omit<ToyNews, "big">) => lineOf({ ...n, big: true }); assert.equal(big({ toy: "lift", is: "on" }), "liftBigOn"); assert.equal(big({ toy: "lift", is: "over" }), "liftBigOver"); assert.equal(big({ toy: "poke", is: "on" }), "pokeOn"); assert.equal(lineOf({ toy: "poke", is: "caught" }), "pokeCaught"); for (const is of ["tired", "no"] as const) assert.equal(lineOf({ toy: "tickle", is }), is);
});

test("who asked for less movement never hears that anybody flies or is held up in the air", () => {
  const still = (n: Omit<ToyNews, "still">) => lineOf({ ...n, still: true }); for (const toy of ["lift", "throw", "circle", "clap", "walk", "race", "acorn"] as const) for (const is of ["on", "over"] as const) assert.notEqual(still({ toy, is }), lineOf({ toy, is })); assert.equal(still({ toy: "stroke", is: "on" }), "strokeOn"); assert.equal(still({ toy: "lift", is: "on", big: true }), "liftBigOver"); assert.equal(still({ toy: "tickle", is: "tired" }), "tired");
});

const KINDS: Kind[] = ["reading", "unreached", "visitor", "check", "stopping", "stopped", "ended", "picked", "picked-late", "old", "chain", "wide", "silent", "held", "not-open", "no-executor", "switched-off", "no-money", "no-fee", "unread", "bought", "sold", "refused", "failed", "dropped", "quiet", "no-trades", "never"];
const at = (kind: Kind, o: Partial<Moment> = {}): Moment => ({ s: { kind } as Sentence, locked: false, stopping: false, acting: false, asked: false, ...o });
test("somebody plays only while all is well, or while they only look around", () => { for (const k of KINDS) assert.equal(mayPlay(at(k)), isWell({ kind: k } as Sentence) || k === "visitor", k); });
test("never beside a signature, a stop, a question that nobody answered, or something that is being shown", () => { for (const k of KINDS) for (const o of [{ locked: true }, { stopping: true }, { asked: true }, { acting: true }] as Partial<Moment>[]) assert.equal(mayPlay(at(k, o)), false, `${k} ${JSON.stringify(o)}`); });
test("whatever is wrong is named, and nothing is claimed while the page is still being read or something is being shown", () => {
  for (const k of KINDS) assert.equal(comesFirst(at(k)), !mayPlay(at(k)) && k !== "reading", k); for (const o of [{ locked: true }, { stopping: true }, { asked: true }] as Partial<Moment>[]) assert.equal(comesFirst(at("bought", o)), true); assert.equal(comesFirst(at("bought", { acting: true })), false);
});
