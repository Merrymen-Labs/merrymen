/**
 * THE REHEARSAL, driven over viem's own client. The node's answers are
 * recorded: Robinhood Chain's public address, 2026-12-27, $2.50 of USDG put
 * into a made-up account for the simulation. Of each call its gas and what it
 * said are kept, and of the balances around them the numbers. Where no coin on
 * the chain would give an answer that day, a recorded one is altered, and the
 * test says so.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { createPublicClient, custom, decodeFunctionData, erc20Abi, numberToHex, toFunctionSelector, type Address, type Hex, type PublicClient } from "viem";
import { robinhoodChain } from "../../packages/core/src/chain";
import { CASH, TRENCHER_VAULT_ABI, type StoredGrant } from "../../packages/core/src/index";
import { BuyRehearsals, allowedLossBps, buyRehearsalOn, rehearsalLine, rehearsalRefusal, routeFeeBps, wayBack, type BuyToRehearse, type Rehearsal } from "./buy-rehearsal";
import { TRENCHER_DEPLOY_GAS_BOUNDS } from "./gas-limits";
import { SELL_CHECK_TTL_MS } from "./sell-lock";
import { buildTrencherCalls } from "./venues/trencher-vault";
import { buildTradeCalls, type Quote } from "./venues/uniswap";

const USDG = CASH.USDG as Address;
const WETH = CASH.WETH as Address;
const COIN = "0x020bfc650a365f8bb26819deaabf3e21291018b4" as Address;
const ACCOUNT = "0x7e11a2b1c5d4e8f90a1b2c3d4e5f607182930a41" as Address;
const VAULT = "0x00000000000000000000000000000000000000aa" as Address;
const ADAPTER = "0xe0ce6bd81a472f021a9e85392a8008b8786f9218" as Address;
const PAID = 2_500_000n;
const N = 147_797_993n;
const T0 = 1_798_391_926n;

/** One call's answer: gas, and for a refused one the node's message and data. */
type Ran = [gas: number, message?: string, data?: Hex];
interface Recorded {
  money: [bigint, bigint];
  coins: [bigint, bigint];
  ran: Ran[];
}
const word = (n: bigint): Hex => numberToHex(n, { size: 32 });
const ok = (gas: number, returnData: Hex = word(1n)) => ({ status: "0x1", gasUsed: numberToHex(gas), returnData, logs: [] });
const block = (i: number, r: Recorded) => ({
  number: numberToHex(N + BigInt(i)),
  timestamp: numberToHex(T0 + BigInt(i) * 60n),
  calls: [
    ok(29_070, word(r.money[0])),
    ok(24_005, word(r.coins[0])),
    ...r.ran.map(([gas, message, data]) => (message ? { status: "0x0", gasUsed: numberToHex(gas), returnData: "0x", logs: [], error: { message, code: 3, data } } : ok(gas))),
    ok(29_070, word(r.money[1])),
    ok(24_005, word(r.coins[1])),
  ],
});

/** Over WETH, two pools of 0.3 % and 0.01 %: bought and sold again. */
const GOT = 48_994_721_266_037_104_041n;
const BUY: Recorded = { money: [PAID, 0n], coins: [0n, GOT], ran: [[57_976], [214_607]] };
const SALE: Recorded = { money: [0n, 2_484_525n], coins: [GOT, 0n], ran: [[46_029], [211_594]] };
/** The sell-locked coin of sell-lock.ts: it can be bought. */
const LOCKED_GOT = 0x131d38a804e1138843905n;
const LOCKED_BUY: Recorded = { money: [PAID, 0n], coins: [0n, LOCKED_GOT], ran: [[57_976], [224_609]] };
const LOCKED_SALE: Recorded = {
  money: [0n, 0n],
  coins: [LOCKED_GOT, LOCKED_GOT],
  ran: [
    [47_013],
    [138_023, "execution reverted: STF", "0x08c379a0000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000035354460000000000000000000000000000000000000000000000000000000000"],
  ],
};
/** Through the v4 adapter, from an account with no money in it. */
const NO_MONEY: Recorded = { money: [0n, 0n], coins: [0n, 0n], ran: [[57_976], [108_236, "execution reverted", "0x7939f424"]] };

interface Asked {
  blockStateCalls: { calls: { from: Address; to: Address; data: Hex; maxFeePerGas: Hex }[]; blockOverrides: { baseFeePerGas: Hex; time?: Hex }; stateOverrides: Record<string, { balance?: Hex; stateDiff?: Record<Hex, Hex> }> }[];
}
type Answer = (asked: Asked, at: string) => unknown;

