/**
 * THE WHOLE WAY OUT, walked as a browser walks it: the look, the owner's
 * signature, the ticket from the real route, each operation through the real
 * relay, and a small chain that carries out what arrives there. Every part has
 * its own tests; this holds them together. An install of one's own does the same
 * without a browser: its route looks, signs and sends.
 */
import assert from "node:assert/strict";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { decodeAbiParameters, decodeFunctionData, encodeAbiParameters, encodeErrorResult, erc20Abi, keccak256, parseAbi, toHex, type Address, type Hex } from "viem";
import { CASH, ENTRYPOINT, GRANT_TRENCHER, TRENCHER_FACTORY_ABI, TRENCHER_VAULT_ABI, UNISWAP, shortAddress } from "@merrymen/core";
import { ACCOUNT_A, grantOf, openTestInstall, type TestInstall } from "@/lib/route-testing";

const SITE = "http://127.0.0.1:3100", KEY = `0x${"21".repeat(32)}` as Hex, CODE = "0x60006000fd" as Hex;
const HOME = `0x${"11".repeat(20)}` as Address, VAULT = `0x${"7a".repeat(20)}` as Address, FACTORY = `0x${"f4".repeat(20)}` as Address;
const coin = (n: number) => `0x${(0xabc000 + n).toString(16).padStart(40, "0")}` as Address, USDG = CASH.USDG as Address;
const ENTRY = parseAbi(["error SenderAddressResult(address sender)"]), KERNEL = parseAbi(["function execute(bytes32 mode, bytes execution) payable"]);
const BATCH = [{ type: "tuple[]", components: [{ name: "to", type: "address" }, { name: "value", type: "uint256" }, { name: "data", type: "bytes" }] }] as const;
const word = (type: "address" | "uint256" | "address[]", v: unknown) => encodeAbiParameters([{ type }] as never, [v] as never);
const realFetch = globalThis.fetch, g = globalThis as { window?: unknown };

/** What lies where, what the account has for fees, which coins do not let themselves be moved, which contracts do not answer, and every operation that arrived. */
let lies: Map<string, bigint>, eth: bigint, stuck: Set<string>, mute: Set<string>, ops: { to: string; value: bigint; data: Hex }[][];
/** What happens elsewhere while an operation is under way, how many legs the account has ETH for, and whose balance nobody can read for now. */
let meanwhile: (() => void) | null, most: number, blind: Set<string>;
const at = (token: string, who: string) => `${token}@${who}`.toLowerCase(), of = (token: string, who: string) => lies.get(at(token, who)) ?? 0n;

const legs = (callData: Hex) => {
  const [mode, execution] = decodeFunctionData({ abi: KERNEL, data: callData }).args, b = execution.slice(2);
  if (mode.startsWith("0x01")) return decodeAbiParameters(BATCH, execution)[0].map((c) => ({ to: c.to.toLowerCase(), value: c.value, data: c.data }));
  return [{ to: `0x${b.slice(0, 40)}`.toLowerCase(), value: BigInt(`0x${b.slice(40, 104)}`), data: `0x${b.slice(104)}` as Hex }];
};
/** All of an operation or nothing of it, like the chain. */
function carry(callData: Hex, trial = false): boolean {
  const was = new Map(lies), had = eth;
  const move = (token: string, from: string, to: string, n: bigint) => {
    if (stuck.has(token.toLowerCase()) || of(token, from) < n) throw new Error("turned back");
    lies.set(at(token, from), of(token, from) - n).set(at(token, to), of(token, to) + n);
  };
  let done = true;
  try {
    for (const l of legs(callData)) {
      if ((eth -= l.value) < 0n) throw new Error("turned back");
      if (l.data === "0x") continue;
      if (l.to === VAULT) { const [token] = decodeFunctionData({ abi: TRENCHER_VAULT_ABI, data: l.data }).args as [string]; move(token, VAULT, ACCOUNT_A, of(token, VAULT)); }
      else { const [to, n] = decodeFunctionData({ abi: erc20Abi, data: l.data }).args as [string, bigint]; move(l.to, ACCOUNT_A, to, n); }
    }
  } catch { done = false; }
  if (trial || !done) [lies, eth] = [was, had];
  return done;
}

