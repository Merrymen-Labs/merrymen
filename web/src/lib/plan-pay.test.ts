/**
 * ONE PRESS IS ONE PAYMENT, also with two windows, a reload in between, and an answer that got lost. The chain here is
 * the part of the real one that decides it: each number goes through once, and dollars leave only when it does.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createPublicClient, custom, decodeFunctionData, parseAbi, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { signerToEcdsaValidator } from "@zerodev/ecdsa-validator";
import { createKernelAccount } from "@zerodev/sdk";
import { getEntryPoint, KERNEL_V3_3 } from "@zerodev/sdk/constants";
import { robinhoodChain } from "@merrymen/core";
import { PLAN_TOKEN } from "../../../worker/src/plan/settings";
import { became, numberKey, payOnce, paymentCall, refusedOutright, type Past, type Till } from "./plan-pay";
import { isRecoveryShape } from "./recovery-shape";

const PRICE = 15_000_000n, PLAN = "0x1111111111111111111111111111111111111111" as Hex;
const wire = (name: string, code?: number, message = "") => Object.assign(new Error(message), { name, ...(code === undefined ? {} : { code }) });

/** An account on a chain, and whoever stands at it: each window is one `till`. */
class Chain {
  dollars = 100_000_000n; ether = 10n ** 15n; paid = 0; signed = 0; private seq = new Map<bigint, { seq: number; past: Past }>(); private ops = 0;
  /** What was handed over and is not in a block yet. */
  waiting: { key: bigint; seq: number; hash: Hex; land(): void }[] = [];
  landed = new Map<Hex, { success: boolean; tx: Hex }>();
  at = (key: bigint) => this.seq.get(key) ?? { seq: 0, past: { kind: "free" } as Past };
  age(key: bigint) { this.seq.set(key, { ...this.at(key), past: { kind: "old" } }); }
  till(nth: number, o: { drop?: "before" | "after"; deaf?: boolean; hold?: boolean; turn?: boolean; no?: Error; /** What happens while its owner is asked to sign. */ meanwhile?: () => Promise<unknown> } = {}): Till {
    const key = numberKey(nth);
    return {
      past: async () => { const { seq, past } = this.at(key); return { at: BigInt(seq), past }; }, dollars: async () => this.dollars, ether: async () => this.ether, unpaid: async () => this.paid < nth,
      sign: async (at) => {
        if (o.no) throw o.no;
        await o.meanwhile?.();
        this.signed += 1;
        const seq = Number(at), hash = `0x${(++this.ops).toString(16).padStart(64, "0")}` as Hex;
        const land = () => {
          if (this.at(key).seq !== seq) return; // the chain takes each number once
          const success = !o.turn && this.dollars >= PRICE; if (success) { this.dollars -= PRICE; this.paid += 1; }
          this.landed.set(hash, { success, tx: hash }); this.seq.set(key, { seq: seq + 1, past: success ? { kind: "gone", tx: hash } : { kind: "turned" } });
        };
        return { hash, send: async () => {
          if (o.drop === "before") throw wire("HttpRequestError");
          if (this.at(key).seq !== seq) throw wire("RpcRequestError", -32500, "AA25 invalid account nonce");
          if (this.waiting.some((w) => w.key === key && w.seq === seq)) throw wire("RpcRequestError", -32602, "replacement underpriced");
          this.waiting.push({ key, seq, hash, land }); if (!o.hold) land();
          if (o.drop === "after") throw wire("HttpRequestError");
        } };
      },
      heard: async (hash) => (o.deaf ? null : this.landed.get(hash) ?? null),
    };
  }
  blocks() { for (const w of this.waiting.splice(0)) w.land(); }
}

