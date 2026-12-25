import assert from "node:assert/strict";
import test from "node:test";
import { MARKET } from "./words";

/** SPEC part 8: words that promise too much, that are not true, or that nobody says. */
const NEVER = [/24\/7/, /never sleeps/i, /while you sleep/i, /guarantee/i, /\bsafe\b/i, /risk-?free/i, /\bsmart\b/i, /beats? the market/i, /you will make/i, /hard on-chain/i, /never have to trust/i, /e-?mail you/i, /market cap/i, /\bheld by\b/i, /\bfailed\b/i, /\bdone\b/i, /last four/i, /replying to/i, /overt[oa]ok/i, /\bfollow/i, /\bcopy(ing)? (their|this|the) trade/i, /group chat/i, /\bepoch\b/i, /\bslot\b/i, /\blegs?\b/i, /\bthee\b|\bye\b|\bsire\b/i, /—/];
test("no word of the market is one we promised not to say", () => { for (const [key, words] of Object.entries(MARKET)) for (const no of NEVER) assert.ok(!no.test(words), `${key}: "${words}" has ${no}`); });
test("a button that asks an agent never says that it buys", () => { for (const [key, words] of Object.entries(MARKET)) assert.ok(!/^buy\b/i.test(words), `${key}: "${words}"`); });
