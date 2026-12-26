/**
 * PAYING, OVER THE WIRE. The whole of `payFromBrowser` runs as it does in the browser; only `fetch` is a stand-in. Behind
 * it stands the part of a chain that decides: the entry point takes each place in line once, the dollars leave only when
 * it does, and its record says how each one ended.
 */
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { decodeFunctionData, encodeAbiParameters, encodeErrorResult, encodeEventTopics, encodeFunctionResult, parseAbi, type Hex } from "viem";
import { formatUserOperation, getUserOperationHash, type RpcUserOperation } from "viem/account-abstraction";
import { PLAN_TOKEN } from "../../../worker/src/plan/settings";
import { numberKey, payFromBrowser } from "./plan-pay";
import type { BrowserWallet } from "./recover-client";

const OWNER_KEY = ("0x" + "31".repeat(32)) as Hex, ACCOUNT = "0x05a198A677Fbcd8f5c168d397Fa7ef5eB6D65487" as Hex, TO = "0x1111111111111111111111111111111111111111" as Hex, POINT = "0x0000000071727De22E5E9d8BAf0edAc6f37da032" as Hex;
const PRICE = 15_000_000n, MASK = (1n << 64n) - 1n, hex = (n: bigint) => `0x${n.toString(16)}`, word = (s: string) => `0x${s.repeat(32)}` as Hex;
const NONCE = parseAbi(["function getNonce(address,uint192) view returns (uint256)"]), UINT = parseAbi(["function f() view returns (uint256)"]), WHO = parseAbi(["error SenderAddressResult(address sender)"]);
const EVENT = parseAbi(["event UserOperationEvent(bytes32 indexed userOpHash, address indexed sender, address indexed paymaster, uint256 nonce, bool success, uint256 actualGasCost, uint256 actualGasUsed)"]);
const wallet: BrowserWallet = { purpose: "spot", smartAccount: ACCOUNT, ownerKey: OWNER_KEY, chainId: 4663 }, pay = (nth = 1, fresh = false, held?: () => boolean) => payFromBrowser(wallet, { to: TO, usd6: PRICE, nth, fresh }, held);

/** The chain, and what is asked of it at the moment somebody signs. */
let dollars = 0n, ether = 0n, lost: "no" | "answer" | "everything" = "no", turns = false, blind = false, late = 0, signing: (() => Promise<unknown>) | null = null;
/** How many payments the server says it has counted, asked now. Null: it cannot say. */
let counted: number | null = 0;
const line = new Map<bigint, bigint>(), ended: { nonce: bigint; success: boolean; hash: Hex; tx: Hex }[] = [], sent: bigint[] = [];
const paid = () => ended.filter((e) => e.success).length;

