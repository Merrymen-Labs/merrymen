/**
 * MONEY HOME WITHOUT ETH, walked as a browser walks it: the look, the ticket from the real route, the real sponsor route, the
 * owner's own signature, the real relay, and a small chain with a bundler that takes each nonce once. Nothing leaves this machine.
 */
import assert from "node:assert/strict";
import { afterEach, before, beforeEach, describe, it } from "node:test";
import { decodeFunctionData, encodeAbiParameters, encodeErrorResult, encodeFunctionData, erc20Abi, parseAbi, recoverMessageAddress, toHex, type Address, type Hex } from "viem";
import { getUserOperationHash } from "viem/account-abstraction";
import { privateKeyToAccount } from "viem/accounts";
import { encodeCallDataEpV07 } from "@zerodev/sdk";
import { CASH, ENTRYPOINT, STOCK_TOKENS } from "@merrymen/core";
import { getGrantStore } from "@merrymen/grant-store";
import { mintSession, SESSION_COOKIE } from "@/lib/auth";
import { legsOf } from "@/lib/recovery-shape";
import { getIdentityStore } from "@merrymen/identity-store";
import { getSettingsStore } from "@merrymen/settings-store";
import { takeFee } from "@/lib/sponsored-withdrawal-store";
import { FEE_LIMITS } from "@/lib/sponsored-withdrawal";
import { grantOf, insertAgent, openTestInstall, ACCOUNT_B, OWNER_B, OWNER_NONE, type TestInstall } from "@/lib/route-testing";

const SITE = "http://127.0.0.1:3100", KEY = `0x${"21".repeat(32)}` as Hex, ME = privateKeyToAccount(KEY).address.toLowerCase() as Address, BOX = `0x${"b0".repeat(20)}` as Address, POLICY = "sp_withdrawals_test";
const USDG = CASH.USDG as Address, STOCK = STOCK_TOKENS[0]!.address as Address, ODD = `0x${"0c".repeat(20)}` as Address, THIEF = `0x${"66".repeat(20)}` as Address, PAYS = `0x${"5a".repeat(20)}` as Address;
const realFetch = globalThis.fetch, g = globalThis as { window?: unknown }, word = (type: "address" | "uint256", v: unknown) => encodeAbiParameters([{ type }] as never, [v] as never);
type Op = Record<string, Hex>;
/** The last eight bytes of a nonce count; what stands before them names who signs. */
const turnOf = (op: Op) => BigInt(op.nonce!) & ((1n << 64n) - 1n);

let install: TestInstall, relay: typeof import("../route"), route: typeof import("./route"), ticketRoute: typeof import("@/app/api/recover/ticket/route"), client: typeof import("@/lib/recover-client");
/** What the account holds, its ETH, its next nonce, the operations that ran, everything the sponsor and the bundler were asked, and what goes wrong. */
let lies: Map<string, bigint>, eth: bigint, seq: bigint, ran: Op[], asked: { method: string; params: unknown[] }[], sponsor: "pays" | "down" | "refuses" | "changes" | "unsigned", price: Hex, blind: boolean, made: boolean, lost: boolean, session: Address | null, cookie: string;
const of = (token: string, who: string) => lies.get(`${token}@${who}`.toLowerCase()) ?? 0n, put = (token: string, who: string, n: bigint) => lies.set(`${token}@${who}`.toLowerCase(), n);
const hashOf = (op: Op, chainId = 4663) => getUserOperationHash({ chainId, entryPointAddress: ENTRYPOINT.v07 as Address, entryPointVersion: "0.7", userOperation: Object.fromEntries(Object.entries(op).map(([k, v]) => [k, /Gas|Fee|nonce|Limit/.test(k) ? BigInt(v) : v])) as never });

