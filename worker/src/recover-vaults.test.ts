/**
 * EVERYTHING COMES HOME, out of every place an account's money can lie in, and
 * what does not is named. Played on a small chain that carries the operations
 * out: the engine is the real one, from the plan to the signed operation.
 */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { decodeAbiParameters, decodeFunctionData, encodeAbiParameters, encodeErrorResult, erc20Abi, parseAbi, toEventSelector, type Address, type Hex } from "viem";
import { CASH, PONS_CLASS_VAULT_FACTORY, PONS_CLASS_VAULT_FACTORY_V2, TRENCHER_VAULT_ABI, robinhoodChain, shortAddress } from "../../packages/core/src/index";
import { ownerFromPrivateKey, planRecovery, recoverFunds } from "./recover";
import { CLASS_SWEPT_TOPIC } from "./venues/class-log";

const ACCOUNT = "0x05a198A677Fbcd8f5c168d397Fa7ef5eB6D65487" as Address;
const HOME = `0x${"8e".repeat(20)}` as Address;
const KEY = `0x${"27".repeat(32)}` as Hex, OWNER = ownerFromPrivateKey(KEY);
const CLASS_FACTORY = (PONS_CLASS_VAULT_FACTORY_V2[robinhoodChain.id] ?? PONS_CLASS_VAULT_FACTORY[robinhoodChain.id])!.toLowerCase();
const CLASS_VAULT = `0x${"c1".repeat(20)}`, NEW_VAULT = `0x${"f4".repeat(20)}`, NEW_FACTORY = `0x${"fa".repeat(20)}`;
const USDG = CASH.USDG.toLowerCase(), coin = (n: number) => `0x${(0xabc000 + n).toString(16).padStart(40, "0")}`;
const hex = (n: bigint) => `0x${n.toString(16)}` as Hex, word = (type: string, v: unknown) => encodeAbiParameters([{ type }] as never, [v] as never);
const KERNEL = parseAbi(["function execute(bytes32 mode, bytes execution) payable"]), VAULTS = parseAbi(["function sweep(address token)", "function recover(address token)"]);
const BATCH = [{ type: "tuple[]", components: [{ name: "to", type: "address" }, { name: "value", type: "uint256" }, { name: "data", type: "bytes" }] }] as const;

type Said = "no answer" | "lost" | "turned back" | "hiccup" | undefined;
/** `holds[token][who]`, as the test sets it up and the operations change it. */
class Chain {
  holds = new Map<string, Map<string, bigint>>();
  eth = 10n ** 17n;
  /** Coins that do not let themselves be moved: said when asked alone, in an operation only, on the chain only. */
  stuck = new Set<string>();
  shy = new Set<string>();
  sly = new Set<string>();
  owner: string = ACCOUNT;
  /** Contracts that do not answer, and those of which it is said that there is none. */
  mute = new Set<string>();
  gone = new Set<string>();
  /** Tokens that are there even while they do not answer. */
  real = new Set<string>();
  /** What is said to lie in the account, where that is not the truth. Null: no answer. */
  says: (token: string, truth: bigint) => bigint | null = (_, truth) => truth;
  /** What the vaults wrote down when they gave something back, and whether anybody lets it be read. */
  past: { vault: string; token: string; raw: bigint; block?: bigint }[] = [];
  /** True: of nobody. An address: of this one. */
  deaf: boolean | string = false;
  head = 1n;
  /** Whether the relay in front of the bundler carries a vault's `recover`. */
  relayed = true;
  ops: { to: string; data: Hex; value: bigint }[][] = [];
  /** What is heard of the first, the second … operation. */
  said: Said[] = [];
  asked = 0;
  private outcome = new Map<string, { success: boolean; said: Said; polls: number }>();