function take(raw: RpcUserOperation<"0.7">): { result?: unknown; error?: unknown } {
  const op = formatUserOperation(raw), key = op.nonce >> 64n, seq = line.get(key) ?? 0n; sent.push(op.nonce);
  if ((op.nonce & MASK) !== seq) return { error: { code: -32500, message: "AA25 invalid account nonce" } };
  const hash = getUserOperationHash({ userOperation: op as never, chainId: 4663, entryPointAddress: POINT, entryPointVersion: "0.7" }), success = !turns && dollars >= PRICE;
  if (success) dollars -= PRICE; line.set(key, seq + 1n); ended.push({ nonce: op.nonce, success, hash, tx: word((0xa0 + ended.length).toString(16)) });
  return { result: hash };
}
function answer(method: string, params: unknown[]): { result?: unknown; error?: unknown } {
  switch (method) {
    case "eth_sendUserOperation": return take(params[0] as RpcUserOperation<"0.7">);
    case "eth_getUserOperationReceipt": { const e = lost === "no" ? ended.find((x) => x.hash === params[0]) : null; return { result: e ? { userOpHash: e.hash, sender: ACCOUNT, nonce: hex(e.nonce), actualGasCost: "0x1", actualGasUsed: "0x1", success: e.success, logs: [],
      receipt: { transactionHash: e.tx, blockHash: word("ef"), blockNumber: "0x1", transactionIndex: "0x0", from: ACCOUNT, to: ACCOUNT, cumulativeGasUsed: "0x1", gasUsed: "0x1", effectiveGasPrice: "0x1", status: "0x1", logs: [], logsBloom: `0x${"00".repeat(256)}`, contractAddress: null, type: "0x2" } } : null }; }
    case "eth_estimateUserOperationGas": { const op = params[0] as { nonce: Hex }, n = BigInt(op.nonce); return (n & MASK) === (line.get(n >> 64n) ?? 0n) ? { result: { preVerificationGas: hex(60_000n), verificationGasLimit: hex(300_000n), callGasLimit: hex(400_000n) } } : { error: { code: -32500, message: "AA25 invalid account nonce" } }; }
    case "eth_supportedEntryPoints": return { result: [POINT] };
    case "pimlico_getUserOperationGasPrice": { const t = { maxFeePerGas: "0x2", maxPriorityFeePerGas: "0x1" }; return { result: { slow: t, standard: t, fast: t } }; }
    case "eth_chainId": return { result: hex(4663n) }; case "eth_getCode": return { result: "0x" }; case "eth_getBalance": return { result: hex(ether) };
    case "eth_gasPrice": return { result: "0x1" }; case "eth_maxPriorityFeePerGas": return { result: "0x1" }; case "eth_blockNumber": return { result: hex(500n) };
    case "eth_getBlockByNumber": return { result: { number: "0x1", baseFeePerGas: "0x1", timestamp: "0x1", hash: word("ef") } };
    // The record may be some blocks behind the count, as with two machines of one provider.
    case "eth_getLogs": return blind ? { error: { code: -32005, message: "query limit" } } : { result: ended.slice(0, ended.length - late).map((e, i) => ({ address: POINT, blockHash: word("ef"), blockNumber: "0x64", logIndex: hex(BigInt(i)), transactionIndex: "0x0", transactionHash: e.tx, removed: false,
      topics: encodeEventTopics({ abi: EVENT, eventName: "UserOperationEvent", args: { userOpHash: e.hash, sender: ACCOUNT, paymaster: "0x0000000000000000000000000000000000000000" } }),
      data: encodeAbiParameters([{ type: "uint256" }, { type: "bool" }, { type: "uint256" }, { type: "uint256" }], [e.nonce, e.success, 1n, 1n]) })) };
    case "eth_call": {
      const { to, data } = params[0] as { to: Hex; data: Hex }, uint = (n: bigint) => ({ result: encodeFunctionResult({ abi: UINT, result: n }) });
      if (data.startsWith("0x9b249f69")) return { error: { code: 3, message: "execution reverted", data: encodeErrorResult({ abi: WHO, errorName: "SenderAddressResult", args: [ACCOUNT] }) } };
      if (data.startsWith("0x35567e1a")) { const key = decodeFunctionData({ abi: NONCE, data }).args[1]; return uint((key << 64n) | (line.get(key) ?? 0n)); }
      return data.startsWith("0x70a08231") ? uint(to.toLowerCase() === PLAN_TOKEN.toLowerCase() ? dollars : 0n) : { result: "0x" };
    }
    default: return { error: { code: -32601, message: `nobody answers ${method}` } };
  }
}

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } }), realFetch = globalThis.fetch, g = globalThis as { window?: unknown };
before(() => {
  g.window = { location: { origin: "https://app.example.test" } };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes("/api/recover/ticket")) { if (init?.method === "POST") return json({ smartAccount: ACCOUNT }); const wait = signing; signing = null; await wait?.(); return json({ nonce: "n", message: "recover" }); }
    if (url.endsWith("/api/grants")) return counted === null ? new Response(null, { status: 503 }) : json({ exists: true, grant: { smartAccount: ACCOUNT }, plan: { price: 15, payTo: TO, paid: counted, fresh: true } });
    const asked = JSON.parse(String(init?.body)) as { id: number; method: string; params: unknown[] } | { id: number; method: string; params: unknown[] }[], all = Array.isArray(asked) ? asked : [asked];
    if (lost === "everything" && all.some((a) => a.method === "eth_sendUserOperation")) throw new TypeError("network error");
    const out = all.map(({ id, method, params }) => ({ jsonrpc: "2.0", id, ...answer(method, params ?? []) })); return json(Array.isArray(asked) ? out : out[0]);
  }) as typeof fetch;
});
after(() => { globalThis.fetch = realFetch; delete g.window; });
beforeEach(() => { dollars = 100_000_000n; ether = 10n ** 15n; lost = "no"; turns = blind = false; late = 0; signing = null; counted = 0; line.clear(); ended.length = 0; sent.length = 0; });

