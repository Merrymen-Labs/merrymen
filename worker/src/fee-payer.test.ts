/**
 * A SALE DOES NOT WAIT FOR SOMEBODY ELSE'S BILL.
 *
 * The real executor over a real signed permission: only the chain, the bundler
 * and the sponsor are answered here, over HTTP, so that what is counted is what
 * a bundler was really sent.
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, beforeEach, describe, it } from "node:test";
import { createKernelAccount } from "@zerodev/sdk";
import { signerToEcdsaValidator } from "@zerodev/ecdsa-validator";
import { getEntryPoint, KERNEL_V3_3 } from "@zerodev/sdk/constants";
import { serializePermissionAccount, toPermissionValidator } from "@zerodev/permissions";
import { toTimestampPolicy } from "@zerodev/permissions/policies";
import { toECDSASigner } from "@zerodev/permissions/signers";
import { createPublicClient, encodeErrorResult, http, pad, toHex, type Address, type Hex } from "viem";
import { getUserOperationHash } from "viem/account-abstraction";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { robinhoodChain, WALL_POLICY_FLAG } from "../../packages/core/src/index";
import { createAgentExecutor, GasRefused, UserOpUnresolved, type AgentExecutor, type ExecuteHooks } from "./executor";
import { ASK_AGAIN_MS, bringsHome, FeeSponsor, nobodyPays, paidItself } from "./fee-payer";
import { outside } from "./fleet-wrong";
import { createSponsor, SponsorRefused } from "./paymaster";
import type { TradeIntent } from "./policy";
import { serviceTrouble } from "./rpc-error";
import { metered, resetGovernorForTest } from "./rpc-meter";

process.env.MERRYMEN_RPC_FAILOVER = "off"; // nothing here may ask a real chain
process.env.MERRYMEN_HOME = mkdtempSync(join(tmpdir(), "fee-payer-"));
const ENTRY = getEntryPoint("0.7");
const ACCOUNT = "0x1111111111111111111111111111111111111111" as Address;
const PAYMASTER = "0x9999999999999999999999999999999999999999" as Address;
const CALL = [{ to: "0x2222222222222222222222222222222222222222" as Address, value: 0n, data: "0xdeadbeef" as Hex }];
const SENDER = [{ inputs: [{ name: "sender", type: "address" }], name: "SenderAddressResult", type: "error" }] as const;

/** What the world does at the moment; each test sets what it needs. */
const world = {
  eth: 10n ** 18n,
  sponsor: "pays" as "pays" | "no at the quote" | "no at the operation" | "away",
  bundler: "works" as "works" | "away" | "unpaid",
  sent: [] as Array<Record<string, Hex>>,
  asked: 0,
};

const hashOf = (op: Record<string, Hex>) => getUserOperationHash({
  chainId: robinhoodChain.id, entryPointAddress: ENTRY.address, entryPointVersion: "0.7",
  userOperation: Object.fromEntries(Object.entries(op).map(([k, v]) =>
    [k, /gas|fee|nonce/i.test(k) ? BigInt(v) : v])) as never,
});

