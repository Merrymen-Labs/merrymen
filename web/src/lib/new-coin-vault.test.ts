/**
 * COINS COME HOME FROM THE VAULT FOR NEW COINS. Whose vault it is comes from
 * the permission we hold or from the factory, and what cannot be found out holds
 * nothing else up. Then the way itself, through both handlers as they are: an
 * owner signs, the ticket names the vault of their own account, and the relay
 * carries the step that empties it, for the gas estimate as for the send.
 */
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { encodeCallDataEpV07 } from "@zerodev/sdk";
import { decodeFunctionData, encodeAbiParameters, encodeErrorResult, encodeFunctionData, erc20Abi, keccak256, parseAbi, toHex, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { CASH, ENTRYPOINT, GRANT_TRENCHER, TRENCHER_FACTORY_ABI, TRENCHER_VAULT_ABI, UNISWAP } from "@merrymen/core";
import { getGrantStore } from "@merrymen/grant-store";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ACCOUNT_A, ACCOUNT_B, grantOf, openTestInstall, OWNER_A, OWNER_B, type TestInstall } from "./route-testing";
import { readTicket } from "./recovery-ticket";

const FACTORY = `0x${"f4".repeat(20)}` as Address, NAMED = `0x${"7a".repeat(20)}` as Address, FROM_FACTORY = `0x${"8b".repeat(20)}` as Address, STRANGER = `0x${"99".repeat(20)}` as Address;
const COIN = `0x${"c0".repeat(20)}` as Address, HOME = `0x${"11".repeat(20)}` as Address, CODE = "0x60006000fd" as Hex;
const ENTRY = parseAbi(["function getSenderAddress(bytes initCode)", "error SenderAddressResult(address sender)"]);
const owner = privateKeyToAccount(`0x${"21".repeat(32)}`), realFetch = globalThis.fetch;

/** The chain: who the vault says it belongs to, what the factory says, and whether anybody answers. */
let vaultOwner: Address | null, factoryCode: Hex, silent: boolean, /** Nothing stands at the named address. */ bare: boolean, sentOn: { method: string; callData: Hex }[];
let install: TestInstall, handlers: { ticketGet: (r: Request) => Promise<Response>; ticketPost: (r: Request) => Promise<Response>; relay: (r: Request, ctx: { params: Promise<{ chainId: string }> }) => Promise<Response> };
let newCoinVaultOf: typeof import("./new-coin-vault").newCoinVaultOf;

const word = (a: Address) => encodeAbiParameters([{ type: "address" }], [a]);
function chain(method: string, params: unknown[]): unknown {
  const no = { error: { code: 3, message: "execution reverted" } };
  if (method === "eth_chainId") return { result: toHex(4663) };
  if (method === "eth_getCode") return { result: String(params[0]).toLowerCase() === FACTORY ? factoryCode : "0x" };
  if (method !== "eth_call") throw new Error(`nobody expected ${method}`);
  const { to, data } = params[0] as { to: string; data: Hex }, at = to.toLowerCase();
  if (at === ENTRYPOINT.v07.toLowerCase()) return { error: { code: 3, message: "execution reverted", data: encodeErrorResult({ abi: ENTRY, errorName: "SenderAddressResult", args: [ACCOUNT_A] }) } };
  if (silent) return { error: { code: -32000, message: "the node is asleep" } };
  if (at === NAMED && bare) return { result: "0x" };
  if (at === NAMED && vaultOwner) return { result: word(vaultOwner) };
  if (at === FACTORY) {
    const { functionName } = decodeFunctionData({ abi: TRENCHER_FACTORY_ABI, data });
    const said = { cash: CASH.USDG, bridge: CASH.WETH, router: UNISWAP.swapRouter02, poolFactory: UNISWAP.v3Factory, vaultFor: FROM_FACTORY, deploy: undefined }[functionName];
    if (said) return { result: word(said as Address) };
  }
  return no;
}