describe("paying for an agent, over the wire", () => {
  it("one press: the price leaves once, under this payment's number, and the transaction is told", async () => {
    const r = await pay(); assert.deepEqual(r, { kind: "gone", tx: ended[0]!.tx }); assert.deepEqual([paid(), dollars], [1, 85_000_000n]);
    assert.equal((sent[0]! >> 64n) & 0xffffn, numberKey(1)); assert.equal(sent[0]! & MASK, 0n);
  });
  it("pressed again: nothing is signed, and the same transaction is told", async () => { const a = await pay(), b = await pay(); assert.deepEqual([b, paid(), sent.length], [a, 1, 1]); });
  it("another window pays while this one waits for its owner's signature: one payment", async () => {
    signing = () => pay(); const r = await pay();
    assert.equal(paid(), 1); assert.equal(dollars, 85_000_000n); assert.deepEqual(r, { kind: "gone", tx: ended[0]!.tx });
  });
  it("the same after one was turned back, where the place in line is the second one", async () => {
    turns = true; assert.deepEqual(await pay(), { kind: "none", why: "turned" }); turns = false;
    signing = () => pay(); const r = await pay(); assert.equal(paid(), 1); assert.equal(r.kind, "gone"); assert.equal((await pay()).kind, "gone"); assert.equal(paid(), 1);
  });
  it("the record is behind the count: nobody knows how the last one ended, so nothing is signed", async () => {
    turns = true; await pay(); turns = false; await pay(); assert.equal(paid(), 1); late = 1;
    assert.deepEqual(await pay(), { kind: "unsure" }); assert.deepEqual([paid(), sent.length], [1, 2]);
    late = 0; assert.deepEqual(await pay(), { kind: "gone", tx: ended[1]!.tx }); assert.equal(paid(), 1);
  });
  it("the record cannot be read at all: the same", async () => { await pay(); blind = true; assert.deepEqual(await pay(), { kind: "unsure" }); assert.equal(paid(), 1); });
  it("paid elsewhere longer ago than the record goes, and this page's answer is from before that: the server is asked once more, and nothing is signed", async () => {
    await pay(); late = 1; for (const now of [1, null]) { counted = now; assert.equal((await pay(1, true)).kind, "unsure"); assert.deepEqual([paid(), sent.length], [1, 1], String(now)); }
  });
  it("turned back that long ago, and the server says now that it counted none: the number is paid once", async () => {
    turns = true; await pay(); turns = false; late = 1; counted = 0; assert.equal((await pay(1, true)).kind, "gone"); assert.equal(paid(), 1);
  });
  it("turned back that long ago, and the server cannot say just now: nothing is signed, and nobody says that it went", async () => {
    turns = true; await pay(); turns = false; late = 1; counted = null; assert.deepEqual(await pay(1, true), { kind: "unsure" }); assert.deepEqual([paid(), sent.length], [0, 1]);
  });
  it("too few dollars, or no ETH: nothing is handed over", async () => {
    dollars = PRICE - 1n; assert.deepEqual(await pay(), { kind: "none", why: "dollars" }); dollars = PRICE; ether = 0n; assert.deepEqual(await pay(), { kind: "none", why: "ether" }); assert.equal(sent.length, 0);
  });
  it("somebody begins to take money out while the owner signs: nothing is handed over", async () => {
    let leaves = false; signing = async () => { leaves = true; }; assert.deepEqual(await pay(1, false, () => leaves), { kind: "none", why: "leaving" }); assert.deepEqual([sent.length, paid(), dollars], [0, 0, 100_000_000n]);
    leaves = false; assert.equal((await pay(1, false, () => leaves)).kind, "gone"); assert.equal(paid(), 1);
  });
  it("the next payment stands in a line of its own", async () => { await pay(1); await pay(2); await pay(2); assert.deepEqual([paid(), dollars], [2, 70_000_000n]); });
});