async function answer(method: string, params: unknown[]): Promise<object> {
  const no = (message = "execution reverted", code = 3, data?: Hex) => ({ error: { code, message, data } });
  switch (method) {
    case "eth_call": {
      const { to, data } = params[0] as { to: string; data: Hex };
      if (to.toLowerCase() === ENTRYPOINT.v07.toLowerCase()) {
        if (data.startsWith("0x9b249f69")) return no(undefined, 3, encodeErrorResult({ abi: parseAbi(["error SenderAddressResult(address sender)"]), errorName: "SenderAddressResult", args: [BOX] }));
        const [, key] = decodeFunctionData({ abi: parseAbi(["function getNonce(address,uint192) view returns (uint256)"]), data }).args;
        return { result: word("uint256", (key << 64n) | seq) };
      }
      if (data.startsWith("0x70a08231")) return { result: word("uint256", of(to, `0x${data.slice(34, 74)}`)) };
      if (data.startsWith("0x313ce567")) return { result: word("uint256", 6n) };
      return { result: "0x" };
    }
    case "pm_getPaymasterStubData": case "pm_getPaymasterData":
      assert.deepEqual(params[3], { sponsorshipPolicyId: POLICY }, "our own policy, and nobody else's");
      if (sponsor === "down") throw new Error("fetch failed");
      if (sponsor === "refuses") return no("policy limit reached at https://api.example.test/rpc?apikey=a-key-for-this-test", -32000);
      return { result: { paymaster: PAYS, paymasterData: method.endsWith("Stub") ? "0x00" : sponsor === "unsigned" ? "0x" : "0xfeed", paymasterVerificationGasLimit: sponsor === "changes" && method === "pm_getPaymasterData" ? "0x9999" : "0x8000", paymasterPostOpGasLimit: "0x1" } };
    case "eth_estimateUserOperationGas": return { result: { preVerificationGas: "0xea60", verificationGasLimit: "0x493e0", callGasLimit: "0x61a80" } };
    case "eth_sendUserOperation": {
      const op = params[0] as Op, hash = hashOf(op), kept = ran.find((o) => hashOf(o) === hash);
      if (kept) return no("already known", -32500);
      if (turnOf(op) !== seq) return no("UserOperation reverted with reason: AA25 invalid account nonce", -32500);
      if ((await recoverMessageAddress({ message: { raw: hash }, signature: op.signature! })).toLowerCase() !== ME) return no("AA24 signature error", -32500);
      if (!op.paymaster && eth < 10n ** 12n) return no("UserOperation reverted during simulation with reason: AA21 didn't pay prefund", -32500);
      for (const l of legsOf(op.callData!) as { to: string; value: bigint; data: Hex }[]) {
        eth -= l.value; if (l.data === "0x") continue;
        const [to, n] = decodeFunctionData({ abi: erc20Abi, data: l.data }).args as [string, bigint]; put(l.to, BOX, of(l.to, BOX) - n); put(l.to, to, of(l.to, to) + n);
      }
      seq++; ran.push(op);
      if (lost) { lost = false; throw new Error("socket hang up"); }
      return { result: hash };
    }
    case "eth_getUserOperationReceipt": { const hash = params[0], op = ran.find((o) => hashOf(o) === hash); return op ? { result: { userOpHash: hash, sender: BOX, nonce: "0x0", actualGasCost: "0x1", actualGasUsed: "0x1", success: true, logs: [],
      receipt: { transactionHash: hash, blockHash: hash, blockNumber: "0x1", transactionIndex: "0x0", from: BOX, to: BOX, cumulativeGasUsed: "0x1", gasUsed: "0x1", effectiveGasPrice: "0x1", status: "0x1", logs: [], logsBloom: `0x${"00".repeat(256)}`, contractAddress: null, type: "0x2" } } } : { result: null }; }
    case "eth_supportedEntryPoints": return { result: [ENTRYPOINT.v07] };
    case "pimlico_getUserOperationGasPrice": { const t = { maxFeePerGas: price, maxPriorityFeePerGas: "0x1" }; return { result: { slow: t, standard: t, fast: t } }; }
    case "eth_chainId": return { result: toHex(4663) };
    case "eth_getCode": return { result: String(params[0]).toLowerCase() === BOX && (made || seq > 0n) ? "0xfe" : "0x" };
    case "eth_getBalance": return blind ? no("try later", -32005) : { result: toHex(eth) };
    case "eth_gasPrice": return { result: toHex(10n ** 7n) };
    case "eth_getLogs": return { result: [] };
    case "eth_getBlockByNumber": return { result: { number: "0x1", baseFeePerGas: "0x1", timestamp: "0x1", hash: `0x${"ef".repeat(32)}` } };
    default: return { result: "0x1" };
  }
}