function answer(method: string, params: unknown[]): object {
  const no = (message = "execution reverted", code = 3, data?: Hex) => ({ error: { code, message, data } });
  const op = () => (params[0] as { callData: Hex }).callData;
  switch (method) {
    case "eth_call": {
      const { to, data } = params[0] as { to: string; data: Hex }, here = to.toLowerCase(), arg = `0x${data.slice(34, 74)}`;
      if (mute.has(here)) return no();
      if (here === ENTRYPOINT.v07.toLowerCase()) return data.startsWith("0x9b249f69") ? no(undefined, 3, encodeErrorResult({ abi: ENTRY, errorName: "SenderAddressResult", args: [ACCOUNT_A] })) : { result: word("uint256", 0n) };
      if (here === FACTORY) {
        const said = { cash: CASH.USDG, bridge: CASH.WETH, router: UNISWAP.swapRouter02, poolFactory: UNISWAP.v3Factory, vaultFor: VAULT, deploy: null }[decodeFunctionData({ abi: TRENCHER_FACTORY_ABI, data }).functionName];
        return said ? { result: word("address", said) } : no();
      }
      switch (data.slice(0, 10)) {
        case "0x70a08231": return blind.has(here) ? no() : { result: word("uint256", of(here, arg)) };
        case "0x313ce567": return { result: word("uint256", here === USDG.toLowerCase() ? 6n : 9n) };
        case "0x8da5cb5b": return { result: word("address", ACCOUNT_A) };
        case "0x9d63848a": return { result: word("address[]", [...lies].filter(([k, n]) => n > 0n && k.endsWith(`@${VAULT}`) && !k.startsWith(USDG.toLowerCase())).map(([k]) => k.split("@")[0])) };
        case "0x0cd865ec": return stuck.has(arg.toLowerCase()) ? no() : { result: "0x" };
        case "0x3d77cdcf": return { result: word("address", `0x${"00".repeat(20)}`) };
        default: return { result: "0x" };
      }
    }
    case "eth_sendUserOperation": { if (legs(op()).length > most) return no("UserOperation reverted during simulation with reason: AA21 didn't pay prefund", -32500); ops.push(legs(op())); eth -= 10n ** 14n; if (!carry(op())) throw new Error("the engine sent what the chain turns back"); meanwhile?.(); return { result: toHex(ops.length, { size: 32 }) }; }
    case "eth_estimateUserOperationGas": return carry(op(), true) ? { result: { preVerificationGas: "0xea60", verificationGasLimit: "0x493e0", callGasLimit: "0x61a80" } } : no("UserOperation reverted during simulation with reason: 0x", -32521);
    case "eth_getUserOperationReceipt": { const hash = params[0]; return { result: { userOpHash: hash, sender: ACCOUNT_A, nonce: "0x0", actualGasCost: "0x1", actualGasUsed: "0x1", success: true, logs: [],
      receipt: { transactionHash: hash, blockHash: hash, blockNumber: "0x1", transactionIndex: "0x0", from: ACCOUNT_A, to: ACCOUNT_A, cumulativeGasUsed: "0x1", gasUsed: "0x1", effectiveGasPrice: "0x1", status: "0x1", logs: [], logsBloom: `0x${"00".repeat(256)}`, contractAddress: null, type: "0x2" } } }; }
    case "eth_supportedEntryPoints": return { result: [ENTRYPOINT.v07] };
    case "pimlico_getUserOperationGasPrice": { const t = { maxFeePerGas: "0x2", maxPriorityFeePerGas: "0x1" }; return { result: { slow: t, standard: t, fast: t } }; }
    case "eth_chainId": return { result: toHex(4663) };
    case "eth_getCode": { const a = String(params[0]).toLowerCase(); return { result: a === FACTORY ? CODE : a === VAULT || mute.has(a) || blind.has(a) ? "0xfe" : "0x" }; }
    case "eth_getBalance": return { result: toHex(eth) };
    case "eth_gasPrice": return { result: toHex(10n ** 9n) };
    case "eth_getLogs": return { result: [] };
    case "eth_getBlockByNumber": return { result: { number: "0x1", baseFeePerGas: "0x1", timestamp: "0x1", hash: `0x${"ef".repeat(32)}` } };
    default: return { result: "0x1" };
  }
}

