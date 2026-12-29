/** FROM A WALLET OR AN EXCHANGE: one question, one address, and what became of the money, said as it is known and not better. */
import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { act } from "react";
import type { DepositAnswer, DepositRow } from "@/lib/deposit-networks";
import { WATCH_MS } from "../../logic/useDeposits";
import { BOX, ME, NOW, open, type Standing } from "./stand-in";

type Page = Awaited<ReturnType<typeof open>>;
const RELAY = "0x51e0A1b2C3d4E5f60718293a4B5c6D7e8F901a2b", SOLANA = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM", MINE = "7nYB5oUbdFGvZ1nVx4d6cGzJsHkRfqg5EoMNbWYbWfdo", tx = (n: number) => `0x${n.toString(16).padStart(64, "0")}`;
const TERMS = { coins: ["USDC", "USDT", "ETH"], leastUsd: 2, ofUsd: 50, comesUsd: 49.95, seconds: 1 }, fours = (a: string) => a.slice(2).match(/.{4}/g)!;
const row = (over: Partial<DepositRow> = {}): DepositRow => ({ id: tx(1), state: "way", chainId: 8453, coin: "USDC", sum: "50.0", usd: 49.99, got: null, txIn: tx(2), txOut: null, backTo: ME.toLowerCase(), atMs: NOW - 60_000, ...over });
const here = row({ state: "here", got: 49.94, txOut: tx(3) });
/** Our server, with what it knows. An address is there once it was asked for. */
const server = (o: Partial<DepositAnswer> & { made?: string | null; code?: string } = {}) => {
  const { made = RELAY, code, ...more } = o, s = { rows: [] as DepositRow[] | null, down: false, address: null as string | null, back: ME.toLowerCase(), made, code, more };
  return { s, answer: (url: string, init?: RequestInit) => {
    if (!url.startsWith("/api/deposits") || s.down) return null; if (s.more.on === false) return Response.json({ on: false });
    const said = { on: true, account: BOX, ...s.more };
    if (init?.method === "POST") { if (s.code) return Response.json({ code: s.code }, { status: 502 }); s.back = JSON.parse(String(init.body)).refundTo ?? s.back; s.address = s.made; return Response.json({ ...said, address: s.address, refundTo: s.back }); }
    return Response.json({ ...said, rows: s.rows, ...(url.includes("network=") ? { address: s.address, refundTo: s.address && s.back, terms: s.more.terms === undefined ? TERMS : s.more.terms } : {}) });
  } };
};
const at = async (where: string, answer: ReturnType<typeof server>["answer"], look: (p: Page) => void | Promise<void>, s: Standing = {}) => { const p = await open(where, s, { answer }); try { await p.become(s); await look(p); } finally { await p.done(); } };
const has = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`); };
const hasNot = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(!p.text().includes(w), `"${w}" is in: ${p.text()}`); };
const asked = (p: Page) => p.sent.map((x) => `${x.method} ${x.url}`);

describe("one address", () => {
  it("first the network, by the names an exchange has for it", () => at("/deposit#send", server().answer, (p) => {
    has(p, "Which network does it leave from?"); for (const [name, to] of [["Base", "base"], ["Arbitrum One", "arbitrum"], ["Ethereum (ERC20)", "ethereum"], ["BNB Smart Chain (BEP20)", "bnb"], ["Solana (SPL)", "solana"]]) assert.equal(p.find(name!)?.getAttribute("href"), `/deposit#send-${to}`);
    assert.equal(p.find("I have USDG on Robinhood Chain")?.getAttribute("href"), "/deposit#usdg"); assert.ok(!asked(p).some((a) => a.startsWith("POST")), "a question makes no address");
  }));
  it("then the address, whole, with what Relay says about it and where it goes back to", () => at("/deposit#send-base", server().answer, (p) => {
    has(p, "Send it on Base.", ...fours(RELAY), "USDC, USDT, ETH only, on Base.", "Less than $2, another coin or another network can be lost.", "Send at least$2", "Of $50 arrives about$49.95", "Once it has left, it takesunder a minute", "press Withdraw or Send, choose USDC, then the network Base", `back to the wallet of your sign-in, less a network fee: ${ME.toLowerCase()}`, "Merrymen never holds them.");
    has(p, "Still nothing to see here after a quarter of an hour?"); assert.equal(p.find("Ask Relay")?.getAttribute("href"), "https://support.relay.link");
    hasNot(p, ...fours(BOX), "On any other network it is not my address"); assert.ok(p.container.querySelector("[aria-label*='Picture code']")); assert.ok(p.find("Copy the address")); assert.deepEqual(asked(p).filter((a) => a.startsWith("POST")), ["POST /api/deposits"]); assert.deepEqual(p.sent.find((x) => x.method === "POST")!.body, { network: "base" }, "the page names no receiver and no return address");
  }));
  it("of another account, none", () => at("/deposit#send-base", server({ account: ME }).answer, (p) => { hasNot(p, ...fours(RELAY)); has(p, "That is our gap, not your money."); }));
  it("nor when somebody else signs in while it lies open: it goes from the page at the next look", async () => {
    const looks: (() => void)[] = [], every = setInterval, clock = mock.method(globalThis, "setInterval", (f: () => void, ms: number) => { if (ms === WATCH_MS) looks.push(f); return every(f, ms); }), o = server();
    try { await at("/deposit#send-base", o.answer, async (p) => { has(p, ...fours(RELAY)); o.s.more = { account: ME }; await act(async () => looks.at(-1)!()); await p.become({}); hasNot(p, ...fours(RELAY)); assert.equal(p.find("Copy the address"), null); }); } finally { clock.mock.restore(); }
  });
  it("Relay gives none: that is said, and it can be asked again", async () => { const o = server({ code: "deposits-none" }); await at("/deposit#send-base", o.answer, async (p) => { has(p, "Relay gave no address just now."); assert.equal(p.find("Copy the address"), null); assert.equal(asked(p).filter((a) => a.startsWith("POST")).length, 1, "not again and again by itself"); o.s.code = undefined; await p.tap("Try again"); has(p, ...fours(RELAY)); }); });
  it("what Relay does not say is missing, and without its coins there is no address to send to", async () => {
    await at("/deposit#send-base", server({ terms: { ...TERMS, leastUsd: null, comesUsd: null, seconds: null } }).answer, (p) => { has(p, "Send at leastRelay doesn't say just now", "arrives aboutRelay doesn't say just now", "it takesRelay doesn't say just now"); hasNot(p, "$0"); });
    await at("/deposit#send-base", server({ terms: { ...TERMS, coins: null } }).answer, (p) => { has(p, "Wait with sending."); hasNot(p, ...fours(RELAY)); });
  });
  it("on Solana one's own wallet comes first, whole, and it can be another one", async () => {
    const o = server({ made: SOLANA }); await at("/deposit#send-solana", o.answer, async (p) => {
      has(p, "Where does it go back if something goes wrong?", "Only an exchange, and no Solana wallet? Then take another network."); hasNot(p, SOLANA.slice(0, 4)); await p.write("Your Solana wallet", ME); has(p, "That is not a whole Solana address."); assert.ok(!asked(p).some((a) => a.startsWith("POST")));
      await p.write("Your Solana wallet", MINE); await p.tap("Show me the address"); has(p, "Send it on Solana.", `back to your own wallet, less a network fee: ${MINE}`); assert.deepEqual(p.sent.find((x) => x.method === "POST")!.body, { network: "solana", refundTo: MINE }); await p.tap("Another wallet"); has(p, "Where does it go back"); assert.equal(p.find("Copy the address"), null);
    });
  });
});
describe("without a key on the server", () => {
  it("the first way is the address on our own chain, as before", async () => { for (const where of ["/deposit#send", "/deposit#send-base"]) await at(where, server({ on: false }).answer, (p) => { has(p, "Send USDG here.", "USDG only, on Robinhood Chain.", ...fours(BOX)); assert.ok(!asked(p).some((a) => a.startsWith("POST"))); }); });
  it("a server that does not answer is neither: no address is taken for the right one", () => at("/deposit#send-base", () => null, (p) => { hasNot(p, ...fours(BOX), ...fours(RELAY)); assert.ok(p.find("Try again")); assert.equal(p.find("I have USDG on Robinhood Chain")?.getAttribute("href"), "/deposit#usdg"); }));
});
describe("what was sent", () => {
  it("is on the way, and only then here: told once, like all money that came", async () => {
    const o = server(); o.s.rows = [row()]; await at("/deposit#send-base", o.answer, async (p) => {
      has(p, "$50 is on the way.", "It left Base"); hasNot(p, "Still nothing to see here"); hasNot(p, "is here", "is in.", "just came in"); assert.equal(p.find("What was sent")?.getAttribute("href"), `https://basescan.org/tx/${tx(2)}`);
      o.s.rows = [here]; await p.tap("Another network"); await p.become({}); has(p, "$49.94", "just came in"); await p.tap("Add more"); await p.become({}); hasNot(p, "just came in");
    });
  });
  it("what came earlier stands in the list, with both of its transactions, and is not told as news", async () => { const o = server(); o.s.rows = [here]; await at("/deposit", o.answer, (p) => { has(p, "$49.94 is here."); hasNot(p, "just came in"); assert.ok(p.find("What was sent")); assert.match(p.find("What arrived")!.getAttribute("href")!, new RegExp(`/tx/${tx(3)}$`)); }); });
  it("what went wrong says where the money is", async () => {
    const said = async (r: DepositRow, look: (p: Page) => void) => { const o = server(); o.s.rows = [r]; await at("/deposit", o.answer, look); }, mine = "0x3f5c…f0be";
    await said(row({ state: "held" }), (p) => has(p, "$50 has not gone through yet.", `sends it back to your wallet ${mine} on Base.`)); await said(row({ state: "back", txOut: tx(4) }), (p) => { has(p, "Relay sent $50 back.", `It went to your wallet ${mine} on Base.`); assert.equal(p.find("What went back")?.getAttribute("href"), `https://basescan.org/tx/${tx(4)}`); });
    await said(row({ state: "stuck" }), (p) => { has(p, "$50 still lies on Base.", `Only your wallet ${mine} can fetch it.`); assert.equal(p.find("Fetch it at Relay")?.getAttribute("href"), "https://relay.link/withdraw"); });
    await said(row({ state: "little", sum: "0.02", usd: 0.02 }), (p) => { has(p, "$0.02 was too little.", "from Base costs more than it is worth."); assert.equal(p.find("Fetch it at Relay"), null); });
    await said(row({ coin: "ETH", sum: "0.02", usd: null }), (p) => has(p, "0.02 ETH is on the way.")); await said(row({ coin: null, sum: null, usd: null, chainId: null, txIn: null }), (p) => { has(p, "What you sent is on the way.", "It left its network"); hasNot(p, "$0", "–"); });
  });
  it("could not be read: that is our gap, and no empty list", async () => { const o = server(); o.s.rows = null; await at("/deposit", o.answer, (p) => has(p, "I can't read just now what came.")); });
});
it("while something holds trading back no address is made", () => at("/deposit#send-base", server().answer, async (p) => { has(p, "Wait with the money."); assert.deepEqual(p.sent, []); await p.tap("Send it anyway"); await p.become({ rule: "rollout-hold" }); has(p, ...fours(RELAY)); }, { rule: "rollout-hold" }));
