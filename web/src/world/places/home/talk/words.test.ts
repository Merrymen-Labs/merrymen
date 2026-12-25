/** What the talk, the yes card and the receipt may never say, and that nothing is translated which nobody says. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { HOMETALK } from "./words";

const all = Object.entries(HOMETALK) as [string, string][], here = path.dirname(fileURLToPath(import.meta.url)), parts = path.join(here, "../../../parts");
/** Lists of what people say, and never what is said to them. */
const said = all.filter(([key]) => !/^w[A-Z]/.test(key));

/** SPEC part 8: words that promise too much, that are not true, or that nobody says. */
const NEVER = [/24\/7/, /never sleeps?/i, /while you sleep/i, /guarantee/i, /\bsafe\b/i, /risk.?free/i, /\bsmart\b/i, /beats? the market/i, /you(?:'ll| will) make/i, /hard on-chain/i, /never have to trust/i, /e-?mail you/i, /market cap/i, /\bheld by\b/i, /last four/i, /replying to/i, /overt[oa]ok/i, /\bfollow/i, /group chat/i, /\bepoch\b|\bslot\b|\blegs?\b/i, /\b(?:thee|thou|ye|sire)\b/i, /\binstant(?:ly)?\b/i, /\bfree\b/i, /\beverything\b/i];
test("no word here is one we promised not to say", () => { for (const [key, words] of said) for (const no of NEVER) assert.ok(!no.test(words), `${key}: "${words}" has ${no}`); });
test("nobody is a he or a she", () => { for (const [key, words] of said) assert.doesNotMatch(words, /\b(?:he|she|him|his|her|hers)\b/i, key); });
test("an order that was turned back has not failed", () => { for (const [key, words] of said) assert.doesNotMatch(words, /\bfail(?:ed|s|ure)?\b/i, key); });
test("bought and sold are said only of what the chain has, or to say that it was not", () => {
  const says = said.filter(([, words]) => /\b(?:bought|sold|done)\b/i.test(words)).map(([key]) => key).sort();
  assert.deepEqual(says, ["bought", "boughtSome", "didBuy", "didBuySome", "didSell", "didSellSome", "notBought", "notDone", "notSold", "nothingBought", "nothingSold", "sold", "soldSome", "soldWhole", "tapEnd", "wholeMaybe", "wholeMaybeUnread", "wholeOnly"].sort());
  for (const key of ["queued", "running", "sentOff", "sentWait", "endRunning", "endWaits", "endSilent", "lostPlaced", "lostEnd"] as const) assert.doesNotMatch(HOMETALK[key], /bought|sold|done|turned back/i, key);
});
test("a new sentence has no long dash; the ones that have are the registry's own", () => { assert.deepEqual(said.filter(([, words]) => words.includes("—")).map(([key]) => key), ["fineBuy"]); });
test("every one of them is said somewhere", () => {
  const files = [here, parts, path.join(here, "..")].flatMap((dir) => readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/test|^words/.test(f)).map((f) => path.join(dir, f))), text = files.map((f) => readFileSync(f, "utf8")).join("\n");
  assert.deepEqual(all.filter(([key]) => !text.includes(`"${key}"`)).map(([key]) => key), []);
});