let install: TestInstall, ticket: typeof import("@/app/api/recover/ticket/route"), bundler: typeof import("@/app/api/bundler/[chainId]/route");
let client: typeof import("@/lib/recover-client"), newCoins: typeof import("./new-coins"), own: typeof import("@/app/api/recover/route");
const disk = () => path.join(install.home, "grant.json");
const permission = { ...grantOf(ACCOUNT_A), grantFeatures: [GRANT_TRENCHER], trencherVaultAddress: VAULT as string, trencherFactoryAddress: FACTORY as string };

before(async () => {
  // Read once, when the module loads.
  process.env.NEXT_PUBLIC_TRENCHER_FACTORY = FACTORY; process.env.NEXT_PUBLIC_TRENCHER_FACTORY_CODE_HASH = keccak256(CODE);
  ticket = await import("@/app/api/recover/ticket/route"); bundler = await import("@/app/api/bundler/[chainId]/route");
  client = await import("@/lib/recover-client"); newCoins = await import("./new-coins"); own = await import("@/app/api/recover/route");
});
after(() => { delete process.env.NEXT_PUBLIC_TRENCHER_FACTORY; delete process.env.NEXT_PUBLIC_TRENCHER_FACTORY_CODE_HASH; });
beforeEach(async () => {
  install = await openTestInstall(["MERRYMEN_BUNDLER_API_KEY", "MERRYMEN_PUBLIC_ORIGIN"]);
  install.hosted(false); process.env.MERRYMEN_BUNDLER_API_KEY = "a-key-for-this-test";
  lies = new Map(); eth = 10n ** 17n; stuck = new Set(); mute = new Set(); ops = []; meanwhile = null; most = Infinity; blind = new Set();
  g.window = { location: { origin: SITE } };
  let cookie = "";
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input), here = url.startsWith("/") ? `${SITE}${url}` : url, body = String(init?.body ?? "");
    if (here.startsWith(`${SITE}/api/recover/ticket`)) {
      const res = await (init?.method === "POST" ? ticket.POST(new Request(here, { method: "POST", headers: init.headers, body })) : ticket.GET(new Request(here)));
      cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie;
      return res;
    }
    if (here.startsWith(`${SITE}/api/bundler/`)) return bundler.POST(new Request(here, { method: "POST", headers: { "content-type": "application/json", cookie }, body }), { params: Promise.resolve({ chainId: here.split("/").pop()! }) });
    const asked = JSON.parse(body) as { id: number; method: string; params: unknown[] } | { id: number; method: string; params: unknown[] }[], one = (r: { id: number; method: string; params: unknown[] }) => ({ jsonrpc: "2.0", id: r.id, ...answer(r.method, r.params ?? []) });
    return Response.json(Array.isArray(asked) ? asked.map(one) : one(asked));
  }) as typeof fetch;
});
afterEach(() => { globalThis.fetch = realFetch; delete g.window; install.close(); });

const left = () => [...lies].filter(([k, n]) => n > 0n && !k.endsWith(`@${HOME}`)).map(([k]) => k);

