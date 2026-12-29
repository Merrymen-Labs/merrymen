"use client";
/**
 * TAKING OUT A PART: some of the dollars from the agent's account to one wallet, signed by whoever owns it, once.
 *
 * ONCE, AND THE CHAIN SEES TO IT, as when an agent is paid for (plan-pay.ts). What is signed is the very place in line
 * that was looked at, and the chain takes each place once: two windows, a press after a reload and "everything" in
 * another tab can all sign, and still no more than one of them goes through. The place is the owner's own. The agent
 * signs with another validator, which the entry point counts by itself, so neither ever takes the other's turn.
 *
 * WHAT WAS SENT IS WRITTEN DOWN BEFORE IT IS SENT (the slip), and as long as nobody knows how it ended a next try takes
 * the same place. So whoever presses again after a lost answer sends one of the two, never both.
 *
 * ONLY WHAT IS FREE MAY BE WRITTEN: the dollars the chain shows, less those of orders under way. That is asked again when
 * all is prepared and nothing is signed yet. If the agent spends them in the last second all the same, the transfer is
 * turned back as a whole: the coin moves the exact sum or nothing.
 */
import { createPublicClient, erc20Abi, http, parseAbiItem, type Hex, type RpcUserOperation } from "viem";
import { formatUserOperationRequest, getUserOperationHash } from "viem/account-abstraction";
import { privateKeyToAccount } from "viem/accounts";
import { signerToEcdsaValidator } from "@zerodev/ecdsa-validator";
import { createKernelAccount, createKernelAccountClient } from "@zerodev/sdk";
import { getEntryPoint, KERNEL_V3_3 } from "@zerodev/sdk/constants";
import { accountIndexForPurpose, assertDerivedAccount, CASH, robinhoodChain } from "@merrymen/core";
import type { SponsoredOp } from "@merrymen/recover";
import { userOpGasConfig } from "../../../worker/src/gas";
import { isRevocationFeeShortfall } from "./permission-revocation";
import { paymentCall, refusedOutright } from "./plan-pay";
import { askSponsor, getRecoveryTicket, relayUrl, type BrowserWallet } from "./recover-client";
import { walletUrl } from "./wallet-param";

export interface Try { hash: Hex; usd6: string; to: Hex }
/** What this browser keeps of what it sent. `at`: the place in line all the tries share. `block`: nothing of it is older. `sentMs` nought: none of them is under way, but the place is still open. */
export interface Slip { account: Hex; at: string; block: string; sentMs: number; tries: Try[] }
export interface Look { at: bigint; block: bigint; cash: bigint; /** Dollars of orders under way. Null: nobody could say. */ held: bigint | null; ether: bigint }
export interface Ask { usd6: bigint; to: Hex; /** The place that was looked at when the sum was written. */ at: bigint; /** Merrymen pays the fee. */ paid: boolean }

export type Why = "free" | "moved" | "ether" | "fee" | "unread" | "refused" | "leaving" | "keep";
/** Handed over, and only the chain's own record tells the rest; or nothing left, and why. */
export type Handed = { kind: "way"; slip: Slip } | { kind: "none"; why: Why; free: bigint | null };
/** `stays`: the place is still open, so a try of ours may yet go, and a next one takes the same place. `other`: something else of the owner's went in its place. */
export type Became = { kind: "arrived"; usd6: bigint; to: Hex; tx: Hex; atMs: number | null } | { kind: "way" } | { kind: "unheard" } | { kind: "none"; stays: boolean; other: boolean };

export const freeOf = (l: Look): bigint | null => (l.held === null ? null : l.cash > l.held ? l.cash - l.held : 0n);

export interface Desk {
  account: Hex;
  look(): Promise<Look>;
  /** Prepared for that place and paid for, and not signed. */
  build(ask: Ask): Promise<{ hash: Hex; sign(): Promise<{ send(): Promise<unknown> }> }>;
  /** The slip of a try nobody has heard the end of, from whichever window. */
  kept(): Slip | null;
  /** Written down before it is sent. False: this browser keeps nothing, and then nothing is sent. */
  keep(slip: Slip): boolean;
  /** Everything is being taken out, from whichever window. */
  leaving?(): boolean;
}

