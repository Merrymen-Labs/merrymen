/** What the first visit may never say, and how it says the rest. */
import assert from "node:assert/strict";
import test from "node:test";
import { FIRST } from "./words";

const all = Object.entries(FIRST) as [string, string][], each = (f: (words: string, key: string) => void) => { for (const [k, w] of all) f(w, k); };

test("nothing is promised, and nothing is dressed up", () => each((w, k) => {
  assert.doesNotMatch(w, /24\/7|never sleeps?|while you sleep|guarantee|risk.?free|\bsmart\b|beats? the market|passive income|on autopilot|you(?:'ll| will) (?:make|earn)|market cap|\bAPY\b|to the moon/i, k);
  assert.doesNotMatch(w, /hard on-chain|trustless|never have to trust|we'll email you|instant(?:ly)? renew|free renew/i, k);
  if (k !== "kSaved") assert.doesNotMatch(w, /\bsafe(?:ly|ty)?\b|\bsecure(?:ly)?\b/i, `${k}: only a person can say that their key is kept somewhere safe`);
}));
test("no practice is offered, on any page", () => each((w, k) => assert.doesNotMatch(w, /practi[cs]e|\bpaper\b|simulat|pretend|demo\b/i, k)));
test("what others do is theirs: nobody is told to follow or to copy", () => each((w, k) => assert.doesNotMatch(w, /\bfollow (?:their|its|this|them)\b|\bcopy (?:their|its|this|them) (?:trade|buy)|group chat|just like (?:them|this one)/i, k)));
test("people are \"you\", an agent has a name, and nobody is a he or a she", () => each((w, k) => assert.doesNotMatch(w, /\b(?:he|she|him|his|her|hers|himself|herself)\b/i, k)));
test("no words of the trade that a friend would have to look up", () => each((w, k) => {
  assert.doesNotMatch(w, /\b(?:gas|slippage|basis points|bps|epoch|session key|smart account|bundler|paymaster|nonce|calldata|signer|EOA)\b/i, k);
  assert.doesNotMatch(w, /\b(?:thee|thou|ye|sire|m'lord)\b/i, k);
}));
test("no long dash, and every sentence that asks for money says that it can be lost", () => {
  each((w, k) => assert.doesNotMatch(w, /—|--/, k));
  for (const k of ["vTerms", "yReal", "yListReal", "bNoWhy"] as const) assert.match(FIRST[k], /lose|lost/i, k);
});
test("the consent of the old page stands word for word, only the name is new", () => {
  assert.equal(FIRST.yReal.replaceAll("{name}", "him"), "Going live gives him permission to make real-money trades. They also need money in the account and, on the hosted app, Merrymen to have opened real trading for him. Every entry needs an AI review and must pass your limits. Memecoins can lose all their value.");
  assert.equal(FIRST.kExact, "I understand: if I lose access to my sign-in account, merrymen cannot recover these funds for me.");
  assert.equal(FIRST.yXKey, "Approve the wallet prompts to finish. Your signing wallet keeps ownership; keep access to your sign-in account.");
  assert.equal(FIRST.bWarn, "Send USDG on Robinhood Chain, and only there. This address on any other network is not your agent: funds sent there are stuck, and no re-sign moves them back.");
});
test("what the software counts and what the account refuses are not mixed up", () => {
  assert.match(FIRST.yBuyWhy, /account itself says no/); assert.match(FIRST.ySoft, /software counts/); assert.doesNotMatch(FIRST.yDay + FIRST.yFall, /account itself/);
});