  of(token: string, who: string): bigint {
    return this.holds.get(token.toLowerCase())?.get(who.toLowerCase()) ?? 0n;
  }
  put(token: string, who: string, raw: bigint): this {
    const t = token.toLowerCase();
    if (!this.holds.has(t)) this.holds.set(t, new Map());
    this.holds.get(t)!.set(who.toLowerCase(), raw);
    return this;
  }
  legs(callData: Hex) {
    const [mode, execution] = decodeFunctionData({ abi: KERNEL, data: callData }).args;
    if (mode.startsWith("0x01")) return decodeAbiParameters(BATCH, execution)[0].map((c) => ({ to: c.to.toLowerCase(), value: c.value, data: c.data }));
    const b = execution.slice(2);
    return [{ to: `0x${b.slice(0, 40)}`.toLowerCase(), value: BigInt(`0x${b.slice(40, 104)}`), data: `0x${b.slice(104)}` as Hex }];
  }
  /** All of an operation or nothing of it, like the chain; `trial` puts everything back. */
  run(callData: Hex, trial: boolean): boolean {
    const before = new Map([...this.holds].map(([t, m]) => [t, new Map(m)])), eth = this.eth, gave: Chain["past"] = [];
    const move = (token: string, from: string, to: string, raw: bigint) => {
      const t = token.toLowerCase();
      if (this.stuck.has(t) || this.shy.has(t) || (!trial && this.sly.has(t)) || this.of(t, from) < raw) throw new Error("reverted");
      this.put(t, from, this.of(t, from) - raw).put(t, to, this.of(t, to) + raw);
    };
    let done = true;
    try {
      for (const l of this.legs(callData)) {
        this.eth -= l.value;
        if (this.eth < 0n) throw new Error("reverted");
        if (l.data === "0x") continue;
        if ([CLASS_VAULT, NEW_VAULT].includes(l.to)) {
          const token = decodeFunctionData({ abi: VAULTS, data: l.data }).args[0];
          gave.push({ vault: l.to, token: token.toLowerCase(), raw: this.of(token, l.to) });
          move(token, l.to, ACCOUNT, this.of(token, l.to));
        } else {
          const [to, raw] = decodeFunctionData({ abi: erc20Abi, data: l.data }).args as [string, bigint];
          move(l.to, ACCOUNT, to, raw);
        }
      }
    } catch {
      done = false;
    }
    if (trial || !done) [this.holds, this.eth] = [before, eth];
    else this.past.push(...gave);
    return done;
  }
  carryOut(callData: Hex): string {
    const said = this.said[this.ops.length], hash = `0x${(this.ops.length + 1).toString(16).padStart(64, "0")}`;
    this.ops.push(this.legs(callData));
    this.eth -= 10n ** 14n;
    this.outcome.set(hash, { success: said !== "turned back" && said !== "lost" && this.run(callData, false), said, polls: 0 });
    return hash;
  }
  receipt(hash: string): unknown {
    const o = this.outcome.get(hash)!;
    if (o.said === "no answer" || o.said === "lost" || (o.said === "hiccup" && o.polls++ < 1)) return undefined;
    return { userOpHash: hash, sender: ACCOUNT, nonce: "0x0", actualGasCost: "0x1", actualGasUsed: "0x1", success: o.success, logs: [],
      receipt: { transactionHash: hash, blockHash: hash, blockNumber: "0x1", transactionIndex: "0x0", from: ACCOUNT, to: ACCOUNT, cumulativeGasUsed: "0x1", gasUsed: "0x1",
        effectiveGasPrice: "0x1", status: "0x1", logs: [], logsBloom: `0x${"00".repeat(256)}`, contractAddress: null, type: "0x2" } };
  }
  /** Null for a call that is turned back. */
  call(to: string, data: string): Hex | { sender: true } | null {
    const arg = () => `0x${data.slice(34, 74)}`.toLowerCase();
    if (this.mute.has(to)) return null;
    switch (data.slice(0, 10)) {
      case "0x9b249f69": return { sender: true };
      case "0x35567e1a": return word("uint256", 0n);
      case "0x70a08231": { const truth = this.of(to, arg()), said = arg() === ACCOUNT.toLowerCase() ? this.says(to, truth) : truth; return said === null ? null : word("uint256", said); }
      case "0x313ce567": return word("uint8", to === USDG ? 6 : 9);
      case "0x8da5cb5b": return word("address", this.owner);
      case "0x9d63848a": return word("address[]", [...this.holds.keys()].filter((t) => t !== USDG && this.of(t, NEW_VAULT) > 0n));
      case "0x0cd865ec": return this.stuck.has(arg()) ? null : "0x";
      // vaultFor(account), and a factory that never made one for it says so.
      case "0x3d77cdcf": return word("address", to === CLASS_FACTORY ? CLASS_VAULT : to === NEW_FACTORY ? NEW_VAULT : `0x${"00".repeat(20)}`);
      default: return "0x";
    }
  }
}