const GAS_PRICE = "0x1312d00" as Hex;

/** A node that says what gas costs, answers eth_simulateV1 with `answer`, and refuses every other question. */
function node(answer: Answer) {
  const asked: { q: Asked; at: string }[] = [];
  const client = createPublicClient({
    chain: robinhoodChain,
    transport: custom(
      {
        request: async ({ method, params }: { method: string; params: [Asked, string] }) => {
          if (method === "eth_gasPrice") return GAS_PRICE;
          assert.equal(method, "eth_simulateV1", "a rehearsal asks for nothing else, and sends nothing");
          asked.push({ q: params[0], at: params[1] });
          return answer(params[0], params[1]);
        },
      },
      { retryCount: 0 },
    ),
  }) as unknown as PublicClient;
  return { client, asked };
}
/** Answers one block with the buy and two with the buy and the sale, as a real node does. */
const plays = (buy: Recorded, sale: Recorded = SALE): Answer => (q) => [block(0, buy), block(1, sale)].slice(0, q.blockStateCalls.length);
const throws = (e: unknown): Answer => () => {
  throw e;
};
const unknownMethod = throws({ code: -32601, message: "the method eth_simulateV1 does not exist/is not available" });

const OVER_WETH: Quote = { fee: 3000, amountOut: GOT, gasEstimate: 200_000n, path: { tokens: [USDG, WETH, COIN], fees: [100, 3000] } };
const DIRECT: Quote = { fee: 3000, amountOut: GOT, gasEstimate: 200_000n };
const V4: Quote = { fee: 10_000, amountOut: GOT, gasEstimate: 200_000n, v4: { key: { currency0: COIN, currency1: USDG, fee: 10_000, tickSpacing: 200, hooks: "0x0000000000000000000000000000000000000000" } } };

const trade = (quote: Quote, v4Adapter?: Address) => (tokenIn: Address, tokenOut: Address, amountIn: bigint, deadline: bigint) =>
  buildTradeCalls({ v4Adapter, quote, tokenIn, tokenOut, recipient: ACCOUNT, amountIn, minAmountOut: 1n, deadline: Number(deadline) });

function buyOf(quote: Quote, over: Partial<BuyToRehearse> = {}): BuyToRehearse {
  const v4 = quote.v4 ? ADAPTER : undefined;
  return {
    account: ACCOUNT, holder: ACCOUNT, pay: USDG, token: COIN, amountIn: PAID, minOut: 1n, quote,
    buy: trade(quote, v4)(USDG, COIN, PAID, T0 + 60n),
    sale: (amount, deadline) => trade(wayBack(quote), v4)(COIN, USDG, amount, deadline),
    ...over,
  };
}

/** The first node is the worker's own, the second the chain's public one. */
async function ask(own: Answer, t: BuyToRehearse = buyOf(OVER_WETH), pub: Answer = throws(new Error("the public address was not needed"))) {
  const a = node(own);
  const b = node(pub);
  const r = await new BuyRehearsals({ pauseMs: 0, publicNode: () => b.client }).rehearse(a.client, t);
  return { r, own: a.asked, pub: b.asked };
}

async function errorsOf(run: () => Promise<unknown>): Promise<string[]> {
  const real = console.error;
  const said: string[] = [];
  console.error = (...a: unknown[]) => void said.push(a.join(" "));
  try {
    await run();
  } finally {
    console.error = real;
  }
  return said;
}

