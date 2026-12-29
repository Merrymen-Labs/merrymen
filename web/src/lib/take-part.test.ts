/**
 * A PART IS TAKEN OUT ONCE OR NOT AT ALL: with two windows, a reload, an answer that got lost, an agent that spends the
 * dollars meanwhile and "everything" pressed beside it. The chain here is the part of the real one that decides it: each
 * place in line goes through once, and the coin moves the exact sum or nothing.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createPublicClient, custom, decodeFunctionData, getAddress, parseAbi, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { signerToEcdsaValidator } from "@zerodev/ecdsa-validator";
import { toPermissionValidator } from "@zerodev/permissions";
import { toTimestampPolicy } from "@zerodev/permissions/policies";
import { toECDSASigner } from "@zerodev/permissions/signers";
import { createKernelAccount } from "@zerodev/sdk";
import { getEntryPoint, KERNEL_V3_3 } from "@zerodev/sdk/constants";
import { CASH, robinhoodChain } from "@merrymen/core";
import { numberKey, paymentCall } from "./plan-pay";
import { isRecoveryShape } from "./recovery-shape";
import { sponsoredShape } from "./sponsored-withdrawal-shape";
import { ledgerOf, paidFor, takePart, WAY_MS, whatBecame, type Ask, type Became, type Desk, type Ledger, type Slip } from "./take-part";

const ME = "0x3f5ce5fbfe3e9af3971dd833d26ba9b5c936f0be" as Hex, BOX = "0x00000000000000000000000000000000000000a1" as Hex, OWNER = 7n << 64n, $ = 1_000_000n;
const wire = (name: string, code?: number, message = "") => Object.assign(new Error(message), { name, ...(code === undefined ? {} : { code }) });

/** An account on a chain. `keeps` is what one browser wrote down; every window of it sees the same. */
class Chain {
  cash = 100n * $; held: bigint | null = 0n; ether = 10n ** 15n; at = OWNER + 4n; home = 0n; signed = 0; block = 1_000n; private ops = 0; keeps: Slip | null = null;
  record = new Map<bigint, { hash: Hex; success: boolean; tx: Hex; atMs: number }>(); waiting: { at: bigint; land(): void }[] = [];
  ledger: Ledger = { place: async () => this.at, took: async (at) => this.record.get(at) ?? null };
  desk(o: { drop?: "before" | "after"; hold?: boolean; no?: Error; build?: Error; mute?: boolean; leaving?: boolean; whileBuilt?: () => unknown; whileSigned?: () => unknown } = {}): Desk {
    return {
      account: BOX, kept: () => this.keeps, keep: (s) => { if (!o.mute) this.keeps = s; return !o.mute; }, leaving: () => o.leaving === true,
      look: async () => ({ at: this.at, block: this.block, cash: this.cash, held: this.held, ether: this.ether }),
      build: async ({ usd6, at }) => {
        await o.whileBuilt?.(); if (o.build) throw o.build; const hash = `0x${(++this.ops).toString(16).padStart(64, "0")}` as Hex;
        const land = () => { if (this.at !== at) return; const success = this.cash >= usd6; if (success) { this.cash -= usd6; this.home += usd6; } this.record.set(at, { hash, success, tx: hash, atMs: 5 }); this.at += 1n; };
        return { hash, sign: async () => { await o.whileSigned?.(); if (o.no) throw o.no; this.signed += 1; return { send: async () => {
          if (o.drop === "before") throw wire("HttpRequestError"); if (this.at !== at) throw wire("RpcRequestError", -32500, "AA25 invalid account nonce");
          if (this.waiting.some((w) => w.at === at)) throw wire("RpcRequestError", -32602, "replacement underpriced");
          assert.ok(this.keeps?.tries.some((t) => t.hash === hash), "it is written down before anybody has it");
          this.waiting.push({ at, land }); if (!o.hold) this.blocks(); if (o.drop === "after") throw wire("HttpRequestError");
        } }; } };
      },
    };
  }
  blocks() { for (const w of this.waiting.splice(0)) w.land(); }
  /** Another operation of the owner's: "everything", from another window. */
  sweep() { this.home += this.cash; this.cash = 0n; this.record.set(this.at, { hash: `0x${"f".repeat(64)}`, success: true, tx: `0x${"f".repeat(64)}`, atMs: 5 }); this.at += 1n; }
}
const ask = (c: Chain, usd: number, more: Partial<Ask> = {}): Ask => ({ usd6: BigInt(Math.round(usd * 1e6)), to: ME, at: c.at, paid: false, ...more });
const end = (c: Chain, now = Date.now()): Promise<Became> => whatBecame(c.ledger, c.keeps!, now);