let chain = new Chain();
const server = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const one = ({ id, method, params }: { id: number; method: string; params: unknown[] }) => {
      const ok = (result: unknown) => ({ jsonrpc: "2.0", id, result }), no = (message: string, data?: string, code = 3) => ({ jsonrpc: "2.0", id, error: { code, message, data } });
      if (method === "eth_call") {
        const { to, data } = params[0] as { to: string; data: string }, r = chain.call(to.toLowerCase(), data);
        if (r === null) return no("execution reverted");
        if (typeof r === "string") return ok(r);
        return no("execution reverted", encodeErrorResult({ abi: parseAbi(["error SenderAddressResult(address sender)"]), errorName: "SenderAddressResult", args: [ACCOUNT] }));
      }
      if (method.includes("UserOperation") && !method.includes("Receipt") && !chain.relayed && chain.legs((params[0] as { callData: Hex }).callData).some((l) => l.to === NEW_VAULT)) return no("this relay only carries withdrawals", undefined, -32099);
      switch (method) {
        case "eth_sendUserOperation": return ok(chain.carryOut((params[0] as { callData: Hex }).callData));
        case "eth_getUserOperationReceipt": { chain.asked += 1; const r = chain.receipt(String(params[0])); return r === undefined ? no("busy") : ok(r); }
        case "eth_estimateUserOperationGas": return !chain.run((params[0] as { callData: Hex }).callData, true) ? no("UserOperation reverted during simulation with reason: 0x", "0x", -32521) : ok({ preVerificationGas: "0x1", verificationGasLimit: "0x1", callGasLimit: "0x1" });
        case "eth_supportedEntryPoints": return ok(["0x0000000071727De22E5E9d8BAf0edAc6f37da032"]);
        case "pimlico_getUserOperationGasPrice": return ok(Object.fromEntries(["slow", "standard", "fast"].map((k) => [k, { maxFeePerGas: "0x2", maxPriorityFeePerGas: "0x1" }])));
        case "eth_chainId": return ok(hex(BigInt(robinhoodChain.id)));
        case "eth_getCode": { const at = String(params[0]).toLowerCase(); return ok(([NEW_VAULT, NEW_FACTORY].includes(at) || chain.real.has(at)) && !chain.gone.has(at) ? "0xfe" : "0x"); }
        case "eth_getBalance": return ok(hex(chain.eth));
        case "eth_gasPrice": return ok(hex(10n ** 9n));
        case "eth_getLogs": {
          const q = params[0] as { address: string; fromBlock: Hex; toBlock: Hex }, from = BigInt(q.fromBlock), to = BigInt(q.toBlock);
          if (chain.deaf === true || chain.deaf === q.address.toLowerCase() || to - from >= 10_000_000n) return no("this range is too wide", undefined, -32602);
          const at = (params[0] as { address: string }).address.toLowerCase(), hash = `0x${"ab".repeat(32)}`;
          return ok(chain.past.filter((p) => p.vault === at && (p.block ?? 1n) >= from && (p.block ?? 1n) <= to).map((p, i) => ({ address: at, topics: [at === NEW_VAULT ? toEventSelector("Recovered(address,uint256)") : CLASS_SWEPT_TOPIC, word("address", p.token)], data: word("uint256", p.raw), blockNumber: "0x1", blockHash: hash, transactionHash: hash, transactionIndex: "0x0", logIndex: hex(BigInt(i)), removed: false })));
        }
        case "eth_blockNumber": return ok(hex(chain.head));
        case "eth_getBlockByNumber": return ok({ number: "0x1", baseFeePerGas: "0x1", timestamp: "0x1", hash: `0x${"ef".repeat(32)}` });
        default: return ok("0x1");
      }
    };
    const said = JSON.parse(body);
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(Array.isArray(said) ? said.map(one) : one(said)));
  });
});
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
after(() => server.close());
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

const base = { chain: robinhoodChain, owner: OWNER, rpcUrl: url, expectedSmartAccount: ACCOUNT };
const fetchAll = (more: Partial<Parameters<typeof recoverFunds>[0]> = {}) => recoverFunds({ ...base, bundlerUrl: url, to: HOME, waitMs: 1_500, newCoinVault: { vault: NEW_VAULT }, ...more });
const nowhere = () => [...chain.holds].flatMap(([t, m]) => [...m].filter(([who, raw]) => raw > 0n && who !== HOME.toLowerCase()).map(([who]) => `${t}@${who}`));