before(async () => {
  // Read once, when the module loads.
  process.env.NEXT_PUBLIC_TRENCHER_FACTORY = FACTORY; process.env.NEXT_PUBLIC_TRENCHER_FACTORY_CODE_HASH = keccak256(CODE);
  const ticket = await import("../app/api/recover/ticket/route");
  handlers = { ticketGet: ticket.GET, ticketPost: ticket.POST, relay: (await import("../app/api/bundler/[chainId]/route")).POST };
  ({ newCoinVaultOf } = await import("./new-coin-vault"));
});
after(() => { delete process.env.NEXT_PUBLIC_TRENCHER_FACTORY; delete process.env.NEXT_PUBLIC_TRENCHER_FACTORY_CODE_HASH; });
beforeEach(async () => {
  install = await openTestInstall(["MERRYMEN_BUNDLER_API_KEY", "MERRYMEN_PUBLIC_ORIGIN"]);
  process.env.MERRYMEN_BUNDLER_API_KEY = "a-key-for-this-test";
  vaultOwner = ACCOUNT_A; factoryCode = CODE; silent = false; bare = false; sentOn = [];
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    const asked = JSON.parse(String(init?.body));
    const answer = (r: { id: number; method: string; params: unknown[] }) => {
      if (/UserOperation/.test(r.method)) { sentOn.push({ method: r.method, callData: (r.params[0] as { callData: Hex }).callData }); return { jsonrpc: "2.0", id: r.id, result: { taken: true } }; }
      return { jsonrpc: "2.0", id: r.id, ...(chain(r.method, r.params) as object) };
    };
    return Response.json(Array.isArray(asked) ? asked.map(answer) : answer(asked));
  }) as typeof fetch;
});
afterEach(() => { globalThis.fetch = realFetch; install.close(); });

const trencher = (vault: Address, more = {}) => grantOf(ACCOUNT_A, { grantFeatures: [GRANT_TRENCHER], trencherVaultAddress: vault, trencherFactoryAddress: FACTORY, ...more });

describe("which vault it is", () => {
  const here = { chainId: 4663, hosted: true };
  const hold = (vault: Address, more = {}) => getGrantStore("spot").put(OWNER_A, trencher(vault, more));

  it("the one the permission we hold for this account names", async () => {
    await hold(NAMED);
    assert.equal(await newCoinVaultOf(ACCOUNT_A, here), NAMED);
  });

  it("it still stands when the chain does not answer, and gives way when the chain says that it is somebody else's", async () => {
    await hold(NAMED); silent = true;
    assert.equal(await newCoinVaultOf(ACCOUNT_A, here), NAMED);
    silent = false; vaultOwner = ACCOUNT_B;
    assert.equal(await newCoinVaultOf(ACCOUNT_A, here), FROM_FACTORY);
  });

  it("what names no owner is no vault: the factory says which one it is", async () => {
    await hold(NAMED); vaultOwner = null; assert.equal((await newCoinVaultOf(ACCOUNT_A, here))?.toLowerCase(), FROM_FACTORY);
    bare = true; assert.equal((await newCoinVaultOf(ACCOUNT_A, here))?.toLowerCase(), FROM_FACTORY, "nothing stands there at all");
  });
  it("a permission counts for its own account and its own network alone", async () => {
    await getGrantStore("spot").put(OWNER_B, { ...trencher(NAMED), smartAccount: ACCOUNT_B });
    assert.equal(await newCoinVaultOf(ACCOUNT_A, here), FROM_FACTORY, "somebody else's names nothing for this one");
    await hold(NAMED, { chainId: 46630 });
    assert.equal(await newCoinVaultOf(ACCOUNT_A, here), FROM_FACTORY);
    assert.equal(await newCoinVaultOf(ACCOUNT_A, { ...here, chainId: 46630 }), null, "there are none on the test network");
  });

  it("after a stop there is no permission, and the factory says it", async () => {
    await getGrantStore("spot").remove(OWNER_A);
    assert.equal(await newCoinVaultOf(ACCOUNT_A, here), FROM_FACTORY);
  });

  it("nobody can say it when the factory does not answer, is not there, is not the one we know, or this build has none", async () => {
    await getGrantStore("spot").remove(OWNER_A);
    for (const trouble of [() => { silent = true; }, () => { silent = false; factoryCode = "0x"; }, () => { factoryCode = "0x6001"; }]) { trouble(); assert.equal(await newCoinVaultOf(ACCOUNT_A, here), null); }
    factoryCode = CODE;
    assert.equal(await newCoinVaultOf(ACCOUNT_A, here, null), null);
  });
});