/** One call answered: the result, an error of the service's own, or a status that no JSON comes with. */
function answer(method: string, params: unknown[]): { result: unknown } | { error: object } | { status: number } {
  const n = (v: bigint | number) => ({ result: toHex(v) });
  if (method.startsWith("pm_")) {
    world.asked += 1;
    if (world.sponsor === "away") return { status: 503 };
    if (world.sponsor === "no at the quote" || (world.sponsor === "no at the operation" && method === "pm_getPaymasterData")) {
      return { error: { code: -32000, message: "insufficient balance to sponsor this user operation" } };
    }
    return { result: { paymaster: PAYMASTER, paymasterData: "0x", ...(method === "pm_getPaymasterStubData" ? { paymasterPostOpGasLimit: toHex(20_000) } : {}) } };
  }
  if (method.includes("UserOperation") || method === "eth_supportedEntryPoints") {
    if (world.bundler !== "works") return { status: world.bundler === "away" ? 503 : 402 };
    if (method === "eth_estimateUserOperationGas") {
      return { result: { preVerificationGas: toHex(60_000), verificationGasLimit: toHex(300_000), callGasLimit: toHex(400_000) } };
    }
    if (method === "eth_sendUserOperation") {
      const op = params[0] as Record<string, Hex>;
      world.sent.push(op);
      return { result: hashOf(op) };
    }
    if (method === "eth_getUserOperationReceipt") {
      const op = world.sent.at(-1)!;
      return { result: {
        userOpHash: params[0], sender: ACCOUNT, nonce: op.nonce, success: true, logs: [],
        actualGasCost: toHex(777), actualGasUsed: toHex(7), ...(op.paymaster ? { paymaster: op.paymaster } : {}),
        receipt: {
          transactionHash: pad("0xcd"), blockHash: pad("0xef"), blockNumber: "0x1", transactionIndex: "0x0", from: ACCOUNT, to: ACCOUNT,
          cumulativeGasUsed: "0x1", gasUsed: "0x1", effectiveGasPrice: "0x1", status: "0x1", logs: [], logsBloom: pad("0x0", { size: 256 }), contractAddress: null, type: "0x2",
        },
      } };
    }
    if (method === "pimlico_getUserOperationGasPrice") return { error: { code: -32601, message: "no such method" } };
  }
  if (method === "eth_chainId") return n(robinhoodChain.id);
  if (method === "eth_getCode") return { result: "0x" };
  if (method === "eth_getBalance") return n(world.eth);
  if (method === "eth_gasPrice" || method === "eth_maxPriorityFeePerGas") return n(1_000_000);
  if (method === "eth_blockNumber") return n(1);
  if (method === "eth_getBlockByNumber") return { result: { number: "0x1", baseFeePerGas: toHex(1_000_000), timestamp: "0x1", hash: pad("0xef"), transactions: [] } };
  if (method === "eth_call") {
    const { data } = params[0] as { data: Hex };
    if (data.startsWith("0x9b249f69")) return { error: { code: 3, message: "execution reverted", data: encodeErrorResult({ abi: SENDER, args: [ACCOUNT] }) } };
    // The EntryPoint's getNonce(sender, key): the key's first operation, which installs it.
    if (data.startsWith("0x35567e1a")) return { result: `0x${data.slice(-48)}${"0".repeat(16)}` };
    if (data.startsWith("0x70a08231")) return { result: pad("0x0") };
    return { error: { code: 3, message: "execution reverted" } };
  }
  return { error: { code: -32601, message: `nobody answers ${method} here` } };
}

const server = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    resetGovernorForTest(); // how fast a worker may read the chain is not asked here
    const asked = JSON.parse(body) as { id: number; method: string; params: unknown[] } | Array<{ id: number; method: string; params: unknown[] }>;
    const all = [asked].flat().map((q) => ({ id: q.id, a: answer(q.method, q.params) }));
    const refused = all.find((x) => "status" in x.a);
    if (refused) { res.statusCode = (refused.a as { status: number }).status; res.end("no"); return; }
    res.setHeader("content-type", "application/json");
    const out = all.map((x) => ({ jsonrpc: "2.0", id: x.id, ...x.a }));
    res.end(JSON.stringify(Array.isArray(asked) ? out : out[0]));
  });
});
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
after(() => { server.close(); rmSync(process.env.MERRYMEN_HOME!, { recursive: true, force: true }); });
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

/** A permission signed the way the browser signs one. */
async function permission(): Promise<string> {
  const client = createPublicClient({ chain: robinhoodChain, transport: http(url) });
  const key = generatePrivateKey();
  const sudo = await signerToEcdsaValidator(client, { signer: privateKeyToAccount(generatePrivateKey()), entryPoint: ENTRY, kernelVersion: KERNEL_V3_3 });
  const regular = await toPermissionValidator(client, {
    signer: await toECDSASigner({ signer: privateKeyToAccount(key) }), entryPoint: ENTRY, kernelVersion: KERNEL_V3_3,
    policies: [toTimestampPolicy({ validAfter: 1_800_000_000, validUntil: 1_800_086_400 })], flag: WALL_POLICY_FLAG,
  } as never);
  return serializePermissionAccount(await createKernelAccount(client, { entryPoint: ENTRY, kernelVersion: KERNEL_V3_3, plugins: { sudo, regular } }), key);
}
const serializedGrant = await permission();
const sponsor = () => createSponsor({ url, waitMs: 2_000 });
/** The same chain, asked for a receipt twice a second. */
const chain = { ...robinhoodChain, blockTime: 1_000 };
const executorWith = (sponsorQuotes?: () => boolean): Promise<AgentExecutor> =>
  createAgentExecutor({ chain, serializedGrant, bundlerUrl: url, rpcUrl: url, sponsor: sponsor(), ...(sponsorQuotes ? { sponsorQuotes } : {}) });

/** The hooks index.ts gives: the row before the send, and for what brings money home the leave to pay itself. */
function hooks(home: boolean) {
  const rows: Hex[] = [], refusals: string[] = [];
  const h: ExecuteHooks = {
    onSubmitted: async (hash) => { assert.equal(world.sent.length, 0, "the row is written before anything is sent"); rows.push(hash); },
    ...(home ? { ownGas: (e) => { refusals.push(e.rule); } } : {}),
  };
  return { h, rows, refusals };
}

beforeEach(() => { Object.assign(world, { eth: 10n ** 18n, sponsor: "pays", bundler: "works", sent: [], asked: 0 }); outside.well("fee-payer"); outside.well("bundler"); });