describe("the vault for new coins", () => {
  it("IS EMPTIED INTO THE ACCOUNT AND THEN GOES HOME with everything else", async () => {
    chain = new Chain().put(coin(1), NEW_VAULT, 700n).put(coin(2), NEW_VAULT, 5n).put(coin(2), ACCOUNT, 3n).put(USDG, NEW_VAULT, 2_000_000n).put(USDG, ACCOUNT, 20_000_000n);
    const plan = await planRecovery({ ...base, newCoinVault: { vault: NEW_VAULT } });
    assert.deepEqual(plan.unreadable, []);
    assert.deepEqual(plan.newCoinVault!.holdings.map((h) => [h.symbol, h.raw, h.amount]).sort(), [["USDG", 2_000_000n, "2"], [shortAddress(coin(1)), 700n, "0.0000007"], [shortAddress(coin(2)), 5n, "0.000000005"]].sort());
    const done = await fetchAll({ extraTokens: [{ address: coin(2), symbol: "" }] });
    assert.deepEqual(nowhere(), []);
    assert.deepEqual([chain.of(coin(1), HOME), chain.of(coin(2), HOME), chain.of(USDG, HOME)], [700n, 8n, 22_000_000n]);
    assert.equal(chain.ops.length, 2);
    assert.deepEqual(done.skipped, []);
    assert.equal(done.balances.length, 3, "one row a token, with all of it");
    assert.ok(done.nativeSweptWei > 0n && done.nativeSweptWei + done.nativeReservedWei < 10n ** 17n, "worked out after the first step was paid");
  });

  it("is found by its factory when no permission names it, and nobody else's is touched", async () => {
    chain = new Chain().put(coin(1), NEW_VAULT, 7n);
    assert.equal((await fetchAll({ newCoinVault: { factory: NEW_FACTORY } })).balances.length, 1);
    assert.equal(chain.of(coin(1), HOME), 7n);
    chain = new Chain().put(coin(1), NEW_VAULT, 7n);
    chain.owner = `0x${"66".repeat(20)}`;
    const plan = await planRecovery({ ...base, newCoinVault: { vault: NEW_VAULT } });
    assert.deepEqual([plan.newCoinVault!.vault, plan.newCoinVault!.holdings, plan.unreadable], [null, [], ["the vault for new coins"]]);
    assert.match(plan.newCoinVault!.note!, /belongs to another account/);
    await fetchAll();
    assert.equal(chain.of(coin(1), NEW_VAULT), 7n);
    // Not there, or nobody asked: said as two things.
    assert.equal((await planRecovery({ ...base, newCoinVault: { vault: CLASS_VAULT } })).newCoinVault, null);
    assert.ok(!("newCoinVault" in (await planRecovery(base))));
  });

  it("A COIN THAT WILL NOT MOVE STOPS NO OTHER, and is named", async () => {
    chain = new Chain().put(coin(1), NEW_VAULT, 700n).put(coin(2), NEW_VAULT, 5n).put(USDG, ACCOUNT, 1n);
    chain.stuck.add(coin(2));
    const done = await fetchAll();
    assert.deepEqual(nowhere(), [`${coin(2)}@${NEW_VAULT}`]);
    assert.deepEqual(done.skipped.map((s) => s.symbol), [shortAddress(coin(2))]);
    assert.match(done.skipped[0]!.reason, /does not let itself be moved out of the vault\. It is still in the vault 0xf4/);
    assert.ok(done.nativeSweptWei > 0n, "another try would not bring it, so the ETH goes too");
    assert.equal(chain.ops.length, 2, "found before anything was sent");
    // And one that shows itself on the chain alone: found by halves.
    chain = new Chain();
    for (let i = 0; i < 9; i++) chain.put(coin(i), NEW_VAULT, 5n);
    chain.sly.add(coin(6));
    const again = await fetchAll();
    assert.deepEqual([nowhere(), again.skipped.length, again.balances.length], [[`${coin(6)}@${NEW_VAULT}`], 1, 8]);
    assert.ok(again.nativeSweptWei > 0n);
  });

  it("NOR DOES ONE IN THE ACCOUNT that says yes alone and no in company", async () => {
    chain = new Chain().put(USDG, ACCOUNT, 20n);
    for (let i = 0; i < 7; i++) chain.put(coin(i), ACCOUNT, 5n);
    chain.shy.add(coin(3));
    const done = await fetchAll({ extraTokens: Array.from({ length: 7 }, (_, i) => ({ address: coin(i), symbol: "" })) });
    assert.deepEqual([nowhere(), chain.ops.length, done.balances.length], [[`${coin(3)}@${ACCOUNT.toLowerCase()}`], 1, 7]);
    assert.match(done.skipped[0]!.reason, /turns back every operation it is part of, .* still in your account/);
  });
});

