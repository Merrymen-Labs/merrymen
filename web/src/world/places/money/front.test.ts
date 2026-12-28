/**
 * THE FRONT OF THE MONEY PLACE, for everybody who can stand before it. Money and trust: what was not read is never a
 * nought, what is over is never shown as if it held, and the way out is always on the page.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bought, DAY, NOW, open, type Standing } from "./stand-in";

const front = async <T>(s: Standing, look: (p: Awaited<ReturnType<typeof open>>) => T | Promise<T>, at = "/money", o = {}) => { const p = await open(at, s, o); try { return await look(p); } finally { await p.done(); } };
const has = (p: { text(): string }, ...words: string[]) => { for (const w of words) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`); };
const hasNot = (p: { text(): string }, ...words: string[]) => { for (const w of words) assert.ok(!p.text().includes(w), `"${w}" is in: ${p.text()}`); };
const ended = { grant: { smartAccount: "0x7a1F2b9C4d5E6f708192A3b4C5d6E7f8091a2B3c", owner: "0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE", chainId: 4663, grantedAt: (NOW - 32 * DAY) / 1000, expiresAt: (NOW - 2 * DAY) / 1000, caps: { perTradeUsdg: 10, dailyUsdg: 50 } } };

describe("an open chest", () => {
  it("says the worth, both pockets, what the belt counted and what the wall holds", () => front({}, (p) => {
    has(p, "$21.40", "what Robin looks after", "$11.40", "Dollars", "0.0012", "ETH for fees", "$15 of $50 in the last 24 hours", "$10 at most on one buy, until 23 January", "Add money", "Take money out");
    assert.deepEqual(p.sent, [], "nothing is asked for that the app has not read already");
  }));
  it("counts what is still on its way apart from what happened", () => front({ status: { spentUsdg: 15, pendingUsdg: 10 } }, (p) => has(p, "$15 of $50 in the last 24 hours $10 more is on its way.")));
  it("at the end of the day's money it says so, when it gives, and that selling goes on", () => front({ status: { spentUsdg: 50, dayEasesAt: (NOW + 70 * 60_000) / 1000 } }, (p) => { has(p, "I've spent the day's limit.", "I can still sell."); hasNot(p, "of $50"); }));
  it("an older server says no sum: the list of trades gives at least one, and says at least", () => front({ status: { spentUsdg: null, pendingUsdg: null, opsToday: null, dayEasesAt: null }, feed: { trades: [bought(1, 5, 4 * 60_000), bought(2, null, 9 * 60_000), bought(3, 5, 2 * DAY)] } }, (p) => has(p, "At least $5 of $50 in the last 24 hours")));
  it("what could not be read is a dash and never a nought", () => front({ status: { balances: null, spentUsdg: null }, feed: null, equity: null }, (p) => { has(p, "–", "$50 at most in 24 hours"); hasNot(p, "$0", "0 ETH", "no money in here", "I can't pay the network fee"); }));
  it("is called empty only when that is known", async () => {
    const none = { ethWei: "0", cashUsdg: "0", vaultUsdg: "0" };
    await front({ status: { balances: none }, equity: 0 }, (p) => has(p, "There is no money in here yet.", "$0.00"));
    await front({ status: { balances: none }, equity: 9.1 }, (p) => hasNot(p, "There is no money in here yet."));
    await front({ status: { balances: none }, equity: null, feed: null }, (p) => hasNot(p, "There is no money in here yet."));
    await front({ status: { balances: none }, equity: null, feed: { measured: null, landed: 0 } }, (p) => has(p, "There is no money in here yet."));
    await front({ status: { balances: none }, equity: null, feed: { measured: null, landed: 2 } }, (p) => hasNot(p, "There is no money in here yet."));
  });
  it("asks for ETH only where somebody has to pay the fee", async () => {
    const dry = { ethWei: "0", cashUsdg: "11400000", vaultUsdg: "0" };
    await front({ status: { balances: dry } }, (p) => { has(p, "I can't pay the network fee without a little ETH. Dollars won't do."); assert.equal(p.find("Add a little")?.getAttribute("href"), "/deposit#ether"); });
    await front({ status: { balances: dry, gasSponsored: true } }, (p) => hasNot(p, "I can't pay the network fee"));
    await front({ rule: "live-not-enabled", status: { mode: "paper", balances: dry }, equity: 1014 }, (p) => hasNot(p, "I can't pay the network fee"));
  });
  it("where Merrymen pays the network there is one currency, and ETH only where some lies in it", async () => {
    const paid = (ethWei: string | null) => ({ status: { gasSponsored: true, balances: { ethWei, cashUsdg: "11400000", vaultUsdg: "0" } } });
    for (const none of ["0", null]) await front(paid(none), (p) => { has(p, "$11.40", "Dollars"); hasNot(p, "ETH"); });
    await front(paid("1200000000000000"), (p) => has(p, "$11.40", "0.0012", "ETH for fees"));
  });
  it("money that left is said, with the time it was noticed and the way to stop", () => front({ news: { moved: { usd: 4.2, way: "out", atMs: NOW - 60_000 } } }, (p) => { has(p, "that $4.20 left the account. If that wasn't you, stop me and look now."); assert.ok(p.find("stop me")); }));
  it("practice money is not called what it looks after", () => front({ rule: "live-not-enabled", status: { mode: "paper" }, equity: 1014 }, (p) => { has(p, "real money here", "$1,014.00", "not real money"); hasNot(p, "what Robin looks after"); }));
});

describe("a permission that no longer holds", () => {
  it("over: its limits are not shown as if they stood, and it can be renewed", () => front({ status: ended }, (p) => { has(p, "My permission ended on 11 January.", "Renew it", "Take money out"); hasNot(p, "at most on one buy", "in the last 24 hours"); }));
  for (const [rule, words, act] of [["dead-policy", "I need a new permission.", "Renew it"], ["wrong-chain", "My permission is for another network.", "Sign on Robinhood Chain"], ["grant-too-wide", "My permission covers too much.", "Take some coins off"]] as const)
    it(rule, () => front({ rule }, (p) => { has(p, words); assert.ok(p.find(act)); hasNot(p, "at most on one buy"); }));
  it("what only Merrymen can mend has no button", () => front({ rule: "no-executor" }, (p) => { has(p, "I can't send orders.", "That is Merrymen's to fix."); assert.equal(p.find("Renew it"), null); }));
  it("held back by Merrymen, and only selling: the sentence Home has, and nothing to press for it", async () => {
    await front({ rule: "rollout-hold" }, (p) => { has(p, "Merrymen is holding my orders back.", "Nothing for you to sign or send.", "$10 at most on one buy", "Take money out"); assert.equal(p.find("Renew it"), null); });
    await front({ rule: "sells-only" }, (p) => { has(p, "For now I may only sell.", "Opening buying is Merrymen's to do.", "Take money out"); assert.equal(p.find("Renew it"), null); });
  });
  it("one that was just signed is never asked for again", () => front({ rule: "not-armed" }, (p) => { has(p, "Don't sign again."); assert.equal(p.find("Renew it"), null); }));
});

describe("nobody is sent away without the way to their money", () => {
  const out = (p: Awaited<ReturnType<typeof open>>, words: string) => assert.equal(p.find(words)?.getAttribute("href"), "/withdraw", words);
  it("signed out", () => front({ signedIn: false }, (p) => { has(p, "Sign in and I'll show you your money.", "Connect"); hasNot(p, "$"); out(p, "I have a recovery key"); }));
  it("no agent", () => front({ status: { exists: false, grant: undefined } }, (p) => { has(p, "Nothing here yet. Meet yours first."); out(p, "I had one before"); }));
  it("only a Perps wallet", () => front({ status: { exists: false, grant: undefined }, perpsOnly: true, shell: { modeOffered: true } }, (p) => { has(p, "My Perps"); out(p, "I had one before"); }));
  it("stopped: the money is there, last counted when it was", () => front({ status: { exists: false, grant: undefined }, stopped: { figures: { book: "live", equityUsdg: 21.4, equityAt: (NOW - 3 * DAY) / 1000 } } }, (p) => { has(p, "Robin is stopped. The money is still here.", "$21.40", "last recorded, 10 January"); out(p, "Take money out"); }));
  it("stopped, and its book was not read yet: no figure at all", () => front({ status: { exists: false, grant: undefined }, stopped: null }, (p) => { has(p, "Robin is stopped."); hasNot(p, "$0", "last recorded"); out(p, "Take money out"); }));
  it("the account did not answer", () => front({ failed: true }, (p) => { has(p, "We can't reach your account. Your money hasn't moved.", "Try again"); hasNot(p, "Nothing here yet"); out(p, "Take money out"); }));
  it("still reading: neither empty nor new", () => front({ reading: true }, (p) => { has(p, "One moment."); hasNot(p, "Nothing here yet", "Sign in"); }));
  it("a money check: no promise that taking money out works, and no renewal", () => front({ recovery: { tradingPaused: true, state: "checking", history: "available", memory: "preserved", lastVerifiedHeartbeatAt: null } }, (p) => {
    has(p, "Trading is paused while my books are checked.", "last recorded", "We haven't checked that taking money out works during a check. You can still look.", "Cash on chain: $11.40."); assert.equal(p.find("Renew it"), null); hasNot(p, "at most on one buy");
  }));
  it("a money check whose account nobody names: the check is said, and nothing about an account or its cash", () => front({ recovery: { tradingPaused: true, state: "checking", history: "available", memory: "preserved", lastVerifiedHeartbeatAt: null }, status: { grant: undefined } }, (p) => {
    has(p, "Trading is paused while my books are checked."); hasNot(p, "Your money is in your account", "Cash on chain", "Nothing here yet", "Renew it"); out(p, "Take a look");
  }));
});

it("everything rare is one word away, and Perps can be emptied by anybody", async () => {
  await front({}, (p) => { for (const t of ["Keys", "$MERRYMEN", "Look up an address", "Bring back an old wallet", "End or throw away", "Get money out of Perps"]) has(p, t); hasNot(p, "practice money"); }, "/money#more");
  await front({ signedIn: false }, (p) => { has(p, "Look up an address", "Get money out of Perps"); hasNot(p, "Keys", "End or throw away"); }, "/money#more");
  await front({}, (p) => has(p, "Add money", "Keys", "Get money out of Perps"), "/money", { wide: true });
});