describe("paying for an agent", () => {
  it("one press takes the price once", async () => {
    const c = new Chain(), r = await payOnce(c.till(1), PRICE);
    assert.equal(r.kind, "gone");
    assert.deepEqual([c.paid, c.dollars], [1, 85_000_000n]);
  });
  it("pressed again before the server counted it: nothing is even signed, and the transaction is known", async () => {
    const c = new Chain(), a = await payOnce(c.till(1), PRICE), b = await payOnce(c.till(1), PRICE);
    assert.deepEqual([b, c.paid, c.signed], [a, 1, 1]);
  });
  it("two windows at the same moment: one payment", async () => {
    const c = new Chain(), all = await Promise.all([payOnce(c.till(1), PRICE), payOnce(c.till(1), PRICE), payOnce(c.till(1, { hold: true }), PRICE)]);
    c.blocks();
    assert.equal(c.paid, 1);
    assert.ok(all.some((r) => r.kind === "gone"));
  });
  it("another window pays while this one waits for a signature: one payment, and this one knows of it", async () => {
    const c = new Chain(), here = await payOnce(c.till(1, { meanwhile: () => payOnce(c.till(1), PRICE) }), PRICE);
    assert.deepEqual([here.kind, c.paid, c.dollars], ["gone", 1, 85_000_000n]);
    // The other one was turned back instead: nothing left, and that is what is said.
    const d = new Chain(); assert.deepEqual(await payOnce(d.till(1, { meanwhile: () => payOnce(d.till(1, { turn: true }), PRICE) }), PRICE), { kind: "none", why: "turned" }); assert.equal(d.paid, 0);
  });
  it("what the record says: it went, it was turned back, or it is not in there yet", () => {
    const key = numberKey(3) << 64n, tx = `0x${"a".repeat(64)}` as Hex, said = (seq: bigint, success: boolean, of = key) => ({ nonce: of + seq, success, tx });
    assert.equal(became(key + 1n, []), null); assert.equal(became(key + 1n, [said(0n, true, numberKey(4) << 64n)]), null);
    assert.deepEqual(became(key + 1n, [said(0n, true)]), { kind: "gone", tx }); assert.deepEqual(became(key + 2n, [said(0n, false), said(1n, false)]), { kind: "turned" });
    // The count says that two were used and the record knows of the first only: nobody can say how the second ended.
    assert.deepEqual(became(key + 2n, [said(0n, false)]), { kind: "unknown" });
    // The record is ahead of the count: what went, went.
    assert.deepEqual(became(key + 1n, [said(0n, false), said(1n, true)]), { kind: "gone", tx });
  });
  it("nobody can say how the last one ended: nothing is signed, and that is told", async () => {
    const c = new Chain(), t = c.till(1); assert.deepEqual(await payOnce({ ...t, past: async () => ({ at: 1n, past: { kind: "unknown" } }) }, PRICE, true), { kind: "unsure" }); assert.equal(c.signed, 0);
  });
  it("the answer got lost, the page was loaded anew, and somebody presses again: one payment", async () => {
    for (const drop of ["before", "after"] as const) for (const hold of [false, true]) {
      const c = new Chain(), first = await payOnce(c.till(1, { drop, deaf: true, hold }), PRICE);
      assert.equal(first.kind, drop === "after" && !hold ? "gone" : "unsure", `${drop} ${hold}`);
      const second = await payOnce(c.till(1), PRICE);
      c.blocks();
      assert.equal(c.paid, 1, `${drop} ${hold}`);
      assert.equal(second.kind, drop === "after" && hold ? "unsure" : "gone");
      assert.equal((await payOnce(c.till(1), PRICE)).kind, "gone");
      assert.equal(c.paid, 1);
    }
  });
  it("the next one is another number, and is paid once too", async () => {
    const c = new Chain();
    await payOnce(c.till(1), PRICE); await payOnce(c.till(2), PRICE); await payOnce(c.till(2), PRICE);
    assert.equal(c.paid, 2);
  });
  it("turned back on the chain: nothing left, and the same number may be tried once more", async () => {
    const c = new Chain();
    assert.deepEqual(await payOnce(c.till(1, { turn: true }), PRICE), { kind: "none", why: "turned" });
    assert.deepEqual(await payOnce(new Proxy(c, {}).till(1, { turn: true, deaf: true }), PRICE), { kind: "unsure" });
    assert.equal((await payOnce(c.till(1), PRICE)).kind, "gone");
    assert.equal(c.paid, 1);
  });
  it("used too long ago to be seen: signed again only when the server has read every payment since", async () => {
    const c = new Chain(); await payOnce(c.till(1, { turn: true }), PRICE); c.age(numberKey(1));
    assert.deepEqual(await payOnce(c.till(1), PRICE, false), { kind: "gone", tx: null });
    assert.deepEqual([c.paid, c.signed], [0, 1]);
    assert.equal((await payOnce(c.till(1), PRICE, true)).kind, "gone");
    assert.equal(c.paid, 1);
  });
  it("too few dollars, no ETH, a chain nobody could read, a wallet that says no: nothing is handed over", async () => {
    const c = new Chain(); c.dollars = PRICE - 1n;
    assert.deepEqual(await payOnce(c.till(1), PRICE), { kind: "none", why: "dollars" });
    c.dollars = PRICE; c.ether = 0n;
    assert.deepEqual(await payOnce(c.till(1), PRICE), { kind: "none", why: "ether" });
    c.ether = 1n;
    assert.deepEqual(await payOnce(c.till(1, { no: wire("UserRejectedRequestError", 4001) }), PRICE), { kind: "none", why: "refused" });
    assert.deepEqual(await payOnce(c.till(1, { no: new Error("AA21 didn't pay prefund") }), PRICE), { kind: "none", why: "ether" });
    assert.deepEqual(await payOnce({ ...c.till(1), past: async () => { throw new Error("no answer"); } }, PRICE), { kind: "none", why: "unread" });
    assert.deepEqual([c.signed, c.paid, c.dollars], [0, 0, PRICE]);
  });
  it("somebody takes money out while this is being signed: it is not handed over, and the number is as it was", async () => {
    const c = new Chain(); let leaves = false, t = c.till(1, { meanwhile: async () => { leaves = true; } });
    assert.deepEqual(await payOnce({ ...t, held: () => leaves }, PRICE), { kind: "none", why: "leaving" }); assert.deepEqual([c.signed, c.waiting.length, c.paid, c.dollars], [1, 0, 0, 100_000_000n]);
    // Once that is settled the same number is paid, once.
    t = c.till(1); assert.equal((await payOnce({ ...t, held: () => false }, PRICE)).kind, "gone"); assert.equal(c.paid, 1);
  });
  it("a refusal is told from a line that dropped, and from one that is already on its way", () => {
    assert.equal(refusedOutright(wire("RpcRequestError", -32_099, "this relay only carries withdrawals")), true);
    assert.equal(refusedOutright(Object.assign(new Error("x"), { cause: wire("RpcRequestError", -32_521, "reverted") })), true);
    for (const e of [wire("HttpRequestError", 500), wire("TimeoutError"), wire("RpcRequestError", -32_602, "replacement underpriced"), wire("RpcRequestError", -32_602, "already known"), new Error("?"), null]) assert.equal(refusedOutright(e), false);
  });
  it("numbers never fall on the one that taking money out and renewing use, and fit into two bytes", () => {
    const seen = new Set(Array.from({ length: 2_000 }, (_, n) => numberKey(n)));
    assert.equal(seen.size, 2_000);
    for (const n of [0, 1, 20_479, 20_480, 1_000_000]) assert.ok(numberKey(n) >= 0x5000n && numberKey(n) <= 0xffffn);
  });
  it("the relay carries it as what it is: one transfer of dollars to one address", async () => {
    const at = new URL("../../../node_modules/@zerodev/sdk/_esm/accounts/kernel/utils/ep0_7/encodeExecuteSingleCall.js", import.meta.url).href;
    const { encodeExecuteSingleCall } = (await import(at)) as { encodeExecuteSingleCall(call: unknown, o: unknown): Hex | Promise<Hex> };
    const call = paymentCall(PLAN, PRICE), data = await encodeExecuteSingleCall(call, { execType: "0x00" });
    assert.equal(call.to, PLAN_TOKEN);
    assert.deepEqual(isRecoveryShape(data), { ok: true, to: PLAN, tokenLegs: 1, nativeLeg: false, classSweep: false, newCoinVault: false });
  });
  it("the number stands in the nonce the chain keeps for the owner's own signature, beside the one everything else uses", async () => {
    const asked: bigint[] = [], abi = parseAbi(["function getNonce(address,uint192) view returns (uint256)"]);
    const client = createPublicClient({ chain: robinhoodChain, transport: custom({ request: async ({ method, params }) => {
      if (method === "eth_chainId") return "0x1237";
      if (method === "eth_call") { asked.push(decodeFunctionData({ abi, data: params[0].data }).args[1]); return `0x${"0".repeat(64)}`; }
      throw new Error(`nobody asks ${method}`);
    } }) });
    const entryPoint = getEntryPoint("0.7"), sudo = await signerToEcdsaValidator(client, { signer: privateKeyToAccount(`0x${"1".padStart(64, "0")}`), entryPoint, kernelVersion: KERNEL_V3_3 });
    const account = await createKernelAccount(client, { entryPoint, kernelVersion: KERNEL_V3_3, plugins: { sudo }, index: 0n, address: "0x00000000000000000000000000000000000000a1" });
    await account.getNonce(); await account.getNonce({ key: numberKey(3) });
    assert.equal(asked.length, 2);
    assert.equal(asked[0]! & 0xffffn, 0n);
    assert.equal(asked[1]!, asked[0]! | 0x5003n);
  });
});