export async function takePart(d: Desk, ask: Ask, now = Date.now()): Promise<Handed> {
  const none = (why: Why, free: bigint | null = null): Handed => ({ kind: "none", why, free });
  /** Is it still the place that was looked at, and is there still enough? */
  const still = async (): Promise<Look | Handed> => {
    let l: Look; try { l = await d.look(); } catch { return none("unread"); }
    const open = d.kept(); if (l.at !== ask.at || (open && BigInt(open.at) !== l.at)) return none("moved", freeOf(l));
    const free = freeOf(l); if (free === null) return none("unread");
    return ask.usd6 > free ? none("free", free) : l;
  };
  if (ask.usd6 <= 0n) return none("refused");
  const first = await still(); if ("kind" in first) return first;
  if (!ask.paid && first.ether === 0n) return none("ether");

  let op: Awaited<ReturnType<Desk["build"]>>;
  try { op = await d.build(ask); } catch (e) {
    const l = await still(); if ("kind" in l) return l;
    return none(ask.paid ? "fee" : isRevocationFeeShortfall(e) ? "ether" : "refused");
  }
  const again = await still(); if ("kind" in again) return again;
  let signed: { send(): Promise<unknown> };
  try { signed = await op.sign(); } catch { return none("refused"); }
  if (d.leaving?.()) return none("leaving");
  // Another window may have written one for the same place meanwhile: whichever goes, the slip knows it.
  const before = d.kept(), slip: Slip = { account: d.account, at: String(ask.at), block: before?.block ?? String(first.block), sentMs: now, tries: [...(before?.tries ?? []), { hash: op.hash, usd6: String(ask.usd6), to: ask.to }].slice(-12) };
  if (!d.keep(slip)) return none("keep");
  try { await signed.send(); } catch (e) {
    // Only a plain no ends the waiting. A dropped line, or a place that is taken, says nothing about how ours ended.
    if (isRevocationFeeShortfall(e) || refusedOutright(e)) { d.keep({ ...slip, sentMs: before?.sentMs ?? 0 }); return none(isRevocationFeeShortfall(e) ? "ether" : "refused"); }
  }
  return { kind: "way", slip };
}

/** How long one that was sent may still be under way. A sponsor's signature is good for ten minutes, and nobody carries an operation for longer. */
export const WAY_MS = 15 * 60_000;
export interface Ledger { /** The next place in this line. */ place(): Promise<bigint>; /** What took a place, once the record has it. Null: it is not in there. */ took(at: bigint, from: bigint): Promise<{ hash: Hex; success: boolean; tx: Hex; atMs: number | null } | null> }

export async function whatBecame(r: Ledger, slip: Slip, now = Date.now()): Promise<Became> {
  try {
    const at = BigInt(slip.at);
    // A clock that was set back is no reason to wait for longer.
    if ((await r.place()) <= at) return Math.abs(now - slip.sentMs) < WAY_MS ? { kind: "way" } : { kind: "none", stays: true, other: false };
    const took = await r.took(at, BigInt(slip.block)); if (!took) return { kind: "unheard" };
    const ours = slip.tries.find((t) => t.hash.toLowerCase() === took.hash.toLowerCase());
    return ours && took.success ? { kind: "arrived", usd6: BigInt(ours.usd6), to: ours.to, tx: took.tx, atMs: took.atMs } : { kind: "none", stays: false, other: !ours };
  } catch { return { kind: "unheard" }; }
}

const NONCE = parseAbiItem("function getNonce(address sender, uint192 key) view returns (uint256)"), DEPOSIT = parseAbiItem("function balanceOf(address) view returns (uint256)");
const USED = parseAbiItem("event UserOperationEvent(bytes32 indexed userOpHash, address indexed sender, address indexed paymaster, uint256 nonce, bool success, uint256 actualGasCost, uint256 actualGasUsed)");
/** It is looked for from the block it was sent in, in pieces of about two weeks: a place that stayed open may be taken long after, and until that is found nothing more can go from this browser. */
const PIECE = 9_000_000n, PIECES = 12;
const chain = robinhoodChain, entryPoint = getEntryPoint("0.7"), reader = () => createPublicClient({ chain, transport: http() });

/** What became of it, read from the chain alone: no key, no sign-in and none of our servers. */
export const partBecame = (slip: Slip): Promise<Became> => whatBecame(ledgerOf(reader(), slip), slip);
export function ledgerOf(pub: Pick<ReturnType<typeof reader>, "readContract" | "getBlockNumber" | "getLogs" | "getBlock">, slip: Slip): Ledger {
  return {
    place: () => pub.readContract({ address: entryPoint.address, abi: [NONCE], functionName: "getNonce", args: [slip.account, BigInt(slip.at) >> 64n] }),
    took: async (at, from) => {
      const head = await pub.getBlockNumber({ cacheTime: 0 });
      for (let i = 0, a = from; i < PIECES && a <= head; i++, a += PIECE) {
        const logs = await pub.getLogs({ address: entryPoint.address, event: USED, args: { sender: slip.account }, fromBlock: a, toBlock: a + PIECE - 1n < head ? a + PIECE - 1n : head }), hit = logs.find((l) => l.args.nonce === at);
        if (!hit?.args.userOpHash) continue;
        const atMs = await pub.getBlock({ blockNumber: hit.blockNumber }).then((b) => Number(b.timestamp) * 1000, () => null);
        return { hash: hit.args.userOpHash, success: hit.args.success === true, tx: hit.transactionHash, atMs };
      }
      return null;
    },
  };
}