describe("what the chain answers", () => {
  it("LANDS over WETH: the money spent, the coins got, the money back, the gas of both, and one plain line", async () => {
    const { r, own } = await ask(plays(BUY));
    assert.deepEqual(r, { answer: "lands", spent: PAID, got: GOT, back: 2_484_525n, buyGas: 272_583n, sellGas: 257_623n });
    assert.equal(rehearsalRefusal(r, "COIN"), null);
    assert.equal(rehearsalLine(r as Extract<Rehearsal, { answer: "lands" }>, USDG), "Tried it first without money: $2.50 in, $2.48 back if sold at once.");

    assert.equal(own.length, 2, "two questions");
    assert.equal(own[0]!.at, "latest");
    assert.equal(own[1]!.at, numberToHex(N - 1n), "the second at the block the first was run on");
    const [buyAgain, sale] = own[1]!.q.blockStateCalls;
    assert.deepEqual(buyAgain, own[0]!.q.blockStateCalls[0], "the very same buy");
    assert.deepEqual(buyAgain!.stateOverrides, { [ACCOUNT]: { balance: numberToHex(10n ** 18n) } }, "ETH for the gas, and real money is never helped along");
    for (const b of own[1]!.q.blockStateCalls) {
      assert.equal(b.blockOverrides.baseFeePerGas, GAS_PRICE);
      assert.ok(b.calls.every((c) => c.maxFeePerGas === GAS_PRICE), "at the price of the day");
    }
    const want = buyOf(OVER_WETH).buy;
    assert.deepEqual(buyAgain!.calls.slice(2, -2).map((c) => [c.to, c.data]), want.map((c) => [c.to, c.data]), "exactly the calls handed over");
    assert.ok(own[1]!.q.blockStateCalls.every((b) => b.calls.every((c) => c.from === ACCOUNT)));
    assert.equal(BigInt(sale!.blockOverrides.time!), T0 + 60n, "sold a minute later");
    const approve = decodeFunctionData({ abi: erc20Abi, data: sale!.calls[2]!.data });
    assert.equal(approve.args![1], GOT, "exactly what the buy brought");
  });

  it("LANDS on a direct route", async () => {
    const got = 0x38872db111fca5n;
    const { r, own } = await ask(plays({ money: [PAID, 0n], coins: [0n, got], ran: [[57_976], [160_580]] }, { money: [0n, 2_497_500n], coins: [got, 0n], ran: [[63_637], [162_231]] }), buyOf({ ...DIRECT, fee: 500 }));
    assert.ok([0, 1].every((i) => own[1]!.q.blockStateCalls[i]!.calls[3]!.data.startsWith("0x04e45aaf")), "one pool, there and back");
    assert.equal(r.answer, "lands");
  });

  const TWICE_BUY: Recorded = { ...BUY, money: [9_000_000n, 6_500_000n], coins: [500n, GOT + 500n] };
  const TWICE_SALE: Recorded = { ...SALE, money: [6_500_000n, 8_984_525n], coins: [GOT + 500n, 500n] };
  it("sells what it bought, and then tries to sell all of it when there was some before", async () => {
    const t = buyOf(OVER_WETH);
    const seen: bigint[] = [];
    const sale = t.sale;
    t.sale = (amount, deadline) => (seen.push(amount), sale(amount, deadline));
    const { r } = await ask(plays(TWICE_BUY, TWICE_SALE), t);
    assert.deepEqual(r, { answer: "lands", spent: PAID, got: GOT, back: 2_484_525n, buyGas: 272_583n, sellGas: 257_623n }, "judged by what this buy brought");
    assert.deepEqual(seen, [GOT, GOT + 500n]);
  });

  it("CANNOT BE SOLD when this buy alone could be, and the whole holding not", async () => {
    let asked = 0;
    const { r } = await ask((q, at) => plays(TWICE_BUY, ++asked < 3 ? TWICE_SALE : { ...TWICE_SALE, money: [6_500_000n, 6_500_000n], ran: LOCKED_SALE.ran })(q, at));
    assert.match(rehearsalRefusal(r, "CAPPED")!.detail, /selling all of it I would then hold a minute later was refused/);
    assert.equal(r.answer, "cannot-be-sold");
  });

  it("a coin that stops saying who has what is the coin's fault, and not a silent node", async () => {
    const mute: Answer = (q, at) => {
      const b = plays(BUY)(q, at) as ReturnType<typeof block>[];
      b[0]!.calls[5]! = { status: "0x0", gasUsed: "0x5208", returnData: "0x", logs: [], error: { message: "execution reverted", code: 3, data: "0x" } };
      return b;
    };
    const said = await errorsOf(async () => {
      const { r, pub } = await ask(mute);
      assert.deepEqual(r, { answer: "would-not-land", keepMs: SELL_CHECK_TTL_MS.locked, detail: "tried without money, the coin did not say how much of it arrived" });
      assert.equal(pub.length, 0);
    });
    assert.deepEqual(said, []);
  });

  it("CANNOT BE SOLD: the sell-locked coin is bought, and its sale refused", async () => {
    const { r } = await ask(plays(LOCKED_BUY, LOCKED_SALE));
    assert.deepEqual(rehearsalRefusal(r, "GATO"), {
      rule: "cannot-be-sold",
      detail: "not buying GATO: tried without money, it could be bought, but selling it a minute later was refused because the coin could not be moved",
    });
  });

  it("cannot be sold either when the sale runs and brings nothing, or cannot be put together", async () => {
    assert.equal((await ask(plays(BUY, { ...SALE, money: [0n, 0n] }))).r.answer, "cannot-be-sold");
    const t = buyOf(OVER_WETH, { sale: () => { throw new Error("no adapter"); } });
    assert.equal((await ask(plays(BUY), t)).r.answer, "cannot-be-sold");
  });

  it("WOULD NOT LAND: which call, and why, through the v4 adapter", async () => {
    const { r, own } = await ask(plays({ ...NO_MONEY, money: [PAID, PAID] }), buyOf(V4));
    assert.deepEqual(r, { answer: "would-not-land", keepMs: SELL_CHECK_TTL_MS.unknownTransient, detail: "tried without money, the buy itself was refused because the money could not be moved" });
    assert.equal(own.length, 1, "a buy that fails is not asked about its sale");
    assert.equal(own[0]!.q.blockStateCalls[0]!.calls[3]!.to.toLowerCase(), ADAPTER);
  });

  it("an account that holds too little is told so, and the coin is not blamed, whatever the refusal says", async () => {
    // What TrencherVault says when the money does not come, and also when a coin refuses a step: TokenFailure().
    const failure = toFunctionSelector("function TokenFailure()");
    const vault: Recorded = { money: [PAID - 1n, PAID - 1n], coins: [0n, 0n], ran: [[57_976], [90_000, "execution reverted", failure]] };
    const short = await ask(plays(vault));
    assert.deepEqual(short.r, { answer: "would-not-land", keepMs: SELL_CHECK_TTL_MS.unknownTransient, detail: "tried without money, the account holds less than the buy costs" });
    const paid = await ask(plays({ ...vault, money: [PAID, PAID] }));
    assert.deepEqual(paid.r, { answer: "would-not-land", keepMs: SELL_CHECK_TTL_MS.locked, detail: "tried without money, the buy itself was refused because the coin refused a step of it" });
  });

  it("names an earlier step, and never repeats a coin's own words", async () => {
    const text = "0x08c379a0" + word(32n).slice(2) + word(9n).slice(2) + Buffer.from("BUY MOON!").toString("hex").padEnd(64, "0");
    const { r } = await ask(plays({ ...NO_MONEY, money: [PAID, PAID], ran: [[57_976, "execution reverted: BUY MOON!", text as Hex], [108_236]] }));
    assert.deepEqual(r, {
      answer: "would-not-land",
      keepMs: SELL_CHECK_TTL_MS.sellable, // Nobody named it, so it does not stand for hours.
      detail: "tried without money, step 1 of 2 was refused because of something the chain did not name",
    });
  });

  it("would not land when the calls succeed and nothing moved, whatever they returned", async () => {
    assert.equal((await ask(plays({ ...BUY, coins: [0n, 0n] }))).r.answer, "would-not-land");
    assert.equal((await ask(plays({ ...BUY, money: [PAID, PAID] }))).r.answer, "would-not-land");
  });

  it("COMES BACK SHORT: a recorded sale, altered to a coin that keeps 5 % of it", async () => {
    const { r } = await ask(plays(BUY, { ...SALE, money: [0n, 2_360_298n] }));
    assert.deepEqual(rehearsalRefusal(r, "TAXED"), {
      rule: "comes-back-short",
      detail: "not buying TAXED: tried without money, $2.50 in, $2.36 back if sold at once, which is more than its fees can explain",
    });
  });

  it("comes back short too when fewer coins arrive than the calls accept, though a hook's fee would hide it", async () => {
    const hook: Quote = { ...V4, v4: { key: { ...V4.v4!.key, fee: 0x800000 } } };
    const taxed = plays(BUY, { ...SALE, money: [0n, 2_360_298n] });
    assert.equal((await ask(taxed, buyOf(hook, { minOut: GOT }))).r.answer, "lands");
    assert.equal((await ask(taxed, buyOf(hook, { minOut: GOT + 1n }))).r.answer, "comes-back-short");
  });

  it("BURNS TOO MUCH: past what the executor signs, or everything it was given", async () => {
    const heavy = (gas: number): Recorded => ({ ...BUY, ran: [[57_976], [gas]] });
    assert.equal((await ask(plays(heavy(1_500_000)))).r.answer, "burns-too-much", "twice this is over the 3,000,000 of a plain trade");
    assert.equal((await ask(plays(heavy(1_500_000)), buyOf(OVER_WETH, { maxGas: TRENCHER_DEPLOY_GAS_BOUNDS.absoluteMax }))).r.answer, "lands", "and not over what a first vault may cost");
    assert.equal((await ask(plays({ ...NO_MONEY, money: [PAID, PAID], ran: [[57_976], [6_000_000, "out of gas"]] }))).r.answer, "burns-too-much");
    assert.equal((await ask(plays(BUY, { ...SALE, ran: [[46_029], [1_500_000]] }))).r.answer, "burns-too-much", "nor may the way out");
  });
});

