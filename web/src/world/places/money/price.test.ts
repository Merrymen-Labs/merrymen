/**
 * WHAT AN AGENT COSTS, WHERE THAT IS SAID, AND WHEN THERE IS SOMETHING TO PRESS.
 *
 * The whole app is drawn (stand-in.ts) and read where an owner looks. While the server names no price, no page has a word
 * about one and nobody is asked for anything. Once it does: the sentence says what the server counted, the bow stands
 * there only when there is something to pay for, whoever does not pay reads what goes on all the same, and inside our
 * phone app there is nothing to press.
 */
import assert from "node:assert/strict";
import Module from "node:module";
import { describe, it } from "node:test";
import type { Paid } from "@/lib/plan-pay";
import type { BrowserWallet } from "@/lib/recover-client";
import { BOX, DAY, GRANT, LIVE, ME, NOW, open, sec, type Server } from "../../stand-in";
import { day } from "../../logic/at";
import type { usePlanPay } from "../../logic/usePlanPay";
import { sayOf } from "../../words";
import { HOME } from "../home/words";
import { wasSent } from "./sent";
import { privy } from "./stand-in-privy";
import { MONEY } from "./words";

const say = sayOf(MONEY), home = sayOf(HOME), TO = "0x1111111111111111111111111111111111111111", COST = { usd: "$15", days: 30 };
const plan = (o: Record<string, unknown> = {}) => ({ state: "paid", until: sec(NOW + 20 * DAY), credit: 0, price: 15, days: 30, freeDays: 7, payTo: TO, paid: 1, fresh: true, last: null, ...o });
const server = (p: Record<string, unknown> | null, status: Record<string, unknown> = {}): Server => ({ status: { ...(p ? { plan: p } : {}), ...status } });
type Page = Awaited<ReturnType<typeof open>>;
/** Whose hand is here: the email's own wallet, none, somebody else's, a key kept in this browser (a made-up one), or a key that is not here. */
type Hand = "email" | "gone" | "other" | "key" | "no-key";
const OTHER = "0x00000000000000000000000000000000000000Ab", KEYED = { ...GRANT, owner: "0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A", binding: undefined };
async function at(where: string, s: Server, look: (text: string, p: Page) => void | Promise<void>, before?: (w: Window) => void, hand: Hand = "email") {
  const byKey = hand === "key" || hand === "no-key"; privy.set({ wallet: hand === "email" ? ME : hand === "other" ? OTHER : null });
  const p = await open(where, byKey ? { ...s, status: { ...s.status, grant: KEYED } } : s, { before: (w) => { if (hand === "key") w.localStorage.setItem("merrymen.grant.v1", JSON.stringify({ ...KEYED, demoOwnerPrivateKey: `0x${"11".repeat(32)}` })); before?.(w); } });
  try { assert.doesNotMatch(p.hill(), /\{\w+\}|undefined|NaN/, where); await look(p.hill(), p); } finally { await p.done(); privy.reset(); }
}
/** The engine stands in for itself: what it was asked, and how it ends. It is handed to the hook, which would fetch the real one late, and a late import passes this loader by on some versions of Node. */
const paying = { asked: [] as { wallet: BrowserWallet; pay: { to: string; usd6: bigint; nth: number; fresh: boolean } }[], end: { kind: "unsure" } as Paid };
const loader = Module as unknown as { _load: (id: string, ...rest: unknown[]) => unknown }, load = loader._load;
loader._load = function (this: unknown, id: string, ...rest: unknown[]) { 
  const real = load.call(this, id, ...rest) as { usePlanPay: typeof usePlanPay }; if (!/\/logic\/usePlanPay(\.ts)?$/.test(id)) return real;
  return { ...real, usePlanPay: (o: Parameters<typeof usePlanPay>[0]) => real.usePlanPay({ ...o, pay: async (wallet, pay) => { paying.asked.push({ wallet, pay }); return paying.end; } }) };
};
const until = (ms: number) => day(ms, NOW), bow = (p: Page) => p.find(say("plPay", COST)), DOLLARS = { balances: { ...LIVE.balances, cashUsdg: "100000000" } };
/** Any word about a price. */
const PRICED = /cost nothing|costs nothing|I cost|(is|was) paid until|paid for yet|What I cost|Pay \$|promise to earn/;