describe("read when it was shown, and not when it is sent", () => {
  const seen = { vault: NEW_VAULT, shown: [coin(1)] };
  const ways: [string, (c: Chain) => unknown][] = [
    ["THE VAULT SAYS NOTHING", (c) => c.mute.add(NEW_VAULT)],
    ["THE COIN IN IT SAYS NOTHING", (c) => c.mute.add(coin(1))],
    ["SOMEBODY SAYS THAT THERE IS NO VAULT", (c) => c.gone.add(NEW_VAULT)],
  ];
  for (const [how, fails] of ways) it(`${how}: the rest goes home, and the ETH that fetches it stays with it`, async () => {
    chain = new Chain().put(coin(1), NEW_VAULT, 700n).put(USDG, ACCOUNT, 9n);
    fails(chain);
    const done = await fetchAll({ newCoinVault: seen });
    assert.deepEqual([nowhere(), chain.of(USDG, HOME), done.nativeSweptWei], [[`${coin(1)}@${NEW_VAULT}`], 9n, 0n]);
    assert.match(done.unreadable.join(), /the vault for new coins$/);
    // Where the account holds nothing but that ETH, nothing is sent, and nobody hears that there is nothing.
    const none = await fetchAll({ newCoinVault: seen });
    assert.deepEqual([none.txHash, chain.ops.length], [null, 1]);
    assert.match(none.unreadable.join(), /the vault for new coins$/);
    // It is read again: all of it goes home, and the ETH with it.
    chain.mute.clear();
    chain.gone.clear();
    const again = await fetchAll({ newCoinVault: seen });
    assert.deepEqual([nowhere(), chain.of(coin(1), HOME)], [[], 700n]);
    assert.ok(again.nativeSweptWei > 0n);
  });

  it("whoever was shown nothing there was told that nobody could look: the ETH goes, as they were told", async () => {
    for (const newCoinVault of [{ vault: NEW_VAULT }, { vault: NEW_VAULT, shown: [] }, { vault: NEW_VAULT, shown: [coin(2)] }]) {
      chain = new Chain().put(coin(1), NEW_VAULT, 700n);
      chain.mute.add(coin(1));
      assert.ok((await fetchAll({ newCoinVault })).nativeSweptWei > 0n);
    }
  });

  it("THE COMMAND LINE hands on what it showed, and says what it could not read", async () => {
    const home = mkdtempSync(path.join(tmpdir(), "recover-cli-")), cli = fileURLToPath(new URL("./recover-cli.ts", import.meta.url));
    const run = async (more: Record<string, string>) => {
      const env = { PATH: process.env.PATH, MERRYMEN_HOME: home, MERRYMEN_RPC_MAINNET: url, MERRYMEN_BUNDLER_URL: url, MERRYMEN_RECOVER_OWNER_KEY: KEY, MERRYMEN_RECOVER_EXPECT: ACCOUNT, MERRYMEN_RECOVER_NEW_COIN_VAULT: NEW_VAULT, ...more } as NodeJS.ProcessEnv;
      const { stdout, stderr } = await promisify(execFile)(process.execPath, ["--import", "tsx", cli, "sweep", HOME, String(robinhoodChain.id)], { env, cwd: path.dirname(cli) });
      return { said: stderr, ...(JSON.parse(stdout.split("__RESULT__")[1]!) as { ok: boolean; txHash: string | null; nativeSweptWei: string }) };
    };
    try {
      chain = new Chain().put(coin(1), NEW_VAULT, 700n).put(USDG, ACCOUNT, 9n);
      chain.mute.add(NEW_VAULT);
      const first = await run({ MERRYMEN_RECOVER_NEW_COINS: `${coin(1)},` });
      assert.deepEqual([first.ok, !!first.txHash, first.nativeSweptWei, chain.of(USDG, HOME)], [true, true, "0", 9n]);
      assert.match(first.said, /could not be read this time, so it was left where it is: the vault for new coins\./);
      chain.mute.clear();
      const second = await run({ MERRYMEN_RECOVER_NEW_COINS: coin(1) });
      assert.deepEqual([nowhere(), BigInt(second.nativeSweptWei) > 0n, /could not be read/.test(second.said)], [[], true, false]);
    } finally { rmSync(home, { recursive: true, force: true }); }
  });
});