describe("what may be lost there and back", () => {
  it("is the fees twice and 1 %, and never more than 10 %: the impact comes back with the sale", () => {
    assert.equal(routeFeeBps(OVER_WETH), 31);
    assert.equal(routeFeeBps(DIRECT), 30);
    assert.equal(allowedLossBps(OVER_WETH), 62 + 100);
    assert.equal(allowedLossBps(V4), 300);
    assert.equal(allowedLossBps({ ...DIRECT, fee: 60_000 }), 1_000);
    const hook: Quote = { ...V4, v4: { key: { ...V4.v4!.key, fee: 0x800000 } } };
    assert.equal(allowedLossBps(hook), 1_000, "a fee the hook sets as it goes");
  });
  it("more than 10 % is refused whatever explains it", async () => {
    const dear: Quote = { ...DIRECT, fee: 60_000 };
    const back = (n: bigint) => plays(BUY, { ...SALE, money: [0n, n] });
    assert.equal((await ask(back(2_250_000n), buyOf(dear))).r.answer, "lands");
    assert.equal((await ask(back(2_249_999n), buyOf(dear))).r.answer, "comes-back-short");
  });
  it("walks the pools the other way round, and leaves the quote as it was", () => {
    assert.deepEqual(wayBack(OVER_WETH).path, { tokens: [COIN, WETH, USDG], fees: [3000, 100] });
    assert.deepEqual(OVER_WETH.path!.fees, [100, 3000]);
    assert.equal(wayBack(DIRECT), DIRECT);
  });
});