describe("while the server names no price", () => {
  it("no page has a word about one, and nothing is asked", async () => {
    for (const where of ["/home", "/agent", "/money", "/money#more", "/money#energy", "/you"]) await at(where, server(null), (text, p) => {
      assert.doesNotMatch(text, PRICED, where); assert.deepEqual(p.sent.filter((s) => s.url.includes("/api/plan")), [], where);
    });
  });
  it("nor where the answer about it is no price at all", async () => { for (const p of [{}, plan({ price: 0 }), plan({ price: null }), plan({ payTo: "somewhere" })]) await at("/money#energy", server(p), (text) => assert.doesNotMatch(text, PRICED)); });
});

describe("once it names one", () => {
  it("paid, with weeks to go: until when, what it costs, and nothing to press", () => at("/money#energy", server(plan(), DOLLARS), (text, p) => {
    for (const s of [say("plPaid", { day: until(NOW + 20 * DAY) }), say("plCost", COST)]) assert.ok(text.includes(s), s);
    assert.ok(!bow(p)); assert.doesNotMatch(text, /promise to earn|don't pay/);
  }));
  it("near the end: the bow, whose signature it is, which part of the money it takes, and what happens to whoever does not pay", () => at("/money#energy", server(plan({ until: sec(NOW + 2 * DAY) }), DOLLARS), (text, p) => {
    assert.ok(bow(p)); for (const s of [say("plSign"), say("plShare", { n: 15 }), say("plElse")]) assert.ok(text.includes(s), `${s} is not in: ${text}`);
  }));
  it("the free days: not begun, begun, and however many there are", async () => {
    await at("/money#energy", server(plan({ state: "free", until: null, paid: 0 })), (text, p) => { assert.ok(text.includes(say("plFirstWeek")), text); assert.ok(text.includes(say("plThen", COST))); assert.ok(!bow(p)); });
    await at("/money#energy", server(plan({ state: "free", until: null, paid: 0, freeDays: 14 })), (text) => assert.ok(text.includes(say("plFirstDays", { n: 14 })), text));
    await at("/money#energy", server(plan({ state: "free", until: null, paid: 0, freeDays: 0 })), (text) => assert.ok(text.includes(say("plFirstBuy")), text));
    await at("/money#energy", server(plan({ state: "free", until: sec(NOW + 5 * DAY), paid: 0 }), DOLLARS), (text, p) => { assert.ok(text.includes(say("plFree", { day: until(NOW + 5 * DAY) })), text); assert.ok(bow(p)); });
  });
  it("at rest: that, by what it was that ended, and what goes on, and never that nothing holds it back", async () => {
    for (const [o, words] of [[{ paid: 1 }, "plRestsPaid"], [{ paid: 0 }, "plRestsFree"], [{ paid: 0, freeDays: 0 }, "plRestsNone"]] as const) await at("/money#energy", server(plan({ state: "resting", until: sec(NOW - DAY), ...o }), DOLLARS), (text, p) => {
      for (const s of [say(words, { day: until(NOW - DAY) }), say("plRestsWhy")]) assert.ok(text.includes(s), s);
      assert.ok(bow(p)); assert.ok(!text.includes(say("egNothing")) && !text.includes(say("egNobody")), text);
    });
  });
  it("whose hand it needs: a key kept here signs; without one it says how to send it, from where and to which address", async () => {
    const soon = server(plan({ until: sec(NOW + DAY) }), DOLLARS);
    await at("/money#energy", soon, (_, p) => assert.ok(bow(p)), undefined, "key");
    await at("/money#energy", soon, (text, p) => { assert.ok(text.includes(say("plHand", { usd: "$15" })), text); assert.ok(p.container.textContent!.replace(/\s/g, "").includes(TO)); assert.ok(!bow(p)); }, undefined, "no-key");
  });
  it("the wallet of their email is not in this browser, or another one is: the same way back as when money is taken out, and no address to send to", async () => {
    const soon = server(plan({ until: sec(NOW + DAY) }), DOLLARS);
    for (const [hand, words] of [["gone", "onceMore"], ["other", "otherHand"]] as const) await at("/money#energy", soon, (text, p) => { assert.ok(text.includes(say(words)), text); assert.ok(!bow(p)); assert.doesNotMatch(text, /0x1111/); }, undefined, hand);
  });
  it("pressed: one payment from this account, of this price, to this address, under the next number; then that it was sent, and nobody asks who took the dollars", async () => {
    paying.asked.length = 0; paying.end = { kind: "gone", tx: `0x${"1".repeat(64)}` };
    await at("/money#energy", server(plan({ until: sec(NOW + DAY) }), DOLLARS), async (_, p) => {
      await p.tap(say("plPay", COST)); assert.equal(paying.asked.length, 1); const { wallet, pay } = paying.asked[0]!;
      assert.deepEqual([wallet.smartAccount, wallet.ownerAccount?.address, wallet.ownerKey, wallet.chainId], [BOX, ME, undefined, 4663]); assert.deepEqual(pay, { to: TO, usd6: 15_000_000n, nth: 2, fresh: true });
      assert.ok(p.hill().includes(say("plSent")), p.hill()); assert.ok(!bow(p)); assert.ok(p.hill().includes(say("plPaid", { day: until(NOW + DAY) })), "until the server has counted it, the old day stands"); assert.ok(wasSent({ usd: 15, atMs: NOW }, BOX));
    });
  });
  it("pressed, and nothing was sent: it says why, and the bow is still there", async () => {
    for (const [why, words] of [["refused", "plRefused"], ["turned", "plTurned"], ["unread", "plNotRead"], ["dollars", "plNoDollars"], ["ether", "plNoEther"]] as const) {
      paying.end = { kind: "none", why }; await at("/money#energy", server(plan({ until: sec(NOW + DAY) }), DOLLARS), async (_, p) => { await p.tap(say("plPay", COST)); assert.ok(p.hill().includes(say(words)), p.hill()); assert.ok(bow(p)); assert.ok(!wasSent({ usd: 15, atMs: NOW }, BOX)); });
    }
  });
  it("not read: that is our read, it goes on, and nobody is asked to pay", () => at("/money#energy", server(plan({ state: "unread", until: null, fresh: false }), DOLLARS), (text, p) => {
    assert.ok(text.includes(say("plUnread")) && text.includes(say("plUnreadWhy")), text); assert.ok(!bow(p));
  }));
  it("too few dollars, or no ETH: what is missing and the way to add it, and no bow", async () => {
    const soon = plan({ until: sec(NOW + DAY) });
    await at("/money#energy", server(soon), (text, p) => { assert.ok(text.includes(say("plShort", { have: "$11.40", usd: "$15" })), text); assert.ok(!bow(p)); assert.ok(p.container.querySelector(".mny-price a[href='/deposit']")); });
    await at("/money#energy", server(soon, { balances: { ...DOLLARS.balances, ethWei: "0" } }), (text, p) => { assert.ok(text.includes(say("plNeedsEther")), text); assert.ok(!bow(p)); assert.ok(p.container.querySelector(".mny-price a[href='/deposit#ether']")); });
  });
  it("somebody said yes to taking money out, and nobody knows yet how that ended: paying waits, and says for what and where to look", async () => {
    const soon = server(plan({ until: sec(NOW + DAY) }), DOLLARS), box = BOX.toLowerCase();
    for (const [key, kept, to] of [[`merrymen.out.sent.${box}`, { at: NOW - 60_000, to: TO }, "/withdraw"], [`merrymen.gloam-withdrawal.v1.4663.${box}`, { state: "signed" }, "/withdraw#private"]] as const) await at("/money#energy", soon, (text, p) => {
      assert.ok(text.includes(say("plWaits")), text); assert.ok(!bow(p)); assert.equal(p.container.querySelector(".mny-price a")!.getAttribute("href"), to);
    }, (w) => w.localStorage.setItem(key, JSON.stringify(kept)));
    // Settled, or long ago: the bow is there again.
    await at("/money#energy", soon, (text, p) => { assert.ok(!text.includes(say("plWaits"))); assert.ok(bow(p)); }, (w) => w.localStorage.setItem(`merrymen.out.sent.${box}`, JSON.stringify({ at: NOW - 11 * 60_000, to: TO })));
  });
  it("what was sent and is no whole payment is said", () => at("/money#energy", server(plan({ credit: 4.5 })), (text) => assert.ok(text.includes(say("plCredit", { usd: "$4.50" })), text)));
  for (const mark of ["MerrymenAndroid/1", "MerrymenAndroid/1 MerrymenShell/1 (android; 1.0.0)", "Mobile/15E148 MerrymenShell/1 (ios; 1.0.0)"]) it(`inside our phone app (${mark}): the sentence, and nothing to press, no price and no address`, () => at("/money#energy", server(plan({ state: "resting", until: sec(NOW - DAY) }), DOLLARS), (text, p) => {
    assert.ok(text.includes(say("plRestsPaid", { day: until(NOW - DAY) })), text); assert.ok(!bow(p)); assert.doesNotMatch(text, /\$15|0x1111/);
  }, (w) => Object.defineProperty(w.navigator, "userAgent", { configurable: true, value: `Mozilla/5.0 ${mark}` })));
  it("it was pressed before the page was loaded anew: nobody is asked to pay for the same days again", async () => {
    const soon = plan({ until: sec(NOW + DAY) }), key = `merrymen.plan.sent.${BOX.toLowerCase()}`, kept = (k: unknown) => (w: Window) => w.localStorage.setItem(key, JSON.stringify(k));
    await at("/money#energy", server(soon, DOLLARS), (text, p) => { assert.ok(text.includes(say("plSent")), text); assert.ok(!bow(p)); }, kept({ nth: 2, tx: "0x" + "1".repeat(64), atMs: NOW - 60_000 }));
    // Nobody knows how it ended: that is said, and pressing again is safe.
    await at("/money#energy", server(soon, DOLLARS), (text, p) => { assert.ok(text.includes(say("plUnsure")), text); assert.ok(bow(p)); }, kept({ nth: 2, tx: null, atMs: NOW - 60_000 }));
    // The server has counted that one: what was kept is about another payment.
    await at("/money#energy", server(plan({ until: sec(NOW + DAY), paid: 2 }), DOLLARS), (text) => assert.doesNotMatch(text, /Sent\. It counts/), kept({ nth: 2, tx: "0x" + "1".repeat(64), atMs: NOW - 60_000 }));
  });
  it("among what is needed once in a while there is the way to it", () => at("/money#more", server(plan()), (text, p) => { assert.ok(text.includes(say("plMore")), text); assert.ok(p.container.querySelector("a[href='/money#energy']")); }));
});

describe("in the talk and beside the money", () => {
  const spent = { energy: { v: 1, gated: true, mode: "enforce", level: "low", spent: true, resetsAt: sec(NOW) + 36_000, needTokens: 100_000, holderTokens: 1, agentTokens: 0, holderCounted: true, day: "2027-01-13", reviews: null, entries: { used: 2, allowed: 2 }, buy: "ready", estimateUsdg: null, at: sec(NOW) - 60 } };
  it("at rest it says so, and nobody is told that it goes on at midnight", async () => {
    for (const where of ["/home", "/agent", "/money"]) await at(where, server(plan({ state: "resting", until: sec(NOW - DAY) }), spent), (text, p) => {
      assert.ok(text.includes(home("nRestsPaid", { day: until(NOW - DAY) })), `${where}: ${text}`); assert.doesNotMatch(text, /done my thinking for today/, where);
      assert.ok([...p.container.querySelectorAll("a[href='/money#energy']")].some((a) => a.textContent!.includes(home("nRestsMore"))), where);
    });
  });
  it("paid for: what is used up today is said as it always was", async () => { for (const where of ["/home", "/agent", "/money"]) await at(where, server(plan(), spent), (text) => { assert.match(text, /done my thinking for today/, where); assert.doesNotMatch(text, PRICED, where); }); });
});

describe("at Home", () => {
  const more = (p: Page, words: string) => [...p.container.querySelectorAll(".home-notes a[href='/money#energy']")].some((a) => a.textContent!.includes(words));
  it("three days before the end, and not before", async () => {
    await at("/home", server(plan({ until: sec(NOW + 2 * DAY) })), (text, p) => { assert.ok(text.includes(home("nPaid", { day: until(NOW + 2 * DAY) })), text); assert.ok(more(p, home("nPaidMore"))); });
    await at("/home", server(plan({ state: "free", until: sec(NOW + 2 * DAY) })), (text) => assert.ok(text.includes(home("nFree", { day: until(NOW + 2 * DAY) })), text));
    for (const p of [plan({ until: sec(NOW + 4 * DAY) }), plan({ state: "free", until: null }), plan({ state: "unread", until: null })]) await at("/home", server(p), (text) => assert.doesNotMatch(text, PRICED));
  });
  it("and once when it rests: whoever put that away is not told again", async () => {
    await at("/home", server(plan({ state: "resting", until: sec(NOW - DAY) })), async (text, p) => {
      assert.ok(text.includes(home("nRestsPaid", { day: until(NOW - DAY) })), text); assert.ok(more(p, home("nRestsMore")));
      await p.tap(home("nAway")); assert.doesNotMatch(p.hill(), PRICED);
    });
    for (const [freeDays, words] of [[7, "nRestsFree"], [0, "nRestsNone"]] as const) await at("/home", server(plan({ state: "resting", until: sec(NOW - DAY), paid: 0, freeDays })), (text) => assert.ok(text.includes(home(words, { day: until(NOW - DAY) })), text));
  });
});