describe("a sponsor that pays", () => {
  it("pays, for a sale as for a buy, and the receipt says so", async () => {
    const { h, rows, refusals } = hooks(true);
    const done = await (await executorWith()).execute(CALL, h);
    assert.equal(done.gasPayer, "sponsor");
    assert.deepEqual([world.sent.length, rows.length, refusals.length], [1, 1, 0]);
    assert.equal(world.sent[0]!.paymaster?.toLowerCase(), PAYMASTER);
  });
});

describe("a sponsor that does not", () => {
  for (const [how, rule] of [["no at the quote", "sponsor-refused"], ["no at the operation", "sponsor-refused"], ["away", "sponsor-unreachable"]] as const) {
    it(`${how}: a sale goes out once, on the account's own ETH`, async () => {
      world.sponsor = how;
      const { h, rows, refusals } = hooks(true);
      const done = await (await executorWith()).execute(CALL, h);
      assert.equal(done.gasPayer, "owner");
      assert.deepEqual(refusals, [rule], "told once, and why");
      assert.equal(world.sent.length, 1, "one operation, and no second one");
      assert.equal(world.sent[0]!.paymaster, undefined, "nobody else is named in it");
      assert.deepEqual(rows, [done.userOpHash], "one row, of the operation that went out");
    });

    it(`${how}: a buy waits, and nothing is written or sent for it`, async () => {
      world.sponsor = how;
      const { h, rows } = hooks(false);
      await assert.rejects((await executorWith()).execute(CALL, h), (e: unknown) => e instanceof SponsorRefused && e.rule === rule);
      assert.deepEqual([world.sent.length, rows.length], [0, 0]);
    });
  }

  it("and a sale of an account without ETH is refused before anything is signed, by the name the owner's screens know", async () => {
    world.sponsor = "no at the operation"; world.eth = 0n;
    const { h, rows, refusals } = hooks(true);
    await assert.rejects((await executorWith()).execute(CALL, h), (e: unknown) => e instanceof GasRefused && e.rule === "prefund-short");
    assert.deepEqual([world.sent.length, rows.length, refusals.length], [0, 0, 1]);
  });

  it("nothing is tried a second time once a hash has been handed over", async () => {
    world.sponsor = "pays";
    let rows = 0;
    const executor = await executorWith();
    await assert.rejects(executor.execute(CALL, {
      ownGas: () => assert.fail("the sponsor has paid for this one"),
      onSubmitted: async () => { rows += 1; world.bundler = "away"; },
    }), (e: unknown) => e instanceof UserOpUnresolved);
    assert.equal(rows, 1);
  });

  it("the key is installed on the account's own ETH when a sale waits for it", async () => {
    world.sponsor = "no at the operation";
    const { h, refusals } = hooks(true);
    assert.equal((await (await executorWith()).installKey(h)).gasPayer, "owner");
    assert.deepEqual([world.sent.length, refusals.length], [1, 1]);
  });
});

describe("a sponsor that does not quote", () => {
  it("is not asked for an operation, and pays again as soon as it quotes, in the same process", async () => {
    let quotes = false;
    const executor = await executorWith(() => quotes);
    assert.equal((await executor.execute(CALL, hooks(false).h)).gasPayer, "owner", "as without a sponsor, a buy as well");
    assert.equal(world.asked, 0);
    world.sent = []; quotes = true;
    assert.equal((await executor.execute(CALL, hooks(false).h)).gasPayer, "sponsor");
  });

  it("is asked again after a quarter of an hour, not before, and not while it says yes", async () => {
    let now = 0;
    const payer = new FeeSponsor(sponsor(), { sender: ACCOUNT, entryPoint: ENTRY.address, chainId: robinhoodChain.id }, () => now);
    world.sponsor = "away";
    assert.equal((await payer.ask()).ok, false);
    assert.equal(payer.quotes, false);
    assert.deepEqual(outside.report().wrong.map((w) => [w.what, w.why]), [["fee-payer", "unreachable"]], "and we hear of it");
    const before = world.asked;
    now = ASK_AGAIN_MS - 1;
    assert.equal(await payer.askAgain(), false);
    assert.equal(world.asked, before, "not before");
    now = ASK_AGAIN_MS; world.sponsor = "no at the quote";
    assert.equal(await payer.askAgain(), false);
    assert.deepEqual(outside.report().wrong.map((w) => w.why), ["refused"]);
    now = 2 * ASK_AGAIN_MS; world.sponsor = "pays";
    assert.equal(await payer.askAgain(), true, "it quotes again");
    assert.deepEqual(outside.report().wrong, []);
    const after = world.asked;
    now = 9 * ASK_AGAIN_MS;
    assert.equal(await payer.askAgain(), false);
    assert.equal(world.asked, after, "a yes is not asked for again");
  });
});