describe("a vault", () => {
  const grant = { grantFeatures: ["trencher-vault-v1"], trencherVaultAddress: VAULT, trencherFactoryAddress: "0x00000000000000000000000000000000000000bb", smartAccount: ACCOUNT } as unknown as StoredGrant;
  it("THAT IS NOT DEPLOYED YET: its creation is run with the buy, the coins are looked for in it, and the sale is its own", async () => {
    const buy = buildTrencherCalls({ grant, deployed: false, quote: OVER_WETH, token: COIN, side: "buy", amountIn: PAID, minOut: 1n, deadline: T0 + 60n });
    const sale: BuyToRehearse["sale"] = (amountIn, deadline) => buildTrencherCalls({ grant, deployed: true, quote: wayBack(OVER_WETH), token: COIN, side: "sell", amountIn, minOut: 1n, deadline });
    const recorded = plays({ ...BUY, ran: [[1_498_375], [57_976], [425_045]] }, { ...SALE, ran: [[297_066]] });
    const t = buyOf(OVER_WETH, { holder: VAULT, buy, sale, maxGas: TRENCHER_DEPLOY_GAS_BOUNDS.absoluteMax });
    const { r, own } = await ask(recorded, t);
    assert.equal(r.answer, "lands");
    assert.equal((await ask(recorded, { ...t, maxGas: undefined })).r.answer, "burns-too-much", "a plain trade may not cost what a new vault does");
    const [bought, sold] = own[1]!.q.blockStateCalls;
    assert.deepEqual(bought!.calls.slice(2, -2).map((c) => c.data), buy.map((c) => c.data), "deployment and all");
    assert.equal(decodeFunctionData({ abi: erc20Abi, data: bought!.calls[1]!.data }).args![0]!.toString().toLowerCase(), VAULT);
    const out = decodeFunctionData({ abi: TRENCHER_VAULT_ABI, data: sold!.calls.at(-3)!.data });
    assert.ok(JSON.stringify(out.args, (_k, v) => (typeof v === "bigint" ? v.toString() : v)).includes(GOT.toString()), "the vault sells what it got");
  });
});

