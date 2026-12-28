/**
 * A stand-in for the bundler. It does what the real one does for one agent: says what an operation needs, looks
 * whether it would pass, hands it to the EntryPoint from an account of the copy, and tells what became of it.
 * `mood` lets it fail the way real ones do.
 */
import { createServer, type Server } from "node:http";
import {
  BaseError, ContractFunctionRevertedError, createPublicClient, createWalletClient, encodeAbiParameters, encodeFunctionData, http, numberToHex, parseAbi, parseEventLogs,
  type Address, type Hex, type Log,
} from "viem";
import { entryPoint07Abi, entryPoint07Address, getUserOperationHash, toPackedUserOperation, type UserOperation } from "viem/account-abstraction";
import { privateKeyToAccount } from "viem/accounts";
import { robinhoodChain } from "../../packages/core/src/chain";
import { inOneRead } from "./door";
import { listen, readBody } from "./source";

type Op = UserOperation<"0.7">;
type Raw = Record<string, Hex | undefined>;
export type Mood =
  /** answers and settles */
  | "well"
  /** takes the operation, settles it, and says nothing of it until the mood changes */
  | "keeps-quiet"
  /** takes the operation and hangs up without an answer, settled or not */
  | "hangs-up" | "hangs-up-unsent"
  /** answers 429 to everything */
  | "too-many";

const BIG = 28_000_000n;
const VALIDATE = parseAbi(["function validateUserOp((address sender,uint256 nonce,bytes initCode,bytes callData,bytes32 accountGasLimits,uint256 preVerificationGas,bytes32 gasFees,bytes paymasterAndData,bytes signature) op,bytes32 hash,uint256 missing) returns (uint256)"]);

export class Bundler {
  mood: Mood = "well";
  url = "";
  /** Every operation it was handed, in order, also those it refused or answered with 429. */
  readonly handed: { nonce: bigint; taken: boolean }[] = [];
  /** Those it took: two with one nonce would be a trade ordered twice. */
  readonly taken: { hash: Hex; nonce: bigint; at: number; tx: Hex | null }[] = [];
  readonly asked = new Map<string, number>();
  onTaken: ((hash: Hex) => void) | null = null;
  private readonly estimates = new Map<string, Promise<unknown>>();
  private server: Server | null = null;
  private readonly payer;
  private readonly client;
  private readonly wallet;

  constructor(chainUrl: string, payer: Hex) {
    const transport = http(chainUrl, { timeout: 120_000, retryCount: 0 });
    this.payer = privateKeyToAccount(payer);
    this.client = createPublicClient({ chain: robinhoodChain, transport });
    this.wallet = createWalletClient({ chain: robinhoodChain, transport, account: this.payer });
  }

  async start(): Promise<void> {
    this.server = createServer(async (req, res) => {
      const q = JSON.parse(await readBody(req).catch(() => "{}")) as { id?: unknown; method?: string; params?: unknown[] };
      const method = q.method ?? "";
      this.asked.set(method, (this.asked.get(method) ?? 0) + 1);
      res.setHeader("content-type", "application/json");
      try {
        if (method === "eth_sendUserOperation") this.handed.push({ nonce: BigInt((q.params![0] as Raw).nonce!), taken: false });
        if (this.mood === "too-many") { res.statusCode = 429; return void res.end(JSON.stringify({ error: { message: "Too Many Requests" } })); }
        const result = await this.answer(method, q.params ?? []);
        if (method === "eth_sendUserOperation" && this.mood.startsWith("hangs-up")) return void res.destroy();
        res.end(JSON.stringify({ jsonrpc: "2.0", id: q.id, result }, (_k, v: unknown) => (typeof v === "bigint" ? numberToHex(v) : v)));
      } catch (e) {
        const { code = -32603, shortMessage, message } = e as { code?: number; shortMessage?: string; message?: string };
        const said = e instanceof BaseError ? e.walk((x) => x instanceof ContractFunctionRevertedError) : null, words = said instanceof ContractFunctionRevertedError ? said.data?.args?.map(String).join(" ") : null;
        res.end(JSON.stringify({ jsonrpc: "2.0", id: q.id, error: { code: typeof code === "number" ? code : -32603, message: words || shortMessage || message } }));
      }
    });
    // The path of the bundler we use, so that the worker asks this one for its fees as it asks that one.
    this.url = `${await listen(this.server)}/api/bundler/v2/${robinhoodChain.id}/rpc`;
  }

  stop(): void { this.server?.closeAllConnections(); this.server?.close(); }

  /** How many it was handed although one with their nonce had been taken: each a trade sent again, whatever became of it. */
  again(): number { return this.handed.filter((h, i) => this.handed.slice(0, i).some((b) => b.taken && b.nonce === h.nonce)).length; }

  private op(raw: Raw): Op {
    const n = (v: Hex | undefined) => (v === undefined ? 0n : BigInt(v));
    return {
      sender: raw.sender as Address, nonce: n(raw.nonce), callData: raw.callData!, signature: raw.signature ?? "0x",
      callGasLimit: n(raw.callGasLimit), verificationGasLimit: n(raw.verificationGasLimit), preVerificationGas: n(raw.preVerificationGas),
      maxFeePerGas: n(raw.maxFeePerGas), maxPriorityFeePerGas: n(raw.maxPriorityFeePerGas),
      ...(raw.factory && BigInt(raw.factory) > 0n ? { factory: raw.factory as Address, factoryData: raw.factoryData ?? "0x" } : {}),
    } as Op;
  }

