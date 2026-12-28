import assert from "node:assert/strict";
import test from "node:test";
import { AGENTS, YARD } from "./words";
import { RECORD } from "./words-record";

const yard = Object.entries(YARD) as [string, string][], all = [...(Object.entries(AGENTS) as [string, string][]), ...yard.map(([k, w]): [string, string] => [`yard.${k}`, w])], record = Object.entries(RECORD) as [string, string][];
/** What this app may not say, and what it must not call things (part 8 of the plan). */
const NEVER: [RegExp, string][] = [
  [/24\s*\/\s*7|never sleeps|while you sleep/i, "nobody watches all the time"], [/guarantee|risk[- ]free|\bsafe\b|\bsmart\b|beats? the market|you will make/i, "no promises about money"], [/on-?chain limits|have to trust/i, "no promises about the chain"], [/e-?mail you/i, "nobody writes mails"],
  [/market cap|held by|last four letters|replying to|overtook|\bepoch\b|\bslot\b|\blegs?\b/i, "not known, or not a word for people"], [/\bfollow(s|ed|ing|ers?)?\b/i, "listening is not following"], [/\bthee\b|\bye\b|\bsire\b/i, "nobody talks like that"], [/\b(he|she|him|her|his)\b/i, "nobody here is he or she"], [/—/, "no long dashes"], [/failed/i, "nothing failed when it was turned away"],
];
test("no word of this place says what it may not", () => { for (const [key, words] of [...all, ...record.map(([k, w]): [string, string] => [`record.${k}`, w])]) for (const [no, why] of NEVER) assert.doesNotMatch(words, no, `${key}: ${why}`); });
test("nobody copies anybody: the only thing copied here is a link", () => { for (const [key, words] of all) if (/\bcop(y|ies|ied|ying)\b/i.test(words)) assert.equal(`${key}: ${words}`, "copied: The link is copied."); });
test("listening says what it does and what it cannot do, for the owner and for everybody else", () => {
  for (const k of ["listenWhat", "listenWhatYou", "listenOnWhat"] as const) assert.match(AGENTS[k], /as one more thing to weigh\.$/); assert.equal(AGENTS.listenNever, "Nothing here can make it trade."); assert.match(AGENTS.listenWhen, /next time I set out/);
});
test("a full sentence ends, and no word is left empty", () => { for (const [key, words] of [...all, ...record]) { assert.ok(words.trim() === words && words.length > 0, key); assert.doesNotMatch(words, /\s\s|[.]{2,}|\s[.,]/, key); } });
test("the yard tells how the ways stand and promises nothing, and that all of it is on paper is said in one place", () => {
  for (const [key, words] of yard) assert.doesNotMatch(words, /profitab|proven|\bprove|\bwins?\b|winner|best way|advice|should|invest|\bsoon\b|will (?:make|earn|gain|be)/i, key);
  assert.deepEqual(yard.filter(([, w]) => /\bpaper\b/i.test(w)).map(([k]) => k), ["how", "howSome"]);
  // Whatever is in the way of real money begins alike, and only the one that came through all four begins otherwise: it may ask, and somebody has to say yes.
  for (const [key, words] of yard.filter(([k]) => /^s[A-Z]/.test(k))) if (key !== "sMay") assert.match(words, /^No real money( yet)?[:.]/, key); assert.match(YARD.sMay, /may ask.*only an owner can say yes\.$/);
});
test("the record says once that its money is pretend, promises nothing, and says of every way how long luck stays in question", () => {
  for (const [key, words] of record) assert.doesNotMatch(words, /profitab|proven|\bprove|\bwins?\b|winner|best way|advice|should|invest|\bsoon\b|will (?:make|earn|gain|be)/i, key);
  assert.deepEqual(record.filter(([, w]) => /\b(paper|pretend)\b/i.test(w)).map(([k]) => k), ["pretend"]);
  for (const [k, needs] of [["patient", "40 to 50 months"], ["results", "6 years"], ["day", "18 years"]] as const) { assert.ok(RECORD[`${k}Luck`].includes(`That takes ${needs}`)); assert.equal(RECORD[`${k}Road`], needs); assert.match(RECORD[`${k}Early`], /^too early to tell/); }
});