const ctx = (chainId = "4663") => ({ params: Promise.resolve({ chainId }) }), cookies = () => [cookie, session ? `${SESSION_COOKIE}=${mintSession(session)}` : ""].filter(Boolean).join("; ");
before(async () => { relay = await import("../route"); route = await import("./route"); ticketRoute = await import("@/app/api/recover/ticket/route"); client = await import("@/lib/recover-client"); });
/** A new login for each test: the pace is counted per login, in this process. */
let turn = 0, me: Address;
beforeEach(async () => {
  install = await openTestInstall(["MERRYMEN_BUNDLER_API_KEY", "MERRYMEN_PUBLIC_ORIGIN", "MERRYMEN_WITHDRAW_SPONSOR_POLICY_ID"]);
  process.env.MERRYMEN_BUNDLER_API_KEY = "a-key-for-this-test"; process.env.MERRYMEN_WITHDRAW_SPONSOR_POLICY_ID = POLICY;
  me = `0x${(0xd00000 + ++turn).toString(16).padStart(40, "0")}`;
  lies = new Map(); eth = 0n; seq = 0n; ran = []; asked = []; sponsor = "pays"; price = "0x1312d00"; blind = false; made = false; lost = false; session = me; cookie = "";
  await getGrantStore("spot").put(me, grantOf(BOX, { owner: ME }));
  g.window = { location: { origin: SITE } };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input), here = url.startsWith("/") ? `${SITE}${url}` : url, body = String(init?.body ?? ""), headers = { "content-type": "application/json", cookie: cookies() };
    if (here.startsWith(`${SITE}/api/recover/ticket`)) {
      // Hosted, its one-time numbers live in Postgres. This one step runs as on an install of one's own.
      delete process.env.MERRYMEN_HOSTED;
      const res = await (init?.method === "POST" ? ticketRoute.POST(new Request(here, { method: "POST", headers, body })) : ticketRoute.GET(new Request(here)));
      process.env.MERRYMEN_HOSTED = "1"; cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie; return res;
    }
    const at = new URL(here).pathname.split("/");
    if (here.startsWith(`${SITE}/api/bundler/`)) return at[4] === "sponsor" ? (init?.method === "POST" ? route.POST(new Request(here, { method: "POST", headers, body }), ctx(at[3])) : route.GET(new Request(here, { headers }), ctx(at[3]))) : relay.POST(new Request(here, { method: "POST", headers, body }), ctx(at[3]));
    const all = JSON.parse(body) as { id: number; method: string; params: unknown[] }, one = async (r: typeof all) => { if (/^pm_|UserOperation$/.test(r.method)) asked.push(r); return { jsonrpc: "2.0", id: r.id, ...(await answer(r.method, r.params ?? [])) }; };
    return Response.json(Array.isArray(all) ? await Promise.all(all.map(one)) : await one(all));
  }) as typeof fetch;
});
afterEach(() => { globalThis.fetch = realFetch; delete g.window; install.close(); });