describe("taking a part out", () => {
  it("the exact sum goes, once, and the rest stays", async () => {
    const c = new Chain(); assert.equal((await takePart(c.desk(), ask(c, 40.05))).kind, "way");
    assert.deepEqual([c.cash, c.home, c.signed], [59_950_000n, 40_050_000n, 1]); assert.deepEqual(await end(c), { kind: "arrived", usd6: 40_050_000n, to: ME, tx: c.keeps!.tries[0]!.hash, atMs: 5 });
  });
  it("no more than is free: the dollars there, less those of orders under way", async () => {
    const c = new Chain(); c.held = 70n * $; assert.deepEqual(await takePart(c.desk(), ask(c, 40)), { kind: "none", why: "free", free: 30n * $ }); assert.equal((await takePart(c.desk(), ask(c, 30))).kind, "way"); assert.equal(c.home, 30n * $);
    const d = new Chain(); d.held = 200n * $; assert.deepEqual(await takePart(d.desk(), ask(d, 1)), { kind: "none", why: "free", free: 0n });
    // What is on hold could not be read. That is not nothing.
    const e = new Chain(); e.held = null; assert.deepEqual(await takePart(e.desk(), ask(e, 1)), { kind: "none", why: "unread", free: null }); assert.deepEqual([d.signed, e.signed], [0, 0]);
  });
  it("the agent spends them while it is prepared: nothing is signed, and what is free now is told", async () => {
    const c = new Chain(); assert.deepEqual(await takePart(c.desk({ whileBuilt: () => { c.cash = 25n * $; } }), ask(c, 40)), { kind: "none", why: "free", free: 25n * $ }); assert.deepEqual([c.signed, c.keeps], [0, null]);
    // The house could not even work it out any more, for the same reason: it is that reason that is told.
    const d = new Chain(); assert.deepEqual(await takePart(d.desk({ whileBuilt: () => { d.cash = 25n * $; }, build: new Error("reverted") }), ask(d, 40, { paid: true })), { kind: "none", why: "free", free: 25n * $ });
  });
  it("the agent spends them in the very last second: the chain turns all of it back, and nothing was taken", async () => {
    const c = new Chain(); assert.equal((await takePart(c.desk({ whileSigned: () => { c.cash = 25n * $; } }), ask(c, 40))).kind, "way");
    assert.deepEqual([await end(c), c.cash, c.home], [{ kind: "none", stays: false, other: false }, 25n * $, 0n]);
  });
  it("two windows that looked at the same place: one of the two goes, and each knows which", async () => {
    for (const hold of [false, true]) {
      const c = new Chain(), a = ask(c, 40), b = ask(c, 20), both = await Promise.all([takePart(c.desk({ hold }), a), takePart(c.desk({ hold }), b)]); c.blocks();
      assert.equal(c.signed, 2, "both had signed"); assert.ok([40n * $, 20n * $].includes(c.home), String(c.home)); assert.ok(both.some((r) => r.kind === "way"));
      const e = await end(c); assert.ok(e.kind === "arrived" && e.usd6 === c.home); assert.equal(c.keeps!.tries.length, 2);
    }
  });
  it("another window took its part before this one pressed: the place is not the one that was looked at, so nothing is signed", async () => {
    const c = new Chain(), here = ask(c, 40); await takePart(c.desk(), ask(c, 40)); assert.deepEqual(await takePart(c.desk(), here), { kind: "none", why: "moved", free: 60n * $ }); assert.deepEqual([c.home, c.signed], [40n * $, 1]);
  });
  it("the answer got lost, the page is loaded anew and somebody presses again: one of the two goes", async () => {
    for (const drop of ["before", "after"] as const) for (const hold of [false, true]) {
      const c = new Chain(); assert.equal((await takePart(c.desk({ drop, hold }), ask(c, 40))).kind, "way"); const first = await end(c); assert.equal(first.kind, drop === "after" && !hold ? "arrived" : "way", `${drop} ${hold}`);
      // The page waits. Even one that did not would only take the same place again.
      await takePart(c.desk(), ask(c, 40)); c.blocks(); assert.equal(c.home, 40n * $, `${drop} ${hold}`);
      const last = await end(c); assert.equal(last.kind, "arrived");
    }
  });
  it("one that nobody carried did not go, and stays on the slip: a next one takes its place, and only one of them goes", async () => {
    const c = new Chain(); await takePart(c.desk({ hold: true }), ask(c, 40)); const late = Date.now() + WAY_MS + 1_000, old = c.waiting.splice(0);
    assert.equal((await end(c)).kind, "way"); assert.deepEqual(await end(c, late), { kind: "none", stays: true, other: false });
    await takePart(c.desk(), ask(c, 15)); for (const w of old) w.land(); assert.equal(c.home, 15n * $); const e = await end(c, late); assert.ok(e.kind === "arrived" && e.usd6 === 15n * $);
  });
  it("everything was sent beside it: one of the two, and a part that lost its place is not called arrived", async () => {
    const c = new Chain(); await takePart(c.desk({ hold: true }), ask(c, 40)); c.sweep(); c.blocks(); assert.equal(c.home, 100n * $); assert.deepEqual(await end(c), { kind: "none", stays: false, other: true });
    const d = new Chain(); assert.deepEqual(await takePart(d.desk({ leaving: true }), ask(d, 40)), { kind: "none", why: "leaving", free: null }); assert.deepEqual([d.keeps, d.home], [null, 0n]);
  });
  it("whoever is not heard is not guessed: a chain that does not answer, and a record that is behind", async () => {
    const c = new Chain(); await takePart(c.desk(), ask(c, 40)); const s = c.keeps!;
    assert.deepEqual(await whatBecame({ ...c.ledger, place: async () => { throw new Error("no answer"); } }, s), { kind: "unheard" }); assert.deepEqual(await whatBecame({ ...c.ledger, took: async () => null }, s), { kind: "unheard" }); assert.deepEqual(await whatBecame({ ...c.ledger, took: async () => { throw new Error("no answer"); } }, s), { kind: "unheard" });
  });
  it("a place that stayed open and was taken weeks later is found, asked for in pieces the node answers", async () => {
    const from = 148_000_000n, taken = from + 20_000_000n, head = taken + 5_000_000n, hash = `0x${"e".repeat(64)}` as Hex, spans: bigint[] = [];
    const pub = { readContract: async () => OWNER + 5n, getBlockNumber: async () => head, getBlock: async () => ({ timestamp: 9n }), getLogs: async ({ fromBlock, toBlock }: { fromBlock: bigint; toBlock: bigint }) => { spans.push(toBlock - fromBlock); return fromBlock <= taken && taken <= toBlock ? [{ args: { nonce: OWNER + 4n, userOpHash: hash, success: true }, blockNumber: taken, transactionHash: hash }] : []; } } as unknown as Parameters<typeof ledgerOf>[0];
    const s: Slip = { account: BOX, at: String(OWNER + 4n), block: String(from), sentMs: 1, tries: [{ hash, usd6: "4000000", to: ME }] };
    assert.deepEqual(await whatBecame(ledgerOf(pub, s), s), { kind: "arrived", usd6: 4n * $, to: ME, tx: hash, atMs: 9_000 }); assert.ok(spans.every((n) => n < 10_000_000n));
    assert.deepEqual(await whatBecame(ledgerOf(pub, { ...s, tries: [] }), { ...s, tries: [{ ...s.tries[0]!, hash: `0x${"a".repeat(64)}` }] }), { kind: "none", stays: false, other: true });
  });
  it("without a slip nothing is sent; without ETH, a signature, a sponsor or a chain nothing is either", async () => {
    const c = new Chain(), why = async (d: Desk, a = ask(c, 40)) => { const r = await takePart(d, a); return r.kind === "none" ? r.why : r.kind; };
    assert.equal(await why(c.desk({ mute: true })), "keep"); assert.equal(await why(c.desk({ no: wire("UserRejectedRequestError", 4001) })), "refused"); assert.equal(await why(c.desk({ build: new Error("AA21 didn't pay prefund") })), "ether"); assert.equal(await why(c.desk({ build: new Error("today's fees are used up") }), ask(c, 40, { paid: true })), "fee");
    assert.equal(await why({ ...c.desk(), look: async () => { throw new Error("no answer"); } }), "unread"); assert.equal(await why(c.desk(), ask(c, 0)), "refused"); c.ether = 0n; assert.equal(await why(c.desk()), "ether"); assert.deepEqual([c.home, c.cash], [0n, 100n * $]);
    // Where the house pays, no ETH is needed.
    assert.equal(await why(c.desk(), ask(c, 40, { paid: true })), "way"); assert.equal(c.home, 40n * $);
  });
  it("a plain no from the relay ends the waiting, and the hash stays written down all the same", async () => {
    const c = new Chain(), d = c.desk(), r = await takePart({ ...d, build: async (a) => { const op = await d.build(a); return { ...op, sign: async () => { await op.sign(); return { send: async () => { throw wire("RpcRequestError", -32_099, "this relay only carries withdrawals"); } }; } }; } }, ask(c, 40));
    assert.deepEqual(r, { kind: "none", why: "refused", free: null }); assert.deepEqual([c.keeps?.sentMs, c.keeps?.tries.length], [0, 1]); assert.deepEqual(await end(c), { kind: "none", stays: true, other: false });
  });
});

