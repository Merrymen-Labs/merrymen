/** What the first visit may never say, and how it says the rest. */
import assert from "node:assert/strict";
import test from "node:test";
import { ASK } from "./ask/words";
import { FIRST } from "./words";

/** What the pages say, and what they answer when they are asked. */
const all = [...Object.entries(FIRST), ...Object.entries(ASK).map(([k, w]) => [`ask:${k}`, w])] as [string, string][], each = (f: (words: string, key: string) => void) => { for (const [k, w] of all) f(w, k); };

test("nothing is promised, and nothing is dressed up", () => each((w, k) => {
  assert.doesNotMatch(w, /24\/7|never sleeps?|while you sleep|guarantee|risk.?free|\bsmart\b|beats? the market|passive income|on autopilot|you(?:'ll| will) (?:make|earn)|market cap|\bAPY\b|to the moon/i, k);
  assert.doesNotMatch(w, /hard on-chain|trustless|never have to trust|we'll email you|instant(?:ly)? renew|free renew/i, k);
  if (k !== "kSaved" && !k.startsWith("ask:q")) assert.doesNotMatch(w, /\bsafe(?:ly|ty)?\b|\bsecure(?:ly)?\b/i, `${k}: only a person says that their key is kept somewhere safe, or asks whether it is safe`);
}));
test("no practice is offered, on any page", () => each((w, k) => assert.doesNotMatch(w, /practi[cs]e|\bpaper\b|simulat|pretend|demo\b/i, k)));
test("what others do is theirs: nobody is told to follow or to copy", () => each((w, k) => assert.doesNotMatch(w, /\bfollow (?:their|its|this|them)\b|\bcopy (?:their|its|this|them) (?:trade|buy)|group chat|just like (?:them|this one)/i, k)));
test("people are \"you\", an agent has a name, and nobody is a he or a she", () => each((w, k) => assert.doesNotMatch(w, /\b(?:he|she|him|his|her|hers|himself|herself)\b/i, k)));
test("no words of the trade that a friend would have to look up", () => each((w, k) => {
  // Relay's own page has the word, so somebody may ask what it means. The answer does without it.
  if (k !== "ask:qSlip") assert.doesNotMatch(w, /\b(?:gas|slippage|basis points|bps|epoch|session key|smart account|bundler|paymaster|nonce|calldata|signer|EOA)\b/i, k);
  assert.doesNotMatch(w, /\b(?:thee|thou|ye|sire|m'lord)\b/i, k);
}));
test("no long dash, and every sentence that asks for money says that it can be lost", () => {
  each((w, k) => assert.doesNotMatch(w, /—|--/, k));
  for (const k of ["vTerms", "yLose", "yLoseList"] as const) assert.match(FIRST[k], /lose|lost/i, k);
  assert.match(ASK.aLose, /Everything you put in can be gone/); for (const k of ["bLose", "bReal", "bWhose", "bHelp"] as const) assert.match(ASK[k], /lose|lost/i, k);
});
test("whoever says yes has read everything that the old consent said, and in words a friend knows", () => {
  // "Permission to make real-money trades": the bow names it, the first line says that nobody is asked before a trade, and with which numbers.
  assert.match(FIRST.yBow, /^Let \{name\} trade real money$/); assert.match(FIRST.yMay, /may buy and sell \{alone\}: up to \{usd\} at once, \{day\} a day, until \{date\}\.$/); assert.equal(FIRST.yMayWord, "by itself");
  // "Money in the account and Merrymen to have opened real trading", whatever is so today.
  for (const k of ["yStart", "yStartUnread", "yStartHeld", "yStartSells"] as const) { assert.match(FIRST[k], /\bmoney\b/, k); assert.match(FIRST[k], /Merrymen|new agents/, k); assert.match(FIRST[k], /^It can't (?:start|buy)/, k); }
  // "Can lose all their value", in a line of its own, for both ways.
  for (const k of ["yLose", "yLoseList"] as const) assert.match(FIRST[k], /can lose all (?:their|its) value, and then the money is gone\.$/, k);
  // "Every entry needs an AI review and must pass your limits": why the first line may say so, one touch away.
  assert.match(FIRST.yMayWhy, /An AI has to say yes to every buy/); assert.doesNotMatch(FIRST.yMayWhyList, /\bAI\b/); for (const k of ["yMayWhy", "yMayWhyList"] as const) { assert.match(FIRST[k], /won't ask you before a trade/, k); assert.match(FIRST[k], /You can stop it yourself on any page\./, k); }
  for (const k of Object.keys(FIRST).filter((x) => /^[yf]/.test(x)) as (keyof typeof FIRST)[]) assert.doesNotMatch(FIRST[k], /hosted app|\binstall|\bworker\b/i, k);
  assert.equal(FIRST.kTick, "I understand that nobody can get this money back for me"); assert.match(FIRST.kHead, /only key/); assert.match(FIRST.kWhy, /If you lose it, nobody can get the money back\. Not even us\./);
  assert.equal(FIRST.yXKey, "Approve the wallet prompts to finish. Your signing wallet keeps ownership; keep access to your sign-in account.");
});
test("what the software counts and what the account refuses are not mixed up", () => {
  assert.equal(FIRST.yWho, "The account itself refuses a buy over {usd}, and everything after {date}. Our software counts the day, the operations and the {fall}%."); assert.doesNotMatch(FIRST.yMay + FIRST.yMayWhy + FIRST.yMayWhyList + FIRST.yDay, /account|software/);
});