describe("the whole way out", () => {
  const wallet = (saved: Parameters<typeof newCoins.newCoinsAt>[2][number]) => ({ smartAccount: ACCOUNT_A, ownerKey: KEY, chainId: 4663, newCoinVault: newCoins.newCoinsAt(ACCOUNT_A, 4663, [saved]) });

  it("what lies in the vault for new coins goes into the account, and from there home with everything else", async () => {
    writeFileSync(disk(), JSON.stringify(permission));
    lies.set(at(coin(1), VAULT), 700n).set(at(coin(2), VAULT), 5n).set(at(USDG, VAULT), 2_000_000n).set(at(USDG, ACCOUNT_A), 20_000_000n);
    const shown = await client.planFromBrowser(wallet(permission));
    assert.deepEqual([shown.newCoinVault!.vault, shown.newCoinVault!.holdings.map((h) => h.symbol).sort(), shown.unreadable], [VAULT, ["USDG", shortAddress(coin(1)), shortAddress(coin(2))].sort(), []]);
    const gone = await client.sweepFromBrowser(wallet(permission), HOME);
    assert.deepEqual([left(), gone.skipped, ops.length], [[], [], 2]);
    assert.deepEqual([of(coin(1), HOME), of(coin(2), HOME), of(USDG, HOME)], [700n, 5n, 22_000_000n]);
    assert.ok(ops[0]!.every((l) => l.to === VAULT && l.value === 0n && l.data.startsWith("0x0cd865ec")), "a step of its own");
    assert.ok(gone.txHash && gone.nativeSweptWei > 0n);
  });

  it("after a stop too, when nobody has the permission any more", async () => {
    rmSync(disk(), { force: true });
    lies.set(at(coin(1), VAULT), 700n);
    const gone = await client.sweepFromBrowser(wallet(null), HOME);
    assert.deepEqual([left(), of(coin(1), HOME), gone.skipped], [[], 700n, []]);
  });

  it("a coin that does not let itself be moved stays and is named, and all the others go", async () => {
    writeFileSync(disk(), JSON.stringify(permission));
    lies.set(at(coin(1), VAULT), 700n).set(at(coin(2), VAULT), 5n).set(at(USDG, ACCOUNT_A), 9n); stuck.add(coin(2));
    const gone = await client.sweepFromBrowser(wallet(permission), HOME);
    assert.deepEqual([left(), gone.skipped.map((s) => s.symbol)], [[at(coin(2), VAULT)], [shortAddress(coin(2))]]);
    assert.deepEqual([of(coin(1), HOME), of(USDG, HOME)], [700n, 9n]);
  });

  it("forty-five coins go in three steps of at most twenty, and home in one", async () => {
    writeFileSync(disk(), JSON.stringify(permission));
    for (let i = 0; i < 45; i++) lies.set(at(coin(i), VAULT), 5n);
    const gone = await client.sweepFromBrowser(wallet(permission), HOME);
    assert.deepEqual([left(), ops.map((o) => o.length), gone.skipped], [[], [20, 20, 5, 46], []]);
  });

  it("what was shown there and cannot be read when it is sent keeps the ETH that fetches it, and both come the next time", async () => {
    writeFileSync(disk(), JSON.stringify(permission));
    lies.set(at(coin(1), VAULT), 700n).set(at(USDG, ACCOUNT_A), 9n);
    const w = wallet(permission), shown = newCoins.newCoinsFound((await client.planFromBrowser(w)).newCoinVault)!, send = () => client.sweepFromBrowser(newCoins.withShown(w, shown.holdings), HOME);
    mute.add(VAULT);
    const gone = await send();
    assert.deepEqual([left(), of(USDG, HOME), gone.nativeSweptWei], [[at(coin(1), VAULT)], 9n, 0n]);
    mute.clear();
    assert.ok((await send()).nativeSweptWei > 0n);
    assert.deepEqual([left(), of(coin(1), HOME)], [[], 700n]);
  });

  it("what was shown in the account and cannot be read when it is sent is named, and keeps the ETH that fetches it", async () => {
    writeFileSync(disk(), JSON.stringify(permission));
    lies.set(at(coin(1), VAULT), 700n).set(at(USDG, ACCOUNT_A), 100_000_000n);
    const w = wallet(permission), look = await client.planFromBrowser(w), send = (shown = look.balances.map((b) => b.symbol)) => client.sweepFromBrowser(w, HOME, undefined, shown);
    mute.add(USDG.toLowerCase());
    const gone = await send();
    assert.deepEqual([of(coin(1), HOME), of(USDG, ACCOUNT_A), gone.nativeSweptWei, gone.skipped.map((s) => s.symbol)], [700n, 100_000_000n, 0n, ["USDG"]]);
    assert.match(gone.skipped[0]!.reason, /still in your account\. Take money out once more for it\.$/);
    mute.clear();
    assert.ok((await send()).nativeSweptWei > 0n);
    assert.equal(of(USDG, HOME), 100_000_000n);
  });

  it("and when it was all there was, nothing moved and it is named; a dead coin that nobody was shown holds nothing back", async () => {
    writeFileSync(disk(), JSON.stringify(permission));
    lies.set(at(USDG, ACCOUNT_A), 100_000_000n); mute.add(USDG.toLowerCase());
    const shown = await client.sweepFromBrowser(wallet(permission), HOME, undefined, ["USDG"]);
    assert.deepEqual([shown.txHash, shown.skipped.map((s) => s.symbol), ops.length], [null, ["USDG"], 0]);
    const unseen = await client.sweepFromBrowser(wallet(permission), HOME, undefined, []);
    assert.deepEqual([unseen.skipped, unseen.unreadable.includes("USDG"), unseen.nativeSweptWei > 0n], [[], true, true]);
  });

  for (const [what, before, now] of [["buys", 100_000_000n, 95_000_000n], ["sells", 100_000_000n, 105_000_000n], ["sells its first dollars", 0n, 40_000_000n], ["spends all of it", 100_000_000n, 0n]] as const)
    it(`an agent that ${what} while the vault is emptied: what is there then is what goes home, all of it`, async () => {
      writeFileSync(disk(), JSON.stringify(permission));
      lies.set(at(coin(1), VAULT), 700n).set(at(USDG, ACCOUNT_A), before);
      meanwhile = () => { if (ops.length === 1) lies.set(at(USDG, ACCOUNT_A), now); };
      const gone = await client.sweepFromBrowser(wallet(permission), HOME);
      assert.deepEqual([of(USDG, HOME), of(USDG, ACCOUNT_A), of(coin(1), HOME), gone.skipped, gone.nativeSweptWei > 0n], [now, 0n, 700n, [], true]);
      assert.equal(gone.balances.find((b) => b.symbol === "USDG")?.amount, now ? String(now / 1_000_000n) : undefined);
    });

  it("no answer at the second reading keeps what was read at the first: the way out stays open", async () => {
    writeFileSync(disk(), JSON.stringify(permission));
    lies.set(at(coin(1), VAULT), 700n).set(at(USDG, ACCOUNT_A), 9n);
    meanwhile = () => { blind.add(USDG.toLowerCase()); };
    const gone = await client.sweepFromBrowser(wallet(permission), HOME);
    assert.deepEqual([of(USDG, HOME), of(coin(1), HOME)], [9n, 700n]); assert.ok(gone.txHash);
  });

  it("too little ETH for the vault's step: the rest goes, and what is missing is said", async () => {
    writeFileSync(disk(), JSON.stringify(permission)); most = 10;
    for (let i = 0; i < 20; i++) lies.set(at(coin(i), VAULT), 5n);
    lies.set(at(USDG, ACCOUNT_A), 9n);
    const gone = await client.sweepFromBrowser(wallet(permission), HOME);
    assert.deepEqual([of(USDG, HOME), gone.nativeSweptWei, gone.skipped.length, ops.length], [9n, 0n, 20, 1]);
    assert.ok(gone.skipped.every((s) => /not enough ETH in your account/.test(s.reason) && !/AA21/.test(s.reason)));
  });
});