describe("from the owner's signature to the relay, on an install of one's own", () => {
  const onDisk = () => path.join(install.home, "grant.json");
  beforeEach(() => { install.hosted(false); writeFileSync(onDisk(), JSON.stringify(trencher(NAMED))); });

  /** What the browser does: ask, sign with the owner's key, hand the signature back. */
  async function ticketFor({ wallet = "", also = {} }: { wallet?: string; also?: object } = {}) {
    const url = `http://127.0.0.1:3100/api/recover/ticket${wallet}`, { nonce, message } = (await (await handlers.ticketGet(new Request(url))).json()) as { nonce: string; message: string };
    const res = await handlers.ticketPost(new Request(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nonce, signature: await owner.signMessage({ message }), chainId: 4663, ...also }) }));
    const cookie = res.headers.get("set-cookie")?.split(";")[0] ?? "";
    return { status: res.status, cookie, ticket: readTicket(cookie.replace("merrymen_recovery=", "")) };
  }
  async function relay(cookie: string, method: string, calls: { to: Address; value?: bigint; data?: Hex }[]): Promise<{ result?: unknown; error?: { message: string } }> {
    const callData = await encodeCallDataEpV07(calls.map((c) => ({ value: 0n, data: "0x" as Hex, ...c })));
    const res = await handlers.relay(new Request("http://127.0.0.1:3100/api/bundler/4663", {
      method: "POST", headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: [{ sender: ACCOUNT_A, nonce: "0x0", callData, signature: "0x" }, ENTRYPOINT.v07] }),
    }), { params: Promise.resolve({ chainId: "4663" }) });
    return res.json() as never;
  }
  const back = (vault: Address, coin: Address = COIN) => ({ to: vault, data: encodeFunctionData({ abi: TRENCHER_VAULT_ABI, functionName: "recover", args: [coin] }) });
  const out = { to: CASH.USDG as Address, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [HOME, 5n] }) };
  const BOTH = ["eth_estimateUserOperationGas", "eth_sendUserOperation"];

  it("what lies in the vault comes home, and then the account is emptied as ever", async () => {
    const { status, ticket, cookie } = await ticketFor();
    assert.deepEqual([status, ticket?.smartAccount, ticket?.newCoinVault], [200, ACCOUNT_A, NAMED]);
    for (const method of BOTH) assert.deepEqual(await relay(cookie, method, [back(NAMED), back(NAMED, HOME)]), { jsonrpc: "2.0", id: 1, result: { taken: true } });
    assert.ok((await relay(cookie, BOTH[1]!, [out])).result);
    assert.deepEqual(sentOn.map((s) => s.method), [...BOTH, BOTH[1]]);
  });

  it("no other vault: that is turned away before anybody is asked for an estimate", async () => {
    const { cookie } = await ticketFor();
    for (const method of BOTH) for (const calls of [[back(FROM_FACTORY)], [back(NAMED), back(STRANGER)], [back(NAMED), out], [{ ...back(NAMED), value: 1n }]]) assert.ok((await relay(cookie, method, calls)).error, method);
    assert.equal(sentOn.length, 0);
  });

  it("which one it is was decided here: a request that names one is not understood at all", async () => {
    for (const also of [{ newCoinVault: STRANGER }, { vault: STRANGER }, { factory: STRANGER }]) assert.deepEqual(await ticketFor({ also }), { status: 400, cookie: "", ticket: null });
  });

  it("after a stop it is the one the factory names", async () => {
    rmSync(onDisk());
    const { ticket, cookie } = await ticketFor();
    assert.equal(ticket?.newCoinVault, FROM_FACTORY);
    for (const method of BOTH) assert.ok((await relay(cookie, method, [back(FROM_FACTORY)])).result);
  });

  it("and when nobody can say which one, everything else goes and the coins there stay", async () => {
    rmSync(onDisk()); silent = true;
    const { status, ticket, cookie } = await ticketFor();
    assert.deepEqual([status, ticket?.smartAccount, ticket?.newCoinVault], [200, ACCOUNT_A, undefined]);
    assert.ok((await relay(cookie, BOTH[1]!, [out])).result);
    assert.match((await relay(cookie, BOTH[1]!, [back(FROM_FACTORY)])).error!.message, /names no vault for new coins/);
  });

  it("a Perps wallet has none", async () => {
    const { status, ticket } = await ticketFor({ wallet: "?wallet=perps" });
    assert.deepEqual([status, ticket?.purpose, ticket?.newCoinVault], [200, "perps", undefined]);
  });
});
