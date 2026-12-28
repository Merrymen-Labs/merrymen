/** ADD MONEY: one question at a time, the whole address, and nothing said to have happened that nobody has seen. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CASH } from "@merrymen/core";
import { wait } from "../../kit/test-hand";
import { bought, BOX, NOW, open, type Standing } from "./stand-in";

type Page = Awaited<ReturnType<typeof open>>;
const add = async (at: string, s: Standing, look: (p: Page) => void | Promise<void>, o: Parameters<typeof open>[2] = {}) => { const p = await open(at, s, o); try { await look(p); } finally { await p.done(); } };
const has = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`); };
const hasNot = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(!p.text().includes(w), `"${w}" is in: ${p.text()}`); };
const cash = (usdg: number, eth = "1200000000000000") => ({ balances: { ethWei: eth, cashUsdg: String(Math.round(usdg * 1e6)), vaultUsdg: "0" } });
const none = { status: { exists: false, grant: undefined } }, fours = BOX.slice(2).match(/.{4}/g)!;
/** Relay's price: one ETH is 2,000 dollars. */
const relay = (url: string, init?: RequestInit) => { if (!url.includes("relay.link")) return null; const b = JSON.parse(String(init?.body)) as Record<string, string>, usd = (Number(BigInt(b.amount!)) / 1e18) * 2000, out = Math.floor(usd * 1e6), c = { chainId: 8453, address: b.originCurrency, symbol: "ETH", decimals: 18 };
  return Response.json({ fees: { gas: { currency: c, amount: "21000000000000", amountUsd: "0.04" } }, details: { recipient: b.recipient, currencyIn: { currency: c, amount: b.amount, amountUsd: String(usd) }, currencyOut: { currency: { chainId: 4663, address: b.destinationCurrency, symbol: "USDG", decimals: 6 }, amount: String(out), minimumAmount: String(Math.floor(out * 0.995)) }, totalImpact: { percent: "-0.1" }, slippageTolerance: { total: b.slippageTolerance }, timeEstimate: 8 } }); };