describe("what is signed", () => {
  it("is one transfer of the exact sum to the receiver, which the relay carries and the house pays for", async () => {
    const at = new URL("../../../node_modules/@zerodev/sdk/_esm/accounts/kernel/utils/ep0_7/encodeExecuteSingleCall.js", import.meta.url).href, { encodeExecuteSingleCall } = (await import(at)) as { encodeExecuteSingleCall(call: unknown, o: unknown): Hex | Promise<Hex> };
    const data = await encodeExecuteSingleCall(paymentCall(ME, 40_050_000n), { execType: "0x00" }); assert.deepEqual(isRecoveryShape(data), { ok: true, to: getAddress(ME), tokenLegs: 1, nativeLeg: false, classSweep: false, newCoinVault: false });
    assert.equal((await sponsoredShape(data, { to: new Set([ME]), coins: new Set([CASH.USDG.toLowerCase()]) })).ok, true);
  });
  it("what the house sends back is signed only if it is this one, in this place, and paid for", () => {
    const mine = { sender: BOX, nonce: OWNER + 4n, callData: "0x1234" as Hex }, n = "0x1" as Hex, op = { sender: BOX, nonce: `0x${mine.nonce.toString(16)}` as Hex, callData: mine.callData, callGasLimit: n, verificationGasLimit: n, preVerificationGas: n, maxFeePerGas: n, maxPriorityFeePerGas: n, paymaster: ME, paymasterData: "0xab" as Hex, paymasterVerificationGasLimit: n, paymasterPostOpGasLimit: n };
    assert.equal(paidFor(op, mine).nonce, mine.nonce);
    for (const other of [{ sender: ME }, { nonce: "0x5" as Hex }, { callData: "0x1235" as Hex }, { factory: ME, factoryData: "0x" as Hex }, { paymaster: `0x${"0".repeat(40)}` as Hex }]) assert.throws(() => paidFor({ ...op, ...other }, mine));
  });
  it("the owner's line and the agent's are two: the entry point counts them by themselves, and no payment stands in either", async () => {
    const asked: bigint[] = [], abi = parseAbi(["function getNonce(address,uint192) view returns (uint256)"]);
    const client = createPublicClient({ chain: robinhoodChain, transport: custom({ request: async ({ method, params }) => {
      if (method === "eth_chainId") return "0x1237"; if (method === "eth_getCode") return "0x"; if (method !== "eth_call") throw new Error(`nobody asks ${method}`);
      if (params[0].data.startsWith("0x35567e1a")) { asked.push(decodeFunctionData({ abi, data: params[0].data }).args[1]); return `0x${"0".repeat(64)}`; } throw new Error("execution reverted");
    } }) });
    const entryPoint = getEntryPoint("0.7"), of = (n: string) => privateKeyToAccount(`0x${n.padStart(64, "0")}`), at = { entryPoint, kernelVersion: KERNEL_V3_3 } as const, sudo = await signerToEcdsaValidator(client, { ...at, signer: of("1") });
    const regular = await toPermissionValidator(client, { ...at, signer: await toECDSASigner({ signer: of("2") }), policies: [toTimestampPolicy({ validAfter: 1, validUntil: 1_900_000_000 })] });
    const owner = await createKernelAccount(client, { ...at, plugins: { sudo }, address: BOX }), agent = await createKernelAccount(client, { ...at, plugins: { sudo, regular }, address: BOX });
    await owner.getNonce({ key: 0n }); await agent.getNonce(); await agent.getNonce({ key: 0n }); await owner.getNonce({ key: numberKey(1) }); assert.equal(asked.length, 4);
    const [mine, ...others] = asked; for (const o of others) assert.notEqual(o, mine);
    // Its second byte says who signs: nought is the owner, two is a permission. No key an agent may choose changes that byte.
    assert.equal((mine! >> 176n) & 0xffn, 0n); for (const o of others.slice(0, 2)) assert.equal((o >> 176n) & 0xffn, 2n);
  });
});