/** Dollars of this account's orders under way, as our books have them. Null: nobody could say, or it is another account. */
async function heldNow(account: string): Promise<bigint | null> {
  try {
    const r = await fetch(walletUrl("/api/grants", "spot"), { cache: "no-store", signal: AbortSignal.timeout(15_000) }); if (!r.ok) return null;
    const now = (await r.json()) as { grant?: { smartAccount?: string }; pendingUsdg?: unknown };
    return now.grant?.smartAccount?.toLowerCase() === account.toLowerCase() && typeof now.pendingUsdg === "number" && now.pendingUsdg >= 0 ? BigInt(Math.ceil(now.pendingUsdg * 1e6)) : null;
  } catch { return null; }
}

/** What came back is this withdrawal, in this place, and somebody pays for it: only then is it signed. */
export function paidFor(op: SponsoredOp, mine: { sender: Hex; nonce: bigint; callData: Hex; factory?: Hex; factoryData?: Hex }) {
  const same = (a?: string, b?: string) => (a ?? "").toLowerCase() === (b ?? "").toLowerCase();
  if (!same(op.sender, mine.sender) || !same(op.callData, mine.callData) || BigInt(op.nonce) !== mine.nonce || !same(op.factory, mine.factory) || !same(op.factoryData, mine.factoryData)) throw new Error("what came back is not this withdrawal");
  if (!/^0x[0-9a-f]{40}$/i.test(op.paymaster) || BigInt(op.paymaster) === 0n) throw new Error("what came back is not paid for");
  const n = (k: Exclude<keyof SponsoredOp, "factory" | "factoryData">) => BigInt(op[k]);
  return {
    sender: mine.sender, nonce: mine.nonce, callData: mine.callData, ...(mine.factory && mine.factoryData ? { factory: mine.factory, factoryData: mine.factoryData } : {}), callGasLimit: n("callGasLimit"), verificationGasLimit: n("verificationGasLimit"), preVerificationGas: n("preVerificationGas"),
    maxFeePerGas: n("maxFeePerGas"), maxPriorityFeePerGas: n("maxPriorityFeePerGas"), paymaster: op.paymaster, paymasterData: op.paymasterData, paymasterVerificationGasLimit: n("paymasterVerificationGasLimit"), paymasterPostOpGasLimit: n("paymasterPostOpGasLimit"),
  };
}

/** The desk of one wallet in this browser. Throws where its key is not this account's. */
export async function partDesk(w: BrowserWallet, slips: Pick<Desk, "kept" | "keep" | "leaving">): Promise<Desk> {
  const signer = w.ownerAccount ?? (w.ownerKey ? privateKeyToAccount(w.ownerKey) : null); if (!signer || w.chainId !== chain.id) throw new Error("nobody here can sign for this account");
  const pub = reader(), sudo = await signerToEcdsaValidator(pub, { signer, entryPoint, kernelVersion: KERNEL_V3_3 });
  const account = await createKernelAccount(pub, { entryPoint, kernelVersion: KERNEL_V3_3, plugins: { sudo }, index: accountIndexForPurpose("spot") });
  assertDerivedAccount(account.address, "taking money out"); if (account.address.toLowerCase() !== w.smartAccount.toLowerCase()) throw new Error("this key does not control the account shown");
  const url = relayUrl(chain.id, "spot"), client = createKernelAccountClient({ account, chain, bundlerTransport: http(url), userOperation: userOpGasConfig(pub, url) });
  return {
    ...slips, account: account.address,
    look: async () => {
      const [block, at, cash, held, own, deposit] = await Promise.all([pub.getBlockNumber({ cacheTime: 0 }), account.getNonce({ key: 0n }), pub.readContract({ address: CASH.USDG as Hex, abi: erc20Abi, functionName: "balanceOf", args: [account.address] }), heldNow(account.address), pub.getBalance({ address: account.address }), pub.readContract({ address: entryPoint.address, abi: [DEPOSIT], functionName: "balanceOf", args: [account.address] })]);
      return { block, at, cash, held, ether: own + deposit };
    },
    build: async ({ usd6, to, at, paid }) => {
      await getRecoveryTicket(w);
      const callData = await account.encodeCalls([paymentCall(to, usd6)]);
      const op = paid ? paidFor(await askSponsor(w)(callData), { sender: account.address, nonce: at, callData, ...(await account.getFactoryArgs()) }) : await client.prepareUserOperation({ callData, nonce: at });
      const hash = getUserOperationHash({ userOperation: { ...op, signature: "0x" } as never, chainId: chain.id, entryPointAddress: entryPoint.address, entryPointVersion: "0.7" });
      return { hash, sign: async () => {
        const signed = { ...op, signature: await account.signUserOperation({ ...op, signature: "0x" } as never) };
        return { send: () => client.request({ method: "eth_sendUserOperation", params: [formatUserOperationRequest(signed as never) as RpcUserOperation<"0.7"> as never, entryPoint.address] }) };
      } };
    },
  };
}