describe("what somebody has", () => {
  it("one line and two ways, and nobody is asked but our own server for what came", () => add("/deposit", {}, (p) => {
    has(p, "Send dollars or coins here. They arrive as dollars.", "I have no crypto yet"); assert.equal(p.find("From a wallet or an exchange")?.getAttribute("href"), "/deposit#send"); assert.equal(p.find("From my own wallet")?.getAttribute("href"), "/deposit#own"); assert.deepEqual(p.sent.map((s) => `${s.method} ${s.url}`), ["GET /api/deposits"]);
  }));
  it("from my own wallet: ETH or SOL, the way it was", () => add("/deposit#own", {}, (p) => { has(p, "What do you have?", "ETH and SOL turn into dollars on the way."); assert.equal(p.find(/^ETH/)?.getAttribute("href"), "/deposit#from-eth"); assert.equal(p.find(/^SOL/)?.getAttribute("href"), "/deposit#from-sol"); assert.equal(p.sent.length, 0); }));
  it("dollars without a fee: one sentence and the way to it", () => add("/deposit", { status: cash(11.4, "0") }, (p) => { has(p, "I have dollars, but no ETH for the network fee."); assert.equal(p.find("Add a little ETH")?.getAttribute("href"), "/deposit#ether"); }));
  it("where Merrymen pays for everything, nobody is sent for ETH", async () => { for (const at of ["/deposit", "/deposit#usdg", "/deposit#own"]) await add(at, { status: { ...cash(11.4, "0"), gasSponsored: true, withdrawalPaid: true } }, (p) => { assert.equal(p.find("Add a little ETH"), null); assert.equal(p.find("ETH for fees"), null); hasNot(p, "network fee", "a little ETH"); }); });
  it("on the test network only test dollars, and no way through Relay", () => add("/deposit", { status: { grant: { smartAccount: BOX, chainId: 46630, expiresAt: NOW / 1000 + 864000, grantedAt: NOW / 1000, caps: {} } } }, (p) => { has(p, "Test money is not money."); assert.equal(p.find("From my own wallet"), null); assert.equal(p.sent.length, 0); }));
});
describe("the address", () => {
  it("stands whole and in fours, with the coin, the network and what goes wrong elsewhere", () => add("/deposit#usdg", {}, (p) => {
    has(p, ...fours, "USDG only, on Robinhood Chain.", "USDC and USDT are different coins.", "On any other network it is not my address. What is sent there is stuck", "Watching for it."); assert.ok(p.container.querySelector("svg[aria-label*='Picture code'], [role=img][aria-label*='Picture code'], [aria-label*='Picture code']")); assert.deepEqual(p.sent, [], "an address that lies open sends nothing");
  }));
  it("the coin's own address stands apart, to compare and not to send to", () => add("/deposit#usdg", {}, async (p) => {
    const own = CASH.USDG.slice(2).match(/.{4}/g)!; hasNot(p, own.join("")); await p.tap("Is it the right USDG?"); has(p, ...own, "The address of USDG itself", "It is only there to compare. Never send anything to it."); has(p, ...fours);
  }));
  it("on the test network there is no such coin to compare with", () => add("/deposit#usdg", { status: { grant: { smartAccount: BOX, chainId: 46630, expiresAt: NOW / 1000 + 864000, grantedAt: NOW / 1000, caps: {} } } }, (p) => { has(p, "Test dollars only"); assert.equal(p.find("Is it the right USDG?"), null); }));
  it("is not called copied where it was not", () => add("/deposit#usdg", {}, async (p) => { await p.tap("Copy the address"); has(p, "Not copied. Select the address above instead."); hasNot(p, "Copied.", "is in", "just came in"); }));
  it("for ETH it says ETH, and how much is enough", () => add("/deposit#ether", {}, async (p) => { await p.tap("Robinhood Chain"); has(p, "ETH only, on Robinhood Chain.", "About $6 is enough to start: the first trade costs the most.", ...fours); }));
});
describe("money that came", () => {
  it("is said exactly and once, and nothing is told before it is there", () => add("/deposit#usdg", { feed: { landed: 0 }, status: cash(0) }, async (p) => {
    hasNot(p, "just came in"); await p.become({ feed: { landed: 0 }, status: cash(24.8) }); has(p, "$24.80", "just came in", "It is in the chest.", "I trade with it inside the limits you signed. What I buy can be lost.");
    assert.equal(p.find("Copy the address"), null, "the same address is not offered while the news is read"); await p.tap("Add more"); await p.become({ feed: { landed: 0 }, status: cash(24.8) }); hasNot(p, "just came in");
  }));
  it("where something could have been sold it is looked at twice", () => add("/deposit#usdg", {}, async (p) => {
    p.later(30_000); await p.become({ status: cash(36.2) }); has(p, "Cash went up by $24.80. I look once more whether that was a sale."); hasNot(p, "just came in"); p.later(15_000); await p.become({ status: cash(36.2) }); has(p, "$24.80", "just came in");
  }));
  it("a sale in the same minutes: more cash, and no claim about whose it was", () => add("/deposit#usdg", {}, async (p) => {
    p.later(30_000); await p.become({ status: cash(36.2), feed: { trades: [{ ...bought(9, 24.8, -20_000), fill_side: "sell" }] } }); has(p, "more cash than before", "I traded meanwhile, so I can't say how much of it you sent."); hasNot(p, "just came in", "It is in the chest.");
  }));
  it("a balance nobody could read is our gap and not an empty chest", () => add("/deposit#usdg", {}, async (p) => { await p.become({ status: { balances: null } }); has(p, "I can't read the balance just now.", "That is our gap, not your money."); }));
  it("without a fee the second pocket comes next", () => add("/deposit#usdg", { feed: { landed: 0 }, status: cash(0, "0") }, async (p) => { await p.become({ feed: { landed: 0 }, status: cash(25, "0") }); has(p, "Now about $6 of ETH, for the road: every trade pays its small fee in it."); assert.ok(p.find("Add a little ETH")); }));
});
describe("ETH through Relay", () => {
  it("one question, then what arrives at least, the whole address and where it is signed", () => add("/deposit#from-eth", {}, async (p) => {
    has(p, "Where is your ETH?"); assert.equal(p.container.querySelector("input"), null, "nobody is given a network they did not name"); await p.tap("Base"); has(p, "How much ETH from Base?"); assert.equal(p.sent.length, 0);
    await p.write("ETH", "0.05"); await wait(600); has(p, "About $100.00 arrives.", "At least $99.50, or Relay pays you back.", ...fours, "Compare the whole of it with this one.", "Merrymen never holds or moves this money.");
    const go = p.find("Go to Relay to sign") as HTMLAnchorElement, to = new URL(go.href); assert.equal(to.host, "relay.link"); assert.equal(to.searchParams.get("toAddress")?.toLowerCase(), BOX.toLowerCase()); assert.ok(JSON.stringify([...to.searchParams]).toLowerCase().includes(CASH.USDG.toLowerCase()));
    assert.ok(p.sent.every((s) => s.url.includes("relay.link") || s.url.startsWith("/api/deposits/price?source=eth-base&amount=")), "asked nobody but us and Relay, and only for a price");
  }, { answer: relay }));
  it("leaving for Relay is not money on its way", () => add("/deposit#from-eth", {}, async (p) => {
    await p.tap("Base"); await p.write("ETH", "0.05"); await wait(600); await p.tap("Go to Relay to sign"); has(p, "Watching for it.", "It usually takes a minute after you sign on Relay."); hasNot(p, "on its way", "is in", "just came in"); await p.tap("I didn't sign"); has(p, "How much ETH from Base?", "About $100.00 arrives.");
  }, { answer: relay }));
  it("an amount nobody can read asks for no price", () => add("/deposit#from-eth", {}, async (p) => { await p.tap("Base"); await p.write("ETH", "0,05x"); await wait(600); has(p, "Write an amount like 0.05."); assert.equal(p.sent.length, 0); assert.equal(p.find("Go to Relay to sign"), null); }, { answer: relay }));
  it("Relay does not answer: its reason, and no link", () => add("/deposit#from-eth", {}, async (p) => { await p.tap("Base"); await p.write("ETH", "0.05"); await wait(600); assert.ok(p.find("Try again")); assert.equal(p.find("Go to Relay to sign"), null); }));
});
describe("what money cannot mend", () => {
  it("waits with the money, says why, and can be opened all the same", async () => {
    await add("/deposit", { rule: "rollout-hold" }, async (p) => { has(p, "Wait with the money."); hasNot(p, ...fours); await p.tap("Send it anyway"); has(p, "Send dollars or coins here."); });
    await add("/deposit#usdg", { rule: "real-trading-not-open" }, (p) => { has(p, "Wait with the money."); hasNot(p, ...fours); });
    await add("/deposit#usdg", { rule: "dead-policy" }, (p) => { has(p, "I need a new permission."); assert.ok(p.find("Renew it")); hasNot(p, ...fours); });
  });
  it("while the books are checked it says to wait, whose job that is, and shows no address before somebody asks for it", async () => {
    const recovery = { tradingPaused: true, state: "checking", history: "available", memory: "preserved", lastVerifiedHeartbeatAt: null }, checked = { recovery, status: { recovery } };
    for (const at of ["/deposit", "/deposit#usdg", "/deposit#from-eth"]) await add(at, checked, async (p) => {
      has(p, "Wait with the money.", "Trading is paused while my books are checked.", "Merrymen is doing this. Nothing for you to sign or send."); hasNot(p, ...fours, "Send dollars or coins here.", "Where is your ETH?"); assert.equal(p.sent.length, 0);
      await p.tap("Send it anyway"); if (at === "/deposit#usdg") has(p, ...fours, "USDG only, on Robinhood Chain."); else hasNot(p, "Wait with the money.");
    });
  });
  it("money that came while something holds trading back only lies there", () => add("/deposit#usdg", { rule: "rollout-hold", feed: { landed: 0 }, status: cash(0) }, async (p) => { await p.tap("Send it anyway"); await p.become({ rule: "rollout-hold", feed: { landed: 0 }, status: cash(25) }); has(p, "It lies there until I may trade."); hasNot(p, "I trade with it"); }));
});
describe("somebody without an agent is shown no address", () => {
  it("signed out", () => add("/deposit", { signedIn: false }, (p) => { has(p, "Sign in first, then add money."); hasNot(p, "0x"); }));
  it("none yet", () => add("/deposit#usdg", none, (p) => { has(p, "Meet yours"); hasNot(p, "0x", ...fours); }));
  it("stopped: start again first", () => add("/deposit#usdg", { ...none, stopped: null }, (p) => { has(p, "Start Robin again first, then add money."); hasNot(p, ...fours); assert.equal(p.find("Take money out")?.getAttribute("href"), "/withdraw"); }));
  it("an account that did not answer is not a stranger", () => add("/deposit", { failed: true }, (p) => { has(p, "We can't reach your account."); hasNot(p, "Meet yours", "Sign in first"); }));
});
it("asking a friend names the coin, the network and the whole address", () => add("/deposit#none-yet", {}, async (p) => {
  let shared = ""; Object.defineProperty(globalThis.navigator, "share", { configurable: true, value: async (d: { text: string }) => { shared = d.text; } });
  try { has(p, "Ask someone who has some.", "We don't sell it and take no cards.", "can be lost"); await p.tap("Write to them"); assert.equal(shared, `Could you send a little USDG to Robin, my trading agent? On Robinhood Chain only: ${BOX}`); } finally { Reflect.deleteProperty(globalThis.navigator, "share"); }
}));