describe("a step that was sent", () => {
  it("TURNED BACK: what lies in the vault is said to lie there, the rest goes home, and the ETH waits for the next try", async () => {
    chain = new Chain().put(coin(1), NEW_VAULT, 700n).put(USDG, ACCOUNT, 9n);
    chain.said = ["turned back"];
    const done = await fetchAll();
    assert.deepEqual(nowhere(), [`${coin(1)}@${NEW_VAULT}`]);
    assert.match(done.skipped[0]!.reason, /does not let itself be moved: the chain turned it back/);
    // The same for the class vault, when nobody demanded it.
    chain = new Chain().put(USDG, CLASS_VAULT, 4n).put(coin(1), ACCOUNT, 1n);
    chain.said = ["turned back"];
    const second = await fetchAll({ extraTokens: [{ address: coin(1), symbol: "" }] });
    assert.deepEqual([chain.of(coin(1), HOME), chain.of(USDG, HOME), second.nativeSweptWei], [1n, 0n, 0n]);
    assert.match(second.skipped[0]!.reason, /vault sweep did not go through/);
  });

  it("REFUSED BEFORE IT IS SENT, for a reason that is not the coin's: named, and the ETH waits", async () => {
    chain = new Chain().put(coin(1), NEW_VAULT, 700n).put(USDG, ACCOUNT, 9n);
    chain.relayed = false;
    const done = await fetchAll();
    assert.deepEqual([nowhere(), done.nativeSweptWei], [[`${coin(1)}@${NEW_VAULT}`], 0n]);
    assert.match(done.skipped[0]!.reason, /did not give it back \(this relay only carries withdrawals\)\. Take money out once more for it\. It is still in the vault/);
  });

  it("NO ANSWER AND NOTHING TO SEE: no second step takes its place, and the owner reads which one was sent", async () => {
    chain = new Chain().put(coin(1), NEW_VAULT, 700n).put(USDG, ACCOUNT, 9n);
    chain.said = ["lost"];
    await assert.rejects(fetchAll(), /^Error: a first step was sent, operation 0x0+1, and no answer has come yet\. Nothing has left your account/);
    assert.equal(chain.ops.length, 1);
  });

  it("NO ANSWER: the vault is asked, and what it no longer holds has arrived", async () => {
    chain = new Chain().put(coin(1), NEW_VAULT, 700n).put(USDG, CLASS_VAULT, 4n).put(USDG, ACCOUNT, 20n);
    chain.said = ["no answer", "no answer"];
    const done = await fetchAll({ approvedClass: { vault: CLASS_VAULT as Address, tokens: [USDG as Address], destination: HOME }, requireApprovedClassSweep: true });
    assert.deepEqual([nowhere(), chain.ops.length, done.skipped], [[], 3, []]);
    assert.deepEqual([chain.of(USDG, HOME), chain.of(coin(1), HOME)], [24n, 700n]);
  });

  it("a question that goes wrong once is asked again; the last step says that it was sent", async () => {
    chain = new Chain().put(USDG, ACCOUNT, 20n);
    chain.said = ["hiccup"];
    assert.ok((await fetchAll()).txHash);
    chain = new Chain().put(USDG, ACCOUNT, 20n);
    chain.said = ["no answer"];
    await assert.rejects(fetchAll(), /^Error: the recovery was sent, operation 0x0+1, and no answer has come yet\. Look at the destination/);
  });

  it("an approved sweep that did not happen stops the rest, and says nothing has left the account", async () => {
    chain = new Chain().put(USDG, CLASS_VAULT, 4n).put(USDG, ACCOUNT, 20n);
    chain.said = ["turned back"];
    await assert.rejects(fetchAll({ approvedClass: { vault: CLASS_VAULT as Address, tokens: [USDG as Address], destination: HOME }, requireApprovedClassSweep: true }),
      /^Error: refusing to continue: the class vault sweep you approved failed .* so nothing has left your account\./);
    assert.deepEqual([chain.ops.length, chain.of(USDG, ACCOUNT)], [1, 20n]);
  });
});