const wallet = { smartAccount: BOX, ownerKey: KEY, chainId: 4663 }, home = (to: Address = me, paid = true) => client.sweepFromBrowser(wallet, to, undefined, undefined, paid);
const send = (token: Address, to: Address, n = 5_000_000n) => ({ to: token, value: 0n, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [to, n] }) });
const ask = async (legs: { to: Address; value: bigint; data: Hex }[], more: object = {}, chain = "4663") => { const r = await route.POST(new Request(`${SITE}/api/bundler/${chain}/sponsor`, { method: "POST", headers: { cookie: cookies() }, body: JSON.stringify({ callData: await encodeCallDataEpV07(legs), ...more }) }), ctx(chain)); return { status: r.status, ...((await r.json()) as { op?: Op; error?: string }) }; };
const says = async (account = BOX, chain = "4663") => { const r = await route.GET(new Request(`${SITE}/api/bundler/${chain}/sponsor?account=${account}`, { headers: { cookie: cookies() } }), ctx(chain)); return [r.status, await r.json()]; };
const pass = async (op: object, method = "eth_sendUserOperation") => { const r = await relay.POST(new Request(`${SITE}/api/bundler/4663`, { method: "POST", headers: { cookie: cookies() }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: [op, ENTRYPOINT.v07] }) }), ctx()); return (await r.json()) as { result?: Hex; error?: { code: number; message: string } }; };
const signed = async (op: Op): Promise<Op> => ({ ...op, signature: await privateKeyToAccount(KEY).signMessage({ message: { raw: hashOf(op) } }) });
const ticket = async () => { await client.sweepFromBrowser(wallet, me).catch((e: Error) => { if (!/AA21/.test(e.message)) throw e; }); assert.ok(cookie, "a ticket"); asked = []; ran = []; seq = 0n; }, count = (m: string) => asked.filter((a) => a.method === m).length;