describe("a node that does not say", () => {
  it("does not know the method: the chain's public address is asked once instead", async () => {
    const { r, own, pub } = await ask(unknownMethod, undefined, plays(BUY));
    assert.equal(r.answer, "lands");
    assert.equal(own.length, 1);
    assert.equal(pub.length, 2);
  });

  it("answers nonsense: not one of these is a yes or a no", async () => {
    const good = plays(BUY)({ blockStateCalls: [{}] } as unknown as Asked, "") as ReturnType<typeof block>[];
    const bend = (f: (b: ReturnType<typeof block>) => void) => () => { const b = structuredClone(good); f(b[0]!); return b; };
    const nonsense: Answer[] = [
      () => null,
      () => "0x",
      () => [],
      () => [null],
      () => [{ ...good[0], calls: [] }],
      bend((b) => void (b.number = "latest" as Hex)),
      bend((b) => void (b.calls[3]!.status = "ok")),
      bend((b) => void (b.calls[3]!.gasUsed = "0x" as Hex)),
      // The money itself does not read.
      bend((b) => void (b.calls[4]!.returnData = "0x" as Hex)),
      // The same buy brought something else the second time.
      (q) => (q.blockStateCalls.length === 1 ? good : [block(0, { ...BUY, coins: [0n, 7n] }), block(1, SALE)]),
      // Another block than the one asked for.
      (q) => (q.blockStateCalls.length === 1 ? good : [block(1, BUY), block(2, SALE)]),
    ];
    for (const [i, bad] of nonsense.entries()) {
      let r: Rehearsal | null = null;
      await errorsOf(async () => void ({ r } = await ask(bad, undefined, bad)));
      assert.equal(r!.answer, "unread", `nonsense ${i}`);
      assert.equal(rehearsalRefusal(r!, "COIN")!.rule, "rehearsal-unread");
    }
  });

  it("is slow: it is not waited for", async () => {
    const never = node(() => new Promise(() => {}));
    const pub = node(plays(BUY));
    const r = await new BuyRehearsals({ timeoutMs: 20, publicNode: () => pub.client }).rehearse(never.client, buyOf(OVER_WETH));
    assert.equal(r.answer, "lands");
  });

  it("a node that is asked too often is given a moment, because the second one may be the same", async () => {
    const at: number[] = [];
    const answer: Answer = (q, a) => {
      at.push(performance.now());
      if (at.length === 1) throw Object.assign(new Error("Too Many Requests"), { status: 429 });
      return plays(BUY)(q, a);
    };
    const one = node(answer);
    const r = await new BuyRehearsals({ pauseMs: 80, publicNode: () => one.client }).rehearse(one.client, buyOf(OVER_WETH));
    assert.equal(r.answer, "lands");
    assert.ok(at[1]! - at[0]! >= 75, `${at[1]! - at[0]!} ms`);
  });

  it("MERRYMEN_RPC_FAILOVER=off: no other address is asked", async (t) => {
    const was = process.env.MERRYMEN_RPC_FAILOVER;
    t.after(() => { if (was === undefined) delete process.env.MERRYMEN_RPC_FAILOVER; else process.env.MERRYMEN_RPC_FAILOVER = was; });
    process.env.MERRYMEN_RPC_FAILOVER = "off";
    const said = await errorsOf(async () => {
      const { r, pub } = await ask(unknownMethod, undefined, plays(BUY));
      assert.equal(r.answer, "unread");
      assert.equal(pub.length, 0);
    });
    assert.doesNotMatch(said.join(), /undefined/);
  });

  it("while nobody answers no coin is proposed, for longer each time, and a buy somebody wants is asked after a minute", async () => {
    let now = 1_000_000, silent = true;
    const own = node((q, at) => { if (silent) throw new Error("gone"); return plays(BUY)(q, at); });
    const gate = new BuyRehearsals({ now: () => now, publicNode: () => own.client });
    const coins = Array.from({ length: 12 }, (_, i) => `0x${(i + 1).toString(16).padStart(40, "0")}` as Address);
    const buy = (token: Address) => gate.rehearse(own.client, { ...buyOf(OVER_WETH), token });
    const refused: [minute: number, coin: number][] = [];
    await errorsOf(async () => {
      for (let minute = 0; minute < 60; minute++, now += 60_000) {
        for (const [i, c] of coins.entries()) if (!gate.refusalFor(c)) assert.equal((await buy(c)).answer, "unread"), refused.push([minute, i]);
      }
    });
    assert.deepEqual(refused.map(([m]) => m), [0, 1, 6, 21, 36, 51], "and not every coin at every look");
    assert.ok(refused.every(([, i], n) => i !== refused[n - 1]?.[1]), "never the same one twice in a row, so that no single coin keeps all of them out");

    silent = false;
    assert.equal(gate.refusalFor(coins[11]!)!.answer, "unread");
    assert.equal((await buy(coins[11]!)).answer, "lands");
    assert.equal(gate.refusalFor(coins[10]!), null, "one answer ends it for all");
  });

  it("NOBODY BUYS is said once an hour, and no address with a key is in it", async () => {
    let now = 1_000_000;
    const keyed = throws(new Error("429 from https://robinhood-mainnet.g.alchemy.com/v2/s3cr3tk3yv4lu3"));
    const own = node(keyed);
    const pub = node(throws(new Error("429")));
    const gate = new BuyRehearsals({ now: () => now, pauseMs: 0, publicNode: () => pub.client });
    const said = await errorsOf(async () => {
      for (const minutes of [0, 2, 57, 2]) {
        now += minutes * 60_000;
        assert.equal((await gate.rehearse(own.client, buyOf(OVER_WETH))).answer, "unread");
      }
    });
    assert.equal(own.asked.length, 4, "asked again at each later look");
    assert.equal(said.length, 2, "at the first, and an hour later");
    assert.match(said[0]!, /NOBODY BUYS/);
    assert.match(said[0]!, /g\.alchemy\.com\/\[redacted\]/, "which node it was, and not its key");
    assert.doesNotMatch(said.join(), /s3cr3t/);
  });
});