describe("a way out that broke off after a vault's step", () => {
  const coins = (plan: { balances: { symbol: string }[] }) => plan.balances.map((b) => b.symbol).sort();
  it("THE NEXT LOOK KNOWS WHAT THE VAULT GAVE BACK, and the next press brings it", async () => {
    for (const [vault, more] of [[NEW_VAULT, {}], [CLASS_VAULT, { approvedClass: { vault: CLASS_VAULT as Address, tokens: [coin(1) as Address], destination: HOME }, requireApprovedClassSweep: true }]] as const) {
      chain = new Chain().put(coin(1), vault, 700n).put(USDG, ACCOUNT, 9n);
      if (vault === CLASS_VAULT) chain.past.push({ vault, token: coin(1), raw: 1n });
      chain.said = [undefined, "turned back"];
      await assert.rejects(fetchAll(more), /reverted on-chain/);
      assert.deepEqual([chain.of(coin(1), vault), chain.of(coin(1), ACCOUNT)], [0n, 700n], "it lies in the account now, and in no list");
      const plan = await planRecovery({ ...base, newCoinVault: { vault: NEW_VAULT } });
      assert.deepEqual([coins(plan), plan.unreadable], [["USDG", shortAddress(coin(1))].sort(), []]);
      const done = await fetchAll({ shown: coins(plan) });
      assert.deepEqual([nowhere(), chain.of(coin(1), HOME), done.skipped], [[], 700n, []]);
      assert.ok(done.nativeSweptWei > 0n);
    }
  });

  it("where nobody lets that be read, it says so; what was shown is named then, and the ETH waits", async () => {
    chain = new Chain().put(coin(1), NEW_VAULT, 700n).put(USDG, ACCOUNT, 9n);
    chain.said = [undefined, "turned back"];
    await assert.rejects(fetchAll());
    chain.deaf = true;
    assert.ok((await planRecovery({ ...base, newCoinVault: { vault: NEW_VAULT } })).unreadable.includes("what the vault for new coins gave back"));
    const done = await fetchAll({ shown: ["USDG", shortAddress(coin(1))] });
    assert.deepEqual([done.skipped.map((s) => s.symbol), done.nativeSweptWei, chain.of(USDG, HOME)], [[shortAddress(coin(1))], 0n, 9n]);
    chain.deaf = false;
    assert.ok((await fetchAll({ shown: [shortAddress(coin(1))] })).nativeSweptWei > 0n);
    assert.deepEqual(nowhere(), []);
  });
});

