/**
 * ETH OR SOL THAT BECOMES DOLLARS ON THE WAY, on Money's own page: what is asked of whom, what "all of it" leaves behind in the
 * wallet it comes from, and that nobody is sent off to sign without a price for exactly their amount and exactly their agent.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CASH } from "@merrymen/core";
import { SOURCE_RPC } from "@/lib/source-balance";
import { wait } from "../../kit/test-hand";
import { BOX, ME, open, type Standing } from "./stand-in";
import { ETH, relayAnswer, type Answers } from "./stand-in-relay";

type Page = Awaited<ReturnType<typeof open>>;
const SOL_WALLET = "9mAdjznSUjrVFJKuacoFg8tkA6UfTqTboeuqN3eGr842", GO = "Go to Relay to sign";
const holds = (ethWei: string | null, o: Standing["status"] = {}): Standing => ({ status: { balances: { ethWei, cashUsdg: "11400000", vaultUsdg: "0" }, ...o } });
const has = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`); };
const hasNot = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(!p.text().includes(w), `"${w}" is in: ${p.text()}`); };
const field = (p: Page, name: string) => [...p.container.querySelectorAll<HTMLInputElement>("input")].find((i) => i.labels?.[0]?.textContent?.trim() === name)!;
const asked = (p: Page, url: string) => p.sent.filter((s) => s.url === url).map((s) => s.body as Record<string, unknown>), PRICE = "https://api.relay.link/price";
const link = (p: Page) => new URL((p.find(GO) as HTMLAnchorElement).href);
/** ETH from Ethereum, or SOL. */
const from = async (coin: "eth" | "sol", look: (p: Page) => Promise<void>, answers: Answers = {}, standing: Standing = {}) => {
  const p = await open(`/deposit#from-${coin}`, standing, { answer: relayAnswer(answers) }); try { if (coin === "eth") await p.tap("Ethereum"); await look(p); } finally { await p.done(); }
};
const all = async (p: Page) => { await p.tap("Send all of it"); await wait(20); };

describe("all of it", () => {
  it("reads the wallet somebody signed in with, keeps back its next fee, and has exactly the rest priced", () => from("eth", async (p) => {
    assert.deepEqual(p.sent, [], "nothing is asked before somebody asks"); await all(p);
    assert.equal(field(p, "The wallet your ETH is in").value, ME); assert.deepEqual(asked(p, SOURCE_RPC["eth-ethereum"]!).map((b) => [b.method, (b.params as string[])[0]]), [["eth_getBalance", ME]]);
    has(p, "This wallet holds 1 ETH on Ethereum.", "Max keeps 0.002 ETH on Ethereum so this wallet can pay its next fee.");
    await p.tap("Max"); assert.equal(field(p, "ETH").value, "0.998"); await wait(600);
    const [price] = asked(p, PRICE); assert.deepEqual([price!.amount, price!.originChainId, price!.destinationChainId, price!.slippageTolerance], ["998000000000000000", 1, 4663, "50"]); assert.equal(String(price!.recipient).toLowerCase(), BOX.toLowerCase()); assert.equal(String(price!.destinationCurrency).toLowerCase(), CASH.USDG.toLowerCase());
    assert.ok(!JSON.stringify(price).toLowerCase().includes(ME.slice(2).toLowerCase()), "and Relay is not told whose wallet it is");
    has(p, "About $1,788.82 arrives.", "At least $1,779.87, or Relay pays you back.", "Set Max Slippage there to 0.5% or less.", "Usually under a minute after you sign.");
    await p.tap("What it costs"); has(p, "Relay's fee", "Network fee on Ethereum", "ETH (Ethereum) → USDG (Robinhood Chain)"); hasNot(p, "Fee of the app");
    const to = link(p); assert.equal(to.host, "relay.link"); assert.equal(to.searchParams.get("amount"), "0.998"); assert.equal(to.searchParams.get("toAddress")?.toLowerCase(), BOX.toLowerCase());
  }));
  it("cannot be asked for where the wallet can't be read, and that is said; an amount can still be typed", () => from("eth", async (p) => {
    await all(p); has(p, "Couldn't read this wallet's ETH on Ethereum, so Max is off. Type an amount instead."); assert.equal(p.find("Max")!.getAttribute("aria-disabled"), "true");
    const n = p.sent.length; await p.tap("Max"); assert.deepEqual([p.sent.length, field(p, "ETH").value], [n, ""], "pressing it does nothing");
    await p.write("ETH", "0.05"); await wait(600); assert.equal(link(p).searchParams.get("amount"), "0.05");
  }, { balance: "fail" }));
  it("is nothing where the wallet holds no more than its next fee", () => from("eth", async (p) => { await all(p); assert.equal(p.find("Max")!.getAttribute("aria-disabled"), "true"); assert.equal(field(p, "ETH").value, ""); assert.equal(p.find(GO), null); }, { balance: 2_000_000_000_000_000n }));
  it("is read once more when it is asked for, so what left the wallet meanwhile is not offered again", () => {
    let holding = ETH; return from("eth", async (p) => { await all(p); holding = ETH / 2n; await p.tap("Max"); assert.equal(field(p, "ETH").value, "0.498"); has(p, "This wallet holds 0.5 ETH on Ethereum."); }, { balance: () => holding });
  });
  it("and fills in nothing when that second look fails, or finds only the fee", async () => {
    for (const [then, words] of [["fail", "so Max is off"], [2_000_000_000_000_000n, "This wallet now holds no more than it needs for its own fee, so Max has nothing to send."]] as const) {
      let holding: bigint | "fail" = ETH; await from("eth", async (p) => { await all(p); holding = then; await p.tap("Max"); assert.equal(field(p, "ETH").value, ""); has(p, words); }, { balance: () => holding });
    }
  });
});