describe("what is remembered", () => {
  const at = async (answer: Answer, t = buyOf(OVER_WETH)) => {
    let now = 1_000_000;
    const own = node(answer);
    const gate = new BuyRehearsals({ now: () => now, publicNode: () => own.client });
    await errorsOf(() => gate.rehearse(own.client, t));
    return { gate, own, wait: (ms: number) => void (now += ms) };
  };
  it("a coin that cannot be sold, as long as sell-lock remembers its own, and without another question", async () => {
    const { gate, own, wait } = await at(plays(LOCKED_BUY, LOCKED_SALE));
    wait(SELL_CHECK_TTL_MS.locked - 1);
    assert.equal(gate.refusalFor(COIN.toUpperCase().replace("0X", "0x"))!.answer, "cannot-be-sold");
    assert.equal((await gate.rehearse(own.client, buyOf(OVER_WETH))).answer, "cannot-be-sold");
    assert.equal(own.asked.length, 2);
    wait(1);
    assert.equal(gate.refusalFor(COIN), null);
  });
  it("an empty account says nothing about the coin, so not for long", async () => {
    const { gate, wait } = await at(plays(NO_MONEY));
    assert.ok(gate.refusalFor(COIN));
    wait(SELL_CHECK_TTL_MS.unknownTransient);
    assert.equal(gate.refusalFor(COIN), null);
  });
  it("a buy that lands is not remembered: the next one is run again", async () => {
    const { gate, own } = await at(plays(BUY));
    assert.equal(gate.refusalFor(COIN), null);
    await gate.rehearse(own.client, buyOf(OVER_WETH));
    assert.equal(own.asked.length, 4);
  });
});

describe("pretend money", () => {
  it("has its dollars put into the account for the simulation, and nothing else changed", async () => {
    const { r, own } = await ask(plays(BUY), buyOf(OVER_WETH, { pretend: true }));
    assert.equal(r.answer, "lands");
    // Read on the chain that day: this is where USDG keeps what this account has.
    const put = { [ACCOUNT]: { balance: numberToHex(10n ** 18n) }, [USDG]: { stateDiff: { "0xe99b0e4d5c744cdc58ae5872f60c5d427b8c8f50474cf01ec0a601048d31d088": word(PAID) } } };
    assert.deepEqual(own[0]!.q.blockStateCalls[0]!.stateOverrides, put);
    assert.deepEqual(own[1]!.q.blockStateCalls[1]!.stateOverrides, {}, "not again before the sale");
  });
  it("A ROUTE THAT A BUSY NODE DID NOT GIVE IS UNREAD, and keeps no coin from being proposed", async () => {
    const busy = createPublicClient({ chain: robinhoodChain, transport: custom({ request: async () => { throw new Error("429"); } }, { retryCount: 0 }) }) as unknown as PublicClient;
    const gate = new BuyRehearsals({ pauseMs: 0, publicNode: () => busy });
    const said = await errorsOf(async () => {
      assert.equal((await gate.rehearsePaper(busy, { account: ACCOUNT, token: COIN, amountIn: PAID, v4Keys: null })).answer, "unread");
      assert.equal((await gate.rehearse(busy, buyOf(OVER_WETH, { pretend: true }))).answer, "unread");
    });
    assert.equal(gate.refusalFor(COIN), null);
    assert.deepEqual(said, [], "and nobody is told that nobody buys");
  });
  it("A COIN THAT NO POOL SELLS IS NOT BOUGHT ON PRETEND MONEY EITHER, and is asked about again after ten minutes", async () => {
    let asked = 0;
    const poolless = createPublicClient({
      chain: robinhoodChain,
      transport: custom({ request: async () => { asked += 1; throw { code: 3, message: "execution reverted" }; } }, { retryCount: 0 }),
    }) as unknown as PublicClient;
    let now = 1_000_000;
    const gate = new BuyRehearsals({ now: () => now, pauseMs: 0, publicNode: () => poolless });
    const t = { account: ACCOUNT, token: COIN, amountIn: PAID, v4Keys: null };
    const r = await gate.rehearsePaper(poolless, t);
    assert.deepEqual(rehearsalRefusal(r, "COIN"), { rule: "no-route", detail: "not buying COIN: none of the pools I can use sells it" });
    const once = asked;
    assert.ok(once > 0);
    assert.equal((await gate.rehearsePaper(poolless, t)).answer, "no-way");
    assert.equal(asked, once, "the chain is not asked again at once");
    now += SELL_CHECK_TTL_MS.sellable;
    assert.equal(gate.refusalFor(COIN), null);
  });
});