describe("what is on no list and was shown", () => {
  it("IS NAMED when the past it was found in cannot be read at the press, whichever vault's past that is", async () => {
    for (const vault of [NEW_VAULT, CLASS_VAULT]) {
      chain = new Chain().put(coin(1), ACCOUNT, 700n).put(USDG, ACCOUNT, 9n);
      chain.past.push({ vault, token: coin(1), raw: 700n });
      const shown = (await planRecovery({ ...base, newCoinVault: { vault: NEW_VAULT } })).balances.map((b) => b.symbol);
      assert.deepEqual(shown, ["USDG", shortAddress(coin(1))]);
      chain.deaf = vault;
      const done = await fetchAll({ shown });
      assert.deepEqual([done.skipped.map((s) => s.symbol), done.nativeSweptWei, chain.of(USDG, HOME), chain.of(coin(1), ACCOUNT)], [[shortAddress(coin(1))], 0n, 9n, 700n]);
    }
  });

  it("dollars that were spent since the look are not said to be there, though that past cannot be read", async () => {
    chain = new Chain().put(coin(1), NEW_VAULT, 700n);
    chain.deaf = true;
    const done = await fetchAll({ shown: ["USDG"] });
    assert.deepEqual([nowhere(), done.skipped], [[], []]);
    assert.ok(done.nativeSweptWei > 0n);
  });

  it("is still known a hundred days later, and a coin that was only traded there is not asked for", async () => {
    chain = new Chain().put(coin(1), ACCOUNT, 700n).put(coin(2), ACCOUNT, 5n);
    chain.head = 88_000_000n;
    chain.past.push({ vault: NEW_VAULT, token: coin(1), raw: 700n, block: 2_000_000n }, { vault: NEW_VAULT, token: coin(2), raw: 5n, block: 78_000_000n });
    const plan = await planRecovery({ ...base, newCoinVault: { vault: NEW_VAULT } });
    assert.deepEqual([plan.balances.map((b) => b.symbol).sort(), plan.unreadable], [[shortAddress(coin(1)), shortAddress(coin(2))].sort(), []]);
    assert.match(readFileSync(new URL("./recover.ts", import.meta.url), "utf8"), /passed\.push\(\.\.\.scan\.events\.filter\(\(e\) => e\.kind === "swept"\)/);
  });
});

describe("the look after the vaults' steps", () => {
  /** The first answer is the truth, and the next ones come from an address that is some blocks behind. */
  const behind = (token: string, arrived: bigint, before: bigint, times: number) => {
    let heard = 0;
    return (t: string, truth: bigint) => (t === token && truth === arrived && heard++ > 0 && heard <= times + 1 ? before : truth);
  };
  it("WHAT WAS JUST SEEN TO ARRIVE is not gone, nor less, because the next answer is older", async () => {
    chain = new Chain().put(coin(1), NEW_VAULT, 700n);
    chain.says = behind(coin(1), 700n, 0n, 2);
    assert.ok((await fetchAll()).nativeSweptWei > 0n);
    assert.deepEqual([nowhere(), chain.of(coin(1), HOME)], [[], 700n]);
    chain = new Chain().put(USDG, NEW_VAULT, 50n).put(USDG, ACCOUNT, 20n);
    chain.says = behind(USDG, 70n, 20n, 2);
    assert.ok((await fetchAll()).nativeSweptWei > 0n);
    assert.deepEqual([nowhere(), chain.of(USDG, HOME)], [[], 70n]);
  });

  it("and one that is never shown again is named, and the ETH waits for it", async () => {
    chain = new Chain().put(coin(1), NEW_VAULT, 700n).put(USDG, ACCOUNT, 9n);
    chain.says = behind(coin(1), 700n, 0n, 99);
    const done = await fetchAll();
    assert.deepEqual([nowhere(), done.skipped.map((s) => s.symbol), done.nativeSweptWei], [[`${coin(1)}@${ACCOUNT.toLowerCase()}`], [shortAddress(coin(1))], 0n]);
    assert.match(done.skipped[0]!.reason, /^it has left the vault, but your account does not show it yet\. Take money out once more for it/);
  });

  it("nor does a part of it stay without a word", async () => {
    chain = new Chain().put(USDG, NEW_VAULT, 50n).put(USDG, ACCOUNT, 20n);
    chain.says = behind(USDG, 70n, 20n, 99);
    const done = await fetchAll();
    assert.deepEqual([chain.of(USDG, HOME), chain.of(USDG, ACCOUNT), done.nativeSweptWei, done.skipped.map((s) => s.symbol)], [20n, 50n, 0n, ["USDG"]]);
    assert.match(done.skipped[0]!.reason, /^a part of it has left the vault/);
  });

  it("DOLLARS THAT ARE READ AFTER ALL GO, and then nothing is said to stay for them", async () => {
    chain = new Chain().put(USDG, ACCOUNT, 100n).put(coin(1), NEW_VAULT, 7n);
    chain.real.add(USDG);
    let first = true;
    chain.says = (t, truth) => (t === USDG && first ? ((first = false), null) : truth);
    const done = await fetchAll({ shown: ["USDG"] });
    assert.deepEqual([nowhere(), chain.of(USDG, HOME), done.skipped, done.unreadable], [[], 100n, [], []]);
    assert.ok(done.nativeSweptWei > 0n);
  });
});

it("SOMEBODY ELSE WHO SHOULD PAY AND DOES NOT: nothing is signed, and it is said whether the account's own ETH could", async () => {
  const sponsor = async (): Promise<never> => { throw new Error("not today"); };
  for (const [eth, said] of [[0n, "there is not enough ETH in your account to pay it"], [1n, "there is not enough ETH in your account to pay it"], [10n ** 17n, "the ETH in your account can pay it"]] as const) {
    chain = new Chain().put(USDG, ACCOUNT, 20_000_000n); chain.eth = eth;
    await assert.rejects(fetchAll({ sponsor }), new RegExp(`^Error: refusing to recover: nobody paid the network fee \\(not today\\), and ${said}\\. Nothing was sent\\.$`));
    assert.deepEqual([chain.ops.length, chain.eth], [0, eth]);
  }
  // A speck of ETH fetches nothing out of a vault, and holds up nothing: what is in the account is still asked for.
  chain = new Chain().put(USDG, ACCOUNT, 20_000_000n).put(coin(1), NEW_VAULT, 7n); chain.eth = 1000n;
  await assert.rejects(fetchAll({ sponsor }), /nobody paid the network fee \(not today\)/);
  // The first step was paid with their own ETH, so the last one is too: the paper said so.
  chain = new Chain().put(USDG, ACCOUNT, 20_000_000n).put(coin(1), NEW_VAULT, 7n);
  await fetchAll({ sponsor }); assert.deepEqual([nowhere(), chain.ops.length], [[], 2]);
});

it("MORE TOKENS THAN ONE OPERATION MOVES: so many go, the rest is named, and the ETH stays to fetch them", async () => {
  chain = new Chain();
  const many = Array.from({ length: 70 }, (_, i) => coin(i));
  for (const t of many) chain.put(t, ACCOUNT, 1n);
  const extraTokens = many.map((address) => ({ address, symbol: "" }));
  const first = await fetchAll({ extraTokens });
  assert.deepEqual([chain.ops[0]!.length, first.balances.length, first.skipped.length, first.nativeSweptWei], [60, 60, 10, 0n]);
  assert.match(first.skipped[0]!.reason, /60 tokens at most\. It is still in your account/);
  const second = await fetchAll({ extraTokens });
  assert.deepEqual([nowhere(), second.skipped.length], [[], 0]);
  assert.ok(second.nativeSweptWei > 0n);
});