describe("the agent's own fee", () => {
  const priced = (look: (p: Page) => void | Promise<void>, standing: Standing) => from("eth", async (p) => { await p.write("ETH", "0.05"); await wait(600); await look(p); }, {}, standing);
  it("is asked for beside the price where the agent has none, and leads to where it is sent", () => priced((p) => { has(p, "Then about $6 of ETH, for the network fees."); assert.equal(p.find("Add a little")!.getAttribute("href"), "/deposit#ether"); }, holds("0")));
  it("where nobody could read it, that is what is said, and not that it is empty", () => priced((p) => { has(p, "I can't read whether there is ETH for the fees. Without any I can't trade."); hasNot(p, "Then about $6 of ETH"); }, holds(null)));
  it("is no question where there is some, or where the house pays", async () => {
    for (const s of [holds("1200000000000000"), holds("0", { gasSponsored: true })]) await priced((p) => { hasNot(p, "for the network fees", "ETH for the fees"); assert.equal(p.find("Add a little"), null); }, s);
  });
  it("is left in the wallet by all of it, so the same wallet can still send it", () => from("eth", async (p) => {
    await all(p); await p.tap("Max"); await wait(600); const n = Number(field(p, "ETH").value); assert.ok(n < 0.996 && n > 0.993, `about six dollars less than 0.998: ${n}`);
  }, {}, holds("0")));
  it("and where it can't be priced nothing is filled in, rather than spend it", () => from("eth", async (p) => { await all(p); await p.tap("Max"); assert.equal(field(p, "ETH").value, ""); has(p, "Couldn't price your agent's gas top-up, so Max can't set it aside. Type an amount instead."); }, { relay: "refuse" }, holds("0")));
});

describe("nobody is sent to sign", () => {
  const typed = (n: string, look: (p: Page) => void, answers: Answers = {}) => from("eth", async (p) => { await all(p); await p.write("ETH", n); await wait(600); look(p); }, answers);
  it("where Relay refused: its reason in our words, and a way to ask again", () => typed("0.05", (p) => { assert.equal(p.find(GO), null); assert.ok(p.find("Try again")); has(p, "That amount is below what Relay will convert on this route. Try a larger amount."); hasNot(p, "Amount too low", "AMOUNT_TOO_LOW", "arrives."); }, { relay: "refuse" }));
  it("with a price that was made for somebody else's account", () => typed("0.05", (p) => { assert.equal(p.find(GO), null); hasNot(p, "arrives.", "0x2222"); }, { relay: "wrong-recipient" }));
  it("without being told that it is more than the wallet holds, or eats into its next fee", async () => {
    await typed("1.5", (p) => has(p, "That is more than this wallet holds.")); await typed("0.999", (p) => { has(p, "That leaves less than 0.002 ETH in this wallet for its next fee."); hasNot(p, "more than this wallet holds"); });
  });
});

describe("SOL", () => {
  it("comes from Solana with its own cap and its own fee kept back", () => from("sol", async (p) => {
    has(p, "How much SOL?"); await all(p); assert.equal(field(p, "The wallet your SOL is in").value, "", "nobody's sign-in is a Solana wallet"); await p.write("The wallet your SOL is in", SOL_WALLET); await wait(20);
    has(p, "This wallet holds 1.2 SOL on Solana."); await p.tap("Max"); assert.equal(field(p, "SOL").value, "1.195"); await wait(600);
    const [price] = asked(p, PRICE); assert.deepEqual([price!.originChainId, price!.amount, price!.slippageTolerance], [792703809, "1195000000", "100"]); has(p, "Set Max Slippage there to 1% or less.");
    const to = link(p); assert.equal(to.searchParams.get("fromChainId"), "792703809"); assert.equal(to.searchParams.get("toAddress")?.toLowerCase(), BOX.toLowerCase());
  }, { balance: 1_200_000_000n }));
  it("an Ethereum address is no Solana wallet, and nobody is asked about it", () => from("sol", async (p) => { await all(p); await p.write("The wallet your SOL is in", ME); await wait(20); has(p, "That isn't a Solana address."); assert.deepEqual(p.sent, []); assert.equal(p.find("Max")!.getAttribute("aria-disabled"), "true"); }));
});