describe("what brings money home", () => {
  const USDG = "0x00000000000000000000000000000000000000c0" as Address, COIN = "0x00000000000000000000000000000000000000c1" as Address;
  const limits = { cashToken: USDG };
  const as = (o: object) => o as TradeIntent;
  it("a sale, a way back from the vault and a transfer home; no buy and no deposit", () => {
    const none = new Map();
    assert.equal(bringsHome(as({ kind: "swap", sellToken: COIN, buyToken: USDG }), limits, none), true);
    assert.equal(bringsHome(as({ kind: "vault-withdraw" }), limits, none), true);
    assert.equal(bringsHome(as({ kind: "transfer" }), limits, none), true);
    assert.equal(bringsHome(as({ kind: "swap", sellToken: USDG, buyToken: COIN }), limits, none), false);
    assert.equal(bringsHome(as({ kind: "vault-deposit" }), limits, none), false);
    assert.equal(bringsHome(as({ kind: "energy-buy", sellToken: USDG, buyToken: COIN }), limits, none), false);
  });
  it("a curve sale out of a coin the book holds on that curve, and no other curve trade", () => {
    const curve = "0x00000000000000000000000000000000000000c2", weth = "0x00000000000000000000000000000000000000c3";
    const held = new Map([[COIN, { curve, quote: weth }]]) as never;
    assert.equal(bringsHome(as({ kind: "curve-trade", assetIn: COIN, assetOut: weth, curve }), limits, held), true);
    assert.equal(bringsHome(as({ kind: "curve-trade", assetIn: weth, assetOut: COIN, curve }), limits, held), false);
    assert.equal(bringsHome(as({ kind: "curve-trade", assetIn: COIN, assetOut: weth, curve }), limits, new Map()), false);
  });
});

describe("what the owner reads", () => {
  it("who paid, whose fault it is, and what helps, without a word of ours", () => {
    assert.match(paidItself("swap"), /^The sale went out, and its network fee was paid with this wallet's own ETH\./);
    const none = nobodyPays("transfer", ACCOUNT, "Robinhood Chain");
    assert.match(none, /^The transfer home could not be sent: nobody could pay its network fee\./);
    assert.match(none, new RegExp(`a little ETH on Robinhood Chain, sent to ${ACCOUNT}`));
    for (const text of [paidItself("swap"), none]) assert.doesNotMatch(text, /sponsor|paymaster|gas\b|prefund|userop/i);
  });
});

describe("the bundler, as the heartbeat hears of it", () => {
  it("away, or refusing us, and gone from the list as soon as it answers", async () => {
    const executor = await executorWith(() => false);
    world.bundler = "away";
    await assert.rejects(executor.execute(CALL, hooks(true).h), (e: unknown) => e instanceof GasRefused);
    assert.deepEqual(outside.report().wrong.map((w) => [w.what, w.why]), [["bundler", "unreachable"]]);
    world.bundler = "unpaid";
    await assert.rejects(executor.execute(CALL, hooks(true).h), (e: unknown) => e instanceof GasRefused);
    assert.deepEqual(outside.report().wrong.map((w) => [w.what, w.why]), [["bundler", "refused"]]);
    world.bundler = "works";
    await executor.execute(CALL, hooks(true).h);
    assert.deepEqual(outside.report().wrong, []);
  });

  it("and hearing it changes no answer: a listener that fails loses neither the hash nor the error", async () => {
    const said = new Error("no");
    const inner = ((_: unknown) => ({ request: async ({ method }: { method: string }) => { if (method === "bad") throw said; return "0xhash"; } })) as never;
    const heard: unknown[] = [];
    const t = metered(inner, "a-listener-that-fails", (e) => { heard.push(e); throw new Error("the listener's own fault"); })({} as never);
    assert.equal(await t.request({ method: "eth_sendUserOperation" } as never), "0xhash");
    await assert.rejects(t.request({ method: "bad" } as never) as Promise<unknown>, (e) => e === said);
    assert.deepEqual(heard, [null, said]);
  });

  it("an answer about the operation is not a fault of who gives it", () => {
    const status = (s: number) => Object.assign(new Error("HTTP request failed."), { name: "HttpRequestError", status: s });
    assert.equal(serviceTrouble(new Error("AA23 reverted")), null);
    assert.equal(serviceTrouble(status(400)), null);
    for (const s of [401, 402, 403, 404]) assert.equal(serviceTrouble(status(s)), "refused", String(s));
    for (const s of [408, 429, 500, 502, 503]) assert.equal(serviceTrouble(status(s)), "unreachable", String(s));
    assert.equal(serviceTrouble(Object.assign(new Error("Too Many Requests: Monthly capacity limit exceeded"), { status: 429 })), "refused", "a spent plan is not a busy minute");
    assert.equal(serviceTrouble(new Error("fetch failed")), "unreachable");
  });
});