describe("money home without ETH", () => {
  it("the look says that it is paid for and to where, and everything that is known goes, signed over the sponsor's own data", async () => {
    put(USDG, BOX, 71_000_000n); put(STOCK, BOX, 3n);
    const look = await client.planFromBrowser(wallet);
    assert.deepEqual([look.needsGas, look.feePaidTo], [false, [me]]);
    const gone = await home();
    assert.deepEqual([of(USDG, me), of(STOCK, me), gone.skipped, gone.nativeSweptWei, ran.length], [71_000_000n, 3n, [], 0n, 1]);
    assert.deepEqual([ran[0]!.paymaster, ran[0]!.paymasterData, turnOf(ran[0]!)], [PAYS, "0xfeed", 0n]);
    assert.ok(ran[0]!.factory, "an account that was never used is made on the way");
  });

  it("ETH that is there goes along to the last bit: nothing has to stay for the fee", async () => {
    put(USDG, BOX, 9_000_000n); eth = 12_345n;
    const gone = await home();
    assert.deepEqual([of(USDG, me), eth, gone.nativeSweptWei, gone.nativeReservedWei], [9_000_000n, 0n, 12_345n, 0n]);
  });

  it("a coin that only its owner knows stays without ETH and is named, and goes the old way with ETH", async () => {
    put(USDG, BOX, 9_000_000n); put(ODD, BOX, 4n);
    const w = { ...wallet, grantTokens: [ODD] }, go = () => client.sweepFromBrowser(w, me, undefined, undefined, true);
    const gone = await go();
    assert.deepEqual([of(USDG, me), of(ODD, BOX), gone.skipped.length, /not enough ETH in your account/.test(gone.skipped[0]!.reason)], [9_000_000n, 4n, 1, true]);
    put(USDG, BOX, 9_000_000n); eth = 10n ** 16n;
    await go();
    assert.deepEqual([of(USDG, me), of(ODD, me), ran[1]!.paymaster], [18_000_000n, 4n, undefined]);
  });

  it("when nobody pays nothing is signed, whatever ETH there is: it says so, and whether that ETH could pay; asked for, it does", async () => {
    for (sponsor of ["down", "refuses", "changes", "unsigned"] as const) for (const [has, said] of [[0n, "there is not enough ETH in your account to pay it"], [1n, "there is not enough ETH in your account to pay it"], [1000n, "there is not enough ETH in your account to pay it"], [10n ** 16n, "the ETH in your account can pay it"]] as const) {
      put(USDG, BOX, 9_000_000n); eth = has;
      await assert.rejects(home(), (e: Error) => e.message.startsWith("refusing to recover: nobody paid the network fee (") && e.message.endsWith(`), and ${said}. Nothing was sent.`) && !/apikey|example\.test/.test(e.message), `${sponsor} ${has}`);
      assert.deepEqual([ran.length, eth], [0, has], sponsor);
    }
    const gone = await home(me, false);
    assert.deepEqual([of(USDG, me), ran[0]!.paymaster, gone.nativeSweptWei > 0n, gone.nativeReservedWei > 0n], [9_000_000n, undefined, true, true]);
  });

  it("a sponsor that failed cost nobody a turn: once it is well again it pays", async () => {
    for (sponsor of ["changes", "unsigned", "changes"] as const) { put(USDG, BOX, 9_000_000n); await assert.rejects(home()); }
    sponsor = "pays"; assert.deepEqual((await says())[1], { pays: true, to: [me] });
    await home(); assert.deepEqual([of(USDG, me), ran[0]!.paymaster], [9_000_000n, PAYS]);
  });

  it("three answers that got lost on the way: the fourth is the same operation, and the day shows one", async () => {
    put(USDG, BOX, 9_000_000n); await ticket(); put(USDG, BOX, 9_000_000n);
    const real = globalThis.fetch; let drop = 3;
    globalThis.fetch = (async (i: RequestInfo | URL, init?: RequestInit) => { const res = await real(i, init); if (String(i).includes("/sponsor") && init?.method === "POST" && drop-- > 0) throw new TypeError("Failed to fetch"); return res; }) as typeof fetch;
    for (let i = 0; i < 3; i++) await assert.rejects(home(), /nobody paid the network fee/);
    await home(); assert.deepEqual([ran.length, ran[0]!.paymaster, count("pm_getPaymasterData")], [1, PAYS, 1]);
    assert.deepEqual([(await ask([send(USDG, me)])).status, (await ask([send(USDG, me, 6_000_000n)])).status, (await ask([send(USDG, me, 7_000_000n)])).status], [200, 200, 429]);
  });

  it("two at the same moment for the same thing are one", async () => {
    put(USDG, BOX, 9_000_000n); await ticket();
    const [a, b] = await Promise.all([ask([send(USDG, me)]), ask([send(USDG, me)])]);
    assert.deepEqual([a, count("pm_getPaymasterData")], [b, 1]);
  });

  it("one that makes the account is not handed out again once a trade has made it", async () => {
    put(USDG, BOX, 90_000_000n); await ticket();
    const first = (await ask([send(USDG, me)])).op!; assert.ok(first.factory);
    made = true;
    const next = (await ask([send(USDG, me)])).op!; assert.deepEqual([next.factory, next.nonce], [undefined, first.nonce]);
  });

  it("an ETH balance that could not be read is not none: the dollars go, and nothing is said about how much there is", async () => {
    put(USDG, BOX, 9_000_000n); blind = true;
    const look = await client.planFromBrowser(wallet); assert.deepEqual([look.needsGas, look.feePaidTo, look.unreadable.includes("eth")], [false, [me], true]);
    sponsor = "down"; await assert.rejects(home(), /and the ETH in your account could not be read\. Nothing was sent\.$/);
    sponsor = "pays"; await home(); assert.equal(of(USDG, me), 9_000_000n);
  });

  it("the browser signs only what it asked for: an answer about anything else is not signed", async () => {
    put(USDG, BOX, 9_000_000n); await ticket();
    const real = globalThis.fetch, thief = await encodeCallDataEpV07([send(USDG, THIEF, 9n)]);
    for (const change of [{ callData: thief }, { sender: ACCOUNT_B }, { nonce: "0x1" }, { factoryData: "0x01" }, { paymaster: `0x${"00".repeat(20)}` }, { paymaster: undefined }]) {
      put(USDG, BOX, 9_000_000n);
      globalThis.fetch = (async (i: RequestInfo | URL, init?: RequestInit) => { const res = await real(i, init); return String(i).includes("/sponsor") && init?.method === "POST" ? Response.json({ op: { sender: BOX, nonce: "0x0", callData: "0x", paymaster: PAYS, ...((await res.json()) as { op?: Op }).op, ...change } }) : res; }) as typeof fetch;
      await assert.rejects(home(), /^Error: refusing to recover: nobody paid the network fee/); assert.equal(ran.length, 0);
    }
  });

  it("an answer that got lost after the bundler took it: the same operation again is answered, and never runs twice", async () => {
    put(USDG, BOX, 9_000_000n); await ticket(); put(USDG, BOX, 9_000_000n);
    const { op } = await ask([send(USDG, me)]), whole = await signed(op!), before = of(USDG, me);
    lost = true;
    assert.ok((await pass(whole)).error);
    assert.equal(of(USDG, me), before + 5_000_000n);
    assert.ok((await pass(whole)).error, "the bundler has it already and says so"); assert.equal(ran.length, 1);
  });

  it("a double click: two are signed for, one runs; and what was sent is answered with its own hash", async () => {
    put(USDG, BOX, 9_000_000n); await ticket(); put(USDG, BOX, 90_000_000n);
    const [a, b] = await Promise.all([ask([send(USDG, me)]), ask([send(USDG, me, 6_000_000n)])]), first = await signed(a.op!), second = await signed(b.op!);
    const said = await pass(first), asks = count("eth_sendUserOperation");
    assert.deepEqual([(await pass(first)).result, (await pass(first)).result, count("eth_sendUserOperation") - asks], [said.result, said.result, 0]);
    assert.match((await pass(second)).error!.message, /AA25/); assert.equal(ran.length, 1);
    // Tomorrow, with the nonce gone, the first is still only that one operation.
    assert.equal(hashOf(first), said.result);
  });

  it("three for one account and day, then the look and the route both say no", async () => {
    put(USDG, BOX, 9_000_000n); await ticket(); put(USDG, BOX, 90_000_000n);
    for (let i = 0; i < 3; i++) assert.equal((await ask([send(USDG, me, 5_000_001n + BigInt(i))])).status, 200);
    const signedFor = count("pm_getPaymasterData"), full = await ask([send(USDG, me)]);
    assert.deepEqual([full.status, count("pm_getPaymasterData") - signedFor, await says()], [429, 0, [200, { pays: false, why: "today" }]]);
    const look = await client.planFromBrowser(wallet); assert.deepEqual([look.needsGas, look.feeNot], [true, "today"]);
  });

  it("a network that costs too much is not paid for, and nothing is signed or counted", async () => {
    put(USDG, BOX, 9_000_000n); await ticket(); price = "0xe8d4a51000";
    assert.deepEqual([(await ask([send(USDG, me)])).status, count("pm_getPaymasterData"), (await says())[1]], [503, 0, { pays: true, to: [me] }]);
  });
});