describe("an install of one's own", () => {
  const ask = async (body?: object, wallet = "spot") => {
    const url = `${SITE}/api/recover?wallet=${wallet}`;
    return (await (body ? own.POST(new Request(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })) : own.GET(new Request(url)))).json() as Promise<Record<string, unknown> & { newCoinVault?: { vault: string } | null }>;
  };
  const holding = { vault: VAULT, note: null, holdings: [{ token: coin(1), symbol: shortAddress(coin(1)), amount: "0.0000007" }] };

  it("shows what lies in the vault for new coins at every look, and brings it home with the rest", async () => {
    writeFileSync(disk(), JSON.stringify({ ...permission, demoOwnerPrivateKey: KEY }));
    lies.set(at(coin(1), VAULT), 700n).set(at(USDG, ACCOUNT_A), 20_000_000n);
    const first = await ask(), again = await ask({ mode: "plan" });
    assert.deepEqual([first.hasStoredKey, first.newCoinVault, first.unreadable, again.newCoinVault], [true, holding, [], holding]);
    const gone = await ask({ mode: "sweep", to: HOME, newCoins: [coin(1)] });
    assert.deepEqual([left(), of(coin(1), HOME), of(USDG, HOME), gone.skipped, ops.length], [[], 700n, 20_000_000n, [], 2]);
    assert.equal((await ask()).newCoinVault && left().length, 0);
  });

  it("with a key that was typed, after a stop: the factory knows whose vault it is", async () => {
    rmSync(disk(), { force: true });
    lies.set(at(coin(1), VAULT), 700n);
    const key = { ownerKey: KEY, chainId: 4663 };
    assert.equal((await ask({ mode: "plan", ...key })).newCoinVault?.vault?.toLowerCase(), VAULT);
    await ask({ mode: "sweep", to: HOME, ...key });
    assert.deepEqual([left(), of(coin(1), HOME)], [[], 700n]);
  });

  it("what was shown there and cannot be read when it is sent keeps the ETH that fetches it", async () => {
    writeFileSync(disk(), JSON.stringify({ ...permission, demoOwnerPrivateKey: KEY }));
    lies.set(at(coin(1), VAULT), 700n).set(at(USDG, ACCOUNT_A), 9n);
    mute.add(VAULT);
    const gone = await ask({ mode: "sweep", to: HOME, newCoins: [coin(1), "0x12", null] });
    assert.deepEqual([left(), of(USDG, HOME), gone.nativeSweptWei, gone.unreadable], [[at(coin(1), VAULT)], 9n, "0", [newCoins.NEW_COIN_VAULT]]);
    mute = new Set([USDG.toLowerCase()]); lies.set(at(USDG, ACCOUNT_A), 9n);
    const dollars = await ask({ mode: "sweep", to: HOME, shown: ["USDG", 7, null] });
    assert.deepEqual([of(USDG, ACCOUNT_A), dollars.nativeSweptWei, (dollars.skipped as { symbol: string }[]).map((s) => s.symbol)], [9n, "0", ["USDG"]]);
    mute = new Set([VAULT]); lies.set(at(USDG, ACCOUNT_A), 0n);
    // Nobody was shown anything there: the ETH goes, as it was said.
    assert.notEqual((await ask({ mode: "sweep", to: HOME })).nativeSweptWei, "0");
  });

  it("a Perps wallet has none and the test network has none: nobody looks, and nothing is said of it", async () => {
    writeFileSync(disk(), JSON.stringify({ ...permission, demoOwnerPrivateKey: KEY }));
    for (const said of [await ask({ mode: "plan", ownerKey: KEY, chainId: 46630 }), await ask({ mode: "plan", ownerKey: KEY, chainId: 4663 }, "perps")]) assert.deepEqual([typeof said.smartAccount, "newCoinVault" in said], ["string", false]);
  });
});