  private async answer(method: string, params: unknown[]): Promise<unknown> {
    switch (method) {
      case "eth_chainId": return numberToHex(robinhoodChain.id);
      case "eth_supportedEntryPoints": return [entryPoint07Address];
      case "pimlico_getUserOperationGasPrice": {
        const base = (await this.client.getBlock()).baseFeePerGas ?? 0n, tip = 0n;
        const at = (pct: bigint) => ({ maxFeePerGas: (base * pct) / 100n + tip, maxPriorityFeePerGas: tip });
        return { slow: at(110n), standard: at(120n), fast: at(130n) };
      }
      // Whoever gave up waiting and asks again gets the answer that is on its way.
      case "eth_estimateUserOperationGas": {
        const key = JSON.stringify(params[0]), one = this.estimates.get(key) ?? this.estimate(this.op(params[0] as Raw)).finally(() => this.estimates.delete(key));
        this.estimates.set(key, one);
        return one;
      }
      case "eth_sendUserOperation": return this.take(this.op(params[0] as Raw), this.handed.at(-1)!);
      case "eth_getUserOperationReceipt": return this.mood === "well" ? this.receipt(params[0] as Hex) : null;
      case "eth_getUserOperationByHash": {
        const r = this.mood === "well" ? await this.receipt(params[0] as Hex) : null;
        return r && { entryPoint: entryPoint07Address, transactionHash: r.receipt.transactionHash, blockHash: r.receipt.blockHash, blockNumber: r.receipt.blockNumber };
      }
      default: throw Object.assign(new Error(`the method ${method} does not exist`), { code: -32601 });
    }
  }

  private hash(op: Op): Hex {
    return getUserOperationHash({ chainId: robinhoodChain.id, entryPointAddress: entryPoint07Address, entryPointVersion: "0.7", userOperation: op });
  }

  private async estimate(op: Op) {
    const packed = toPackedUserOperation({ ...op, verificationGasLimit: BIG, callGasLimit: BIG, preVerificationGas: 0n, maxFeePerGas: 0n, maxPriorityFeePerGas: 0n });
    const calls = [
      ...(op.factory ? [{ to: op.factory, data: op.factoryData! }] : []),
      { to: op.sender, data: encodeFunctionData({ abi: VALIDATE, functionName: "validateUserOp", args: [packed, this.hash(op), 0n] }) },
    ];
    // Each step is measured on what the steps before it left behind, so the last one comes with all of them.
    const all = await inOneRead(this.client, entryPoint07Address, [...calls, { to: op.sender, data: op.callData }]), last = all.pop()!;
    const wrong = (step: string, why: Hex) => { throw Object.assign(new Error(`UserOperation reverted during simulation with reason: ${step}${why}`), { code: -32521 }); };
    const failed = all.find((c) => !c.ok);
    if (failed) wrong("AA23 reverted ", failed.data);
    if (!last.ok) wrong("", last.data);
    const bytes = Buffer.from(encodeAbiParameters([{ type: "bytes" }, { type: "bytes" }, { type: "bytes" }], [packed.callData, packed.initCode, packed.signature]).slice(2), "hex");
    // As roomy as the real one was on this chain (worker/src/gas-limits.ts and first-enable-gas.ts keep its figures): with
    // less, a first buy would pass here that is refused out there. The 55,000 are the EntryPoint's own: the nonce and its pay.
    return {
      verificationGasLimit: ((all.reduce((sum, c) => sum + c.used, 0n) + 55_000n) * 135n) / 100n,
      callGasLimit: (last.used * 107n) / 100n,
      preVerificationGas: 42_000n + BigInt(bytes.reduce((sum, b) => sum + (b === 0 ? 10 : 40), 0)),
    };
  }

  private async take(op: Op, handed: { taken: boolean }): Promise<Hex> {
    const hash = this.hash(op);
    const args = [[toPackedUserOperation(op)], this.payer.address] as const;
    // It would not send what does not pass, and says why in the EntryPoint's words.
    await this.client.simulateContract({ account: this.payer, address: entryPoint07Address, abi: entryPoint07Abi, functionName: "handleOps", args, gas: 29_900_000n });
    const seen = { hash, nonce: op.nonce, at: Date.now(), tx: null as Hex | null };
    this.taken.push(seen);
    handed.taken = true;
    if (this.mood !== "hangs-up-unsent") {
      seen.tx = await this.wallet.writeContract({ address: entryPoint07Address, abi: entryPoint07Abi, functionName: "handleOps", args, gas: 29_900_000n });
    }
    this.onTaken?.(hash);
    return hash;
  }

  private async receipt(hash: Hex) {
    const tx = this.taken.find((t) => t.hash === hash)?.tx;
    const receipt = tx && (await this.client.request({ method: "eth_getTransactionReceipt", params: [tx] }));
    if (!receipt) return null;
    const event = parseEventLogs({ abi: entryPoint07Abi, eventName: "UserOperationEvent", logs: receipt.logs as unknown as Log[] }).find((l) => l.args.userOpHash === hash);
    if (!event) return null;
    const { sender, nonce, paymaster, success, actualGasCost, actualGasUsed } = event.args;
    return { userOpHash: hash, entryPoint: entryPoint07Address, sender, nonce, paymaster, success, actualGasCost, actualGasUsed, logs: receipt.logs, receipt };
  }
}