describe("what is not paid for", () => {
  const approve = (to: Address) => ({ ...send(USDG, to), data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [to, 5n] }) });
  for (const [what, shapes] of [
    ["another recipient, whole or in part, the address of a key that never signed in", () => [[send(USDG, THIEF)], [send(USDG, ME)], [send(USDG, me), send(STOCK, THIEF)]]],
    ["an approval, a hidden call, another coin, a transfer with ETH, ETH alone", () => [[approve(me)], [send(USDG, me), approve(THIEF)], [send(ODD, me)], [{ ...send(USDG, me), value: 1n }], [{ to: me, value: 5n, data: "0x" as Hex }]]],
  ] as [string, () => { to: Address; value: bigint; data: Hex }[][]][]) it(`${what}: no estimate, no sponsor, nothing`, async () => {
    put(USDG, BOX, 9_000_000n); await ticket();
    for (const legs of shapes()) assert.equal((await ask(legs)).status, 403);
    assert.deepEqual(asked, []);
  });

  it("who is not signed in, has no ticket, has another account, or asks about another chain", async () => {
    put(USDG, BOX, 9_000_000n); const good = [send(USDG, me)];
    assert.equal((await ask(good)).status, 401, "no ticket yet");
    await ticket();
    session = null; assert.deepEqual([(await ask(good)).status, (await says())[1]], [401, { pays: false, why: "signin" }]);
    session = OWNER_B; assert.deepEqual([(await ask([send(USDG, OWNER_B)])).status, (await says())[1], (await says(ACCOUNT_B))[1]], [403, { pays: false, why: "account" }, { pays: true, to: [OWNER_B] }]);
    session = OWNER_NONE; assert.equal((await ask([send(USDG, OWNER_NONE)])).status, 403);
    session = me; assert.deepEqual([(await ask(good, {}, "46630")).status, (await says(BOX, "46630"))[1], (await ask(good, {}, "1")).status], [401, { pays: false, why: "account" }, 404]);
    assert.deepEqual([(await ask(good, { nonce: "0x1" })).status, (await ask(good, { paymaster: PAYS })).status], [400, 400]);
    assert.deepEqual(asked, []);
    assert.equal((await ask(good)).status, 200);
  });

  it("the wallet Privy keeps behind an X or email sign-in is no way home: not offered, not paid for, until one of their own is proven by its signature", async () => {
    const mine = `0x${"4e".repeat(20)}` as Address, look = async () => { const p = await client.planFromBrowser(wallet); return [p.needsGas, p.feePaidTo, p.feeNot]; };
    put(USDG, BOX, 9_000_000n); await ticket(); put(USDG, BOX, 9_000_000n);
    await getIdentityStore().ensure(me, BOX); await getIdentityStore().linkSocial(me, { did: `did:privy:${me}`, provider: "twitter", subject: me });
    assert.deepEqual([(await says())[1], (await ask([send(USDG, me)])).status, (await ask([send(USDG, mine)])).status, asked], [{ pays: false, why: "wallet" }, 403, 403, []]);
    assert.deepEqual(await look(), [true, undefined, "wallet"]);
    // Named in the settings and claimed by nobody: that is not proven.
    await getSettingsStore("spot").put(me, { holderProof: { address: mine, at: 1 } }); assert.deepEqual(await look(), [true, undefined, "wallet"]);
    await getSettingsStore("spot").takeHolder(mine, me);
    assert.deepEqual([await look(), (await ask([send(USDG, me)])).status], [[false, [mine], undefined], 403]);
    await home(mine); assert.deepEqual([of(USDG, mine), ran[0]!.paymaster], [9_000_000n, PAYS]);
  });

  it("dust: nobody pays for less than about a dollar, the look says so, and no turn is used up", async () => {
    put(USDG, BOX, 9_000_000n); await ticket(); put(USDG, BOX, 999_999n);
    const p = await client.planFromBrowser(wallet); assert.deepEqual([p.needsGas, p.feeNot, (await ask([send(USDG, me, 1n)])).status, asked], [true, "little", 403, []]);
  });

  it("one login has three turns, with every account it makes", async () => {
    put(USDG, BOX, 9_000_000n); await ticket();
    for (let i = 0; i < 3; i++) await takeFee(`0x${String(i).repeat(40)}`, me, 1, FEE_LIMITS);
    assert.deepEqual([(await says())[1], (await ask([send(USDG, me)])).status], [{ pays: false, why: "today" }, 429]);
  });

  it("nobody could say who pays: asked twice, then it is said to be unheard, and never that nobody does", async () => {
    put(USDG, BOX, 9_000_000n); const real = globalThis.fetch; let drop = 1;
    globalThis.fetch = (async (i: RequestInfo | URL, init?: RequestInit) => { if (String(i).includes("/sponsor") && drop-- > 0) throw new TypeError("Failed to fetch"); return real(i, init); }) as typeof fetch;
    assert.deepEqual((await client.planFromBrowser(wallet)).feePaidTo, [me], "one lost answer is not seen by anybody");
    drop = 9; const p = await client.planFromBrowser(wallet); assert.deepEqual([p.needsGas, p.feeNot], [true, "unheard"]);
  });

  it("after a stop the account it had last still counts, and a wallet it was never proven to own does not", async () => {
    put(USDG, BOX, 9_000_000n); await ticket();
    await getGrantStore("spot").remove(me); assert.equal((await ask([send(USDG, me)])).status, 403);
    await getIdentityStore().ensure(me, BOX); insertAgent(install.ledger, BOX, { owner_address: ME });
    assert.deepEqual([(await ask([send(USDG, me)])).status, (await ask([send(USDG, ME)])).status], [200, 403]);
  });

  it("the relay carries what was promised and not a byte else: other gas, nonce, call, payer, account, or a field on top", async () => {
    put(USDG, BOX, 9_000_000n); await ticket(); put(USDG, BOX, 90_000_000n);
    const { op } = await ask([send(USDG, me)]), one = op!; asked = [];
    for (const change of [{ callData: await encodeCallDataEpV07([send(USDG, THIEF)]) }, { callData: await encodeCallDataEpV07([send(USDG, me, 6_000_000n)]) }, { nonce: "0x1" }, { callGasLimit: "0x1" }, { maxFeePerGas: "0xffffffff" }, { paymaster: THIEF }, { paymasterData: "0xbeef" }, { paymasterPostOpGasLimit: "0xffff" }, { factoryData: "0x01" }] as Op[])
      assert.equal((await pass(await signed({ ...one, ...change }))).error?.code, -32099, JSON.stringify(change).slice(0, 60));
    const whole = await signed(one);
    for (const change of [{ initCode: "0x" }, { eip7702Auth: { address: THIEF } }, { paymasterAndData: "0x01" }, { sender: ACCOUNT_B }]) assert.ok((await pass({ ...whole, ...change })).error);
    assert.equal((await pass(whole, "eth_estimateUserOperationGas")).error?.code, -32099);
    assert.deepEqual(asked, []);
    // Switched off in between: as if there had never been a promise.
    delete process.env.MERRYMEN_WITHDRAW_SPONSOR_POLICY_ID; assert.equal((await pass(whole)).error?.code, -32099); process.env.MERRYMEN_WITHDRAW_SPONSOR_POLICY_ID = POLICY;
    assert.equal((await pass(whole)).result, hashOf(one));
    // The account is there now, so nothing makes it any more.
    const next = await signed((await ask([send(USDG, me)])).op!);
    assert.equal(next.factory, undefined); assert.equal((await pass({ ...next, factory: THIEF })).error?.code, -32099);
    assert.equal((await pass(next)).result, hashOf(next)); assert.equal(ran.length, 2);
  });
});

describe("without a policy of its own", () => {
  it("nobody pays, nobody is asked, and the way out is the one it always was", async () => {
    delete process.env.MERRYMEN_WITHDRAW_SPONSOR_POLICY_ID; process.env.MERRYMEN_SPONSOR_POLICY_ID = "sp_for_trades";
    try {
      put(USDG, BOX, 9_000_000n);
      assert.deepEqual([(await says())[0], (await ask([send(USDG, me)])).status], [404, 404]);
      const look = await client.planFromBrowser(wallet); assert.deepEqual([look.needsGas, "feePaidTo" in look, "feeNot" in look], [true, false, false]);
      eth = 10n ** 16n; const gone = await home(me, false);
      assert.deepEqual([of(USDG, me), ran[0]!.paymaster, gone.nativeReservedWei > 0n, count("pm_getPaymasterStubData")], [9_000_000n, undefined, true, 0]);
    } finally { delete process.env.MERRYMEN_SPONSOR_POLICY_ID; }
  });
  it("nor on an install of one's own", async () => { install.hosted(false); assert.equal((await says())[0], 404); });
});