/** Read from SOURCE as the other wiring tests do: what matters is where it is called. */
describe("index.ts wiring", () => {
  const SRC = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
  const at = SRC.indexOf("await rehearsals.rehearse(active.client");
  it("is on unless it is switched off", () => {
    assert.equal(buyRehearsalOn({}), true);
    assert.equal(buyRehearsalOn({ MERRYMEN_BUY_REHEARSAL: "1" }), true);
    assert.equal(buyRehearsalOn({ MERRYMEN_BUY_REHEARSAL: "0" }), false);
  });
  it("AFTER THE FENCE, BEFORE THE EXECUTOR, with the very calls the executor gets", () => {
    const fence = SRC.lastIndexOf("fence", SRC.lastIndexOf("THE BUY, TRIED WITHOUT MONEY", at));
    const exec = SRC.indexOf("exec = await (custody", at);
    assert.ok(at > 0 && fence > 0 && exec > at);
    const block = SRC.slice(SRC.lastIndexOf("THE BUY, TRIED WITHOUT MONEY", at), exec);
    assert.match(block, /buy: calls,/);
    assert.doesNotMatch(block, /calls = |calls\.(push|splice|unshift)/, "nothing is changed after it was tried");
    assert.match(block, /if \(refusal\) \{[\s\S]*releaseBudget\(\);[\s\S]*status: "rejected",\s*reject_rule: refusal\.rule,[\s\S]*\}\);\s*return;\s*\}/, "a refusal gives the budget back, is booked and returns");
  });
  it("A SALE IS NEVER ASKED: the same predicate as the test sale, with the exit flag, decides", () => {
    const guard = SRC.lastIndexOf("if (rehearse) {", at);
    assert.match(SRC, /const rehearse = askTheCoin && buyRehearsalOn\(\);/);
    assert.ok(guard > 0 && at - guard < 1_500);
    assert.match(SRC, /const askTheCoin = sellGateApplies\(\{\s*isExit,/);
    assert.equal(SRC.match(/rehearsals\.rehearse\(/g)!.length, 1);
    assert.equal(SRC.match(/rehearsals\.rehearsePaper\(/g)!.length, 1);
    const paper = SRC.lastIndexOf("let measuredPx", SRC.indexOf("rehearsals.rehearsePaper("));
    assert.match(SRC.slice(paper, SRC.indexOf("rehearsals.rehearsePaper(")), /intent\.sellToken\.toLowerCase\(\) === CASH\.USDG\.toLowerCase\(\) &&/, "nor a pretend one");
  });
  it("pretend money is refused only by a real no: when nobody could say it is filled as before, and says so", () => {
    const paper = SRC.slice(SRC.indexOf("rehearsals.rehearsePaper("), SRC.indexOf("PAPER FILL: same wall"));
    assert.match(paper, /if \(refusal && rehearsed\.answer !== "unread"\) \{/);
    assert.match(paper, /if \(rehearsed\.answer === "lands"\) \{[\s\S]*measuredPx = [\s\S]*\} else \{[\s\S]*could not be tried first/);
    assert.doesNotMatch(paper, /no-route/);
  });
  it("the vault's deadline leaves the time that trying it takes", () => {
    assert.match(SRC, /const trenchDeadline = BigInt\(Math\.floor\(Date\.now\(\)\/1000\)\+\(rehearse\?90:60\)\);/);
  });
  it("the candidate lists skip what it refused, and the connection takes its memory with it", () => {
    const fn = SRC.slice(SRC.indexOf("async function trenchCandidates()"), SRC.indexOf("Open trench positions, with the baseline"));
    assert.equal(fn.match(/rehearsals\.refusalFor\(/g)?.length, 2);
    const branch = SRC.indexOf("if (nextConn !== connKey) {");
    const reset = SRC.indexOf("rehearsals = new BuyRehearsals();", branch);
    assert.ok(reset > branch && reset < SRC.indexOf("trenchPoolCache = new TrencherPoolCache();", branch));
  });
});
