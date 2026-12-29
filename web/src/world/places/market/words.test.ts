import assert from "node:assert/strict";
import test from "node:test";
import { MARKET } from "./words";
import { BOTH } from "./words-both";
import { COIN } from "./words-coin";
import { FIND } from "./words-find";
import { SCOUT } from "./words-scout";

const ALL: [string, string, string][] = Object.entries({ MARKET, BOTH, COIN, FIND, SCOUT }).flatMap(([of, words]) => Object.entries(words).map(([key, said]): [string, string, string] => [of, key, said]));
/** SPEC part 8: words that promise too much, that are not true, or that nobody says. */
const NEVER = [/24\/7/, /never sleeps/i, /while you sleep/i, /guarantee/i, /\bsafe\b/i, /risk-?free/i, /\bsmart\b/i, /beats? the market/i, /you will make/i, /hard on-chain/i, /never have to trust/i, /e-?mail you/i, /market cap/i, /\bheld by\b/i, /\bfailed\b/i, /\bdone\b/i, /last four/i, /replying to/i, /overt[oa]ok/i, /\bfollow/i, /\bcopy(ing)? (their|this|the) trade/i, /group chat/i, /\bepoch\b/i, /\bslot\b/i, /\blegs?\b/i, /\bthee\b|\bye\b|\bsire\b/i, /—/];
test("no word of the market is one we promised not to say", () => { for (const [of, key, said] of ALL) for (const no of NEVER) assert.ok(!no.test(said), `${of}.${key}: "${said}" has ${no}`); });
test("a button that asks an agent never says that it buys", () => { for (const [of, key, said] of ALL) assert.ok(!/^buy\b/i.test(said), `${of}.${key}: "${said}"`); });
test("whoever reads for coins is shut out with a reason, and holding is never sold as a gain", () => { for (const [key, said] of Object.entries(SCOUT)) assert.ok(!/\b(price|earn|gain|profit|return|worth|buyback|burn)s?\b/i.test(said) || key === "noIndex", `SCOUT.${key}: "${said}"`); });
test("what we counted is told with its numbers and its days, and nothing in it sounds as if a coin were fine", () => {
  const said = [BOTH.countedNew, BOTH.countedHand]; for (const [i, has] of [["45", "90"], ["97"]].entries()) for (const n of has) assert.match(said[i]!, new RegExp(`\\b${n}\\b.*(lost|minutes|day|hours)`));
  for (const w of said) { assert.match(w, /\blost\b/); assert.doesNotMatch(w, /\b(only|just|fine|good|better|calm|survived|kept)\b/i); } assert.match(BOTH.countedHow, /Our own count, 1 to 21 September 2026\.$/);
});
