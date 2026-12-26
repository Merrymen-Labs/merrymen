/** What these four hills may never say, and that nothing is translated which nobody says. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { HILLS } from "./words";

const all = Object.entries(HILLS) as [string, string][], here = path.dirname(fileURLToPath(import.meta.url));

/** SPEC part 8: words that promise too much, that are not true, or that nobody says. */
const NEVER = [/24\/7/, /never sleeps?/i, /while you sleep/i, /guarantee/i, /\bsafe\b/i, /risk.?free/i, /\bsmart\b/i, /beats? the market/i, /you(?:'ll| will) make/i, /hard on-chain/i, /never have to trust/i, /e-?mail you/i, /market cap/i, /\bheld by\b/i, /last four/i, /replying to/i, /overt[oa]ok/i, /\bfollow/i, /group chat/i, /\bepoch\b|\bslot\b|\blegs?\b/i, /\b(?:thee|thou|ye|sire)\b/i, /\b(?:slippage|basis points|bps|session key|calldata|allowlist|bonding)\b/i, /—|--/];
test("no word here is one we promised not to say", () => { for (const [key, words] of all) for (const no of NEVER) assert.ok(!no.test(words), `${key}: "${words}" has ${no}`); });
test("nobody is a he or a she, and an agent speaks for itself", () => { for (const [key, words] of all) assert.doesNotMatch(words, /\b(?:he|she|him|his|her|hers)\b/i, key); });
test("an order that was turned back has not failed, and what nobody saw on the chain is not done", () => {
  for (const [key, words] of all) assert.doesNotMatch(words, /\bfail(?:ed|s)?\b/i, key);
  assert.deepEqual(all.filter(([, words]) => /\bdone\b/i.test(words)).map(([key]) => key), ["show", "done"], "the word that picks what has landed, and the sentence it stands in"); assert.doesNotMatch(HILLS.sent + HILLS.onIts + HILLS.unknown, /bought|sold/i);
});
test("a rule only tries: it is never said that something will be sold", () => { for (const [key, words] of all) if (/^rule/.test(key)) assert.doesNotMatch(words, /\bI (?:will )?sell (?:it|all)\b|\bis sold\b|\bwill be sold\b/i, key); });
test("a coin that was said yes to may not be traded before the owner has signed, and the signature's price stands beside it", () => {
  assert.match(HILLS.cant, /can't trade .* until you sign/); assert.match(HILLS.addedCant, /can't trade .* until you sign/); assert.match(HILLS.signWhy, /ends my old permission .* costs a small network fee/); assert.match(HILLS.foundWhy, /sign once, and I can/);
});
test("every one of them is said somewhere", () => {
  const files = [...readdirSync(here).filter((f) => /\.tsx?$/.test(f) && !/test|^words/.test(f)).map((f) => path.join(here, f)), path.join(here, "../../market/mine.tsx")], text = files.map((f) => readFileSync(f, "utf8")).join("\n");
  assert.deepEqual(all.filter(([key]) => !text.includes(`"${key}"`)).map(([key]) => key), []);
});
