"use client";
/**
 * PAYING FOR AN AGENT: dollars from its account to Merrymen, signed by whoever owns it, once.
 *
 * ONE NUMBER IS PAID ONCE, AND THE CHAIN SEES TO IT. The server says how many payments it has counted, and the next one
 * bears the number after that. The number is written into the operation's own nonce, where the chain takes each only
 * once: a second press, a second window, a reload in between or an answer that got lost can all sign again, and still
 * no more than one of them goes through. So "press again" is safe to say even when nobody knows how the last one ended.
 * What is signed is the very place in line that was looked at. Whoever is asked for a signature may take their time, and
 * a place that was read anew after that would be the one behind a payment that went through in the meantime.
 *
 * WHERE IT WAS USED BY AN OPERATION THAT WAS TURNED BACK, the chain's own record says so, and the number may be tried
 * once more. Where the record says that it went through, nothing is signed. Where it does not say how the last one
 * ended, nothing is signed either, and that is what is told. Where it was used longer ago than the record is read back,
 * the server tells: it has read every payment since, and would have counted it.
 *
 * It goes the way money goes home: the owner's signature is made in this browser, and the relay carries it because it is
 * a plain transfer to one address (recovery-shape.ts). Nobody else can start it, and nothing starts it by itself.
 */
import { createPublicClient, encodeFunctionData, erc20Abi, http, parseAbiItem, type Hex, type RpcUserOperation } from "viem";
import { formatUserOperationRequest, getUserOperationHash } from "viem/account-abstraction";
import { privateKeyToAccount } from "viem/accounts";
import { signerToEcdsaValidator } from "@zerodev/ecdsa-validator";
import { createKernelAccount, createKernelAccountClient } from "@zerodev/sdk";
import { getEntryPoint, KERNEL_V3_3 } from "@zerodev/sdk/constants";
import { accountIndexForPurpose, assertDerivedAccount, robinhoodChain } from "@merrymen/core";
import { userOpGasConfig } from "../../../worker/src/gas";
import { PLAN_TOKEN } from "../../../worker/src/plan/settings";
import { isRevocationFeeShortfall } from "./permission-revocation";
import { getRecoveryTicket, relayUrl, type BrowserWallet } from "./recover-client";
import { walletUrl } from "./wallet-param";

export type Paid =
  /** It went. `tx` null: the chain says that this number is used, and could not say by which transaction. */
  | { kind: "gone"; tx: Hex | null }
  /** Nothing left the account. */
  | { kind: "none"; why: "dollars" | "ether" | "turned" | "unread" | "refused" | "leaving" }
  /** It was handed over, and nobody has said yet what became of it. */
  | { kind: "unsure" };

/** What became of what was sent under this number: nothing was, it was turned back, it was too long ago to see here, nobody can say, or it went. */
export type Past = { kind: "free" | "turned" | "old" | "unknown" } | { kind: "gone"; tx: Hex | null };
export interface Till {
  /** `at`: the place in line this was said of, and the only one that may be signed on the strength of it. */
  past(): Promise<{ past: Past; at: bigint }>;
  dollars(): Promise<bigint>;
  ether(): Promise<bigint>;
  /** Built and signed for that place, and nobody has it yet. */
  sign(at: bigint): Promise<{ hash: Hex; send(): Promise<unknown> }>;
  /** Asked at this very moment: the server has read the payments within the hour, and this number is not among them. */
  unpaid(): Promise<boolean>;
  /** Money is being taken out of the account, from whichever window. */
  held?(): boolean;
  /** Null: nobody could say in time. */
  heard(hash: Hex): Promise<{ success: boolean; tx: Hex } | null>;
}

/** What the chain's record says of a number whose next place in line is `at`. Null: nothing of it stands among these. */
export function became(at: bigint, record: readonly { nonce: bigint; success: boolean; tx: Hex }[]): Past | null {
  const mine = record.filter((r) => r.nonce >> 64n === at >> 64n), went = mine.find((r) => r.success);
  if (went) return { kind: "gone", tx: went.tx };
  if (!mine.length) return null;
  // The record may be behind the count. Then the last one is not in it yet, and nobody knows how that one ended.
  return mine.some((r) => r.nonce === at - 1n) ? { kind: "turned" } : { kind: "unknown" };
}

/** The relay's or the bundler's own words, as against a line that dropped, which says nothing. */
function wordsOf(e: unknown): string | null {
  let at = e as { code?: unknown; name?: unknown; message?: unknown; cause?: unknown } | null | undefined;
  for (let deep = 0; at && deep < 8; deep++, at = at.cause as typeof at) {
    if (at.name === "HttpRequestError" || at.name === "TimeoutError") return null;
    if (typeof at.code === "number") return String(at.message ?? "");
  }
  return null;
}
/** A refusal. One that is waiting already, or whose place in line is taken, is none. */
export const refusedOutright = (e: unknown): boolean => { const words = wordsOf(e); return words !== null && !/already|underpriced|replacement|AA25/i.test(words); };
/** The place in line was used in the meantime: this one can never go through, and the record tells what did. */
const placeTaken = (e: unknown): boolean => /AA25/.test(wordsOf(e) ?? "");

/** `fresh`: the server has read the payments within the hour. */
export async function payOnce(t: Till, price: bigint, fresh = false): Promise<Paid> {
  let seen: { past: Past; at: bigint }, dollars: bigint, ether: bigint;
  try { [seen, dollars, ether] = await Promise.all([t.past(), t.dollars(), t.ether()]); } catch { return { kind: "none", why: "unread" }; }
  const { past, at } = seen;
  if (past.kind === "gone") return past;
  if (past.kind === "unknown") return { kind: "unsure" };
  // `fresh` came with the page, and a page can sleep longer than the record goes back: paid from another device meanwhile,
  // this number would be paid twice. So the server is asked once more, now, and only its no lets this be signed.
  if (past.kind === "old" && !(fresh && (await t.unpaid().catch(() => false)))) return { kind: "gone", tx: null };
  if (dollars < price) return { kind: "none", why: "dollars" };
  if (ether === 0n) return { kind: "none", why: "ether" };
  /** Nobody said what became of ours, or another one took its place: the record is asked once more. */
  const look = async (): Promise<Paid> => {
    const now = (await t.past().catch(() => null))?.past;
    return now?.kind === "gone" ? now : now?.kind === "turned" && past.kind === "free" ? { kind: "none", why: "turned" } : { kind: "unsure" };
  };
  let op: Awaited<ReturnType<Till["sign"]>>;
  try { op = await t.sign(at); } catch (e) { return placeTaken(e) ? look() : { kind: "none", why: isRevocationFeeShortfall(e) ? "ether" : "refused" }; }
  // Somebody may have begun to take money out while this was being signed. Nobody has it yet, so it ends here.
  if (t.held?.()) return { kind: "none", why: "leaving" };
  try { await op.send(); } catch (e) {
    if (placeTaken(e)) return look();
    if (isRevocationFeeShortfall(e)) return { kind: "none", why: "ether" };
    if (refusedOutright(e)) return { kind: "none", why: "refused" };
  }
  const told = await t.heard(op.hash).catch(() => null);
  return told ? (told.success ? { kind: "gone", tx: told.tx } : { kind: "none", why: "turned" }) : look();
}

/** The part of the nonce that carries the number. Taking money out and renewing use nought, so they never stand in line with this. */
export const numberKey = (nth: number): bigint => BigInt(0x5000 + (nth % 0x5000));
/** The one call: this many dollars to that address, and nothing else. */
export const paymentCall = (to: Hex, usd6: bigint) => ({ to: PLAN_TOKEN as Hex, value: 0n, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [to, usd6] }) });

const USED = parseAbiItem("event UserOperationEvent(bytes32 indexed userOpHash, address indexed sender, address indexed paymaster, uint256 nonce, bool success, uint256 actualGasCost, uint256 actualGasUsed)");
/** How far back the record is read, and in what pieces: more than an hour of blocks. */
const BACK = 40_000n, PIECE = 10_000n, WAIT_MS = 90_000;

/** `held`: asked once more when the payment is signed and not yet handed over. */
export async function payFromBrowser(w: BrowserWallet, pay: { to: Hex; usd6: bigint; nth: number; fresh: boolean }, held?: () => boolean): Promise<Paid> {
  const chain = robinhoodChain, signer = w.ownerAccount ?? (w.ownerKey ? privateKeyToAccount(w.ownerKey) : null);
  if (!signer || w.chainId !== chain.id) return { kind: "none", why: "refused" };
  const pub = createPublicClient({ chain, transport: http() }), entryPoint = getEntryPoint("0.7");
  let account: Awaited<ReturnType<typeof createKernelAccount>>;
  try {
    const sudo = await signerToEcdsaValidator(pub, { signer, entryPoint, kernelVersion: KERNEL_V3_3 });
    account = await createKernelAccount(pub, { entryPoint, kernelVersion: KERNEL_V3_3, plugins: { sudo }, index: accountIndexForPurpose("spot") });
    assertDerivedAccount(account.address, "paying for an agent");
  } catch { return { kind: "none", why: "unread" }; }
  if (account.address.toLowerCase() !== w.smartAccount.toLowerCase()) return { kind: "none", why: "refused" };

  const ended = async (at: bigint): Promise<Past> => {
    if ((at & 0xffff_ffff_ffff_ffffn) === 0n) return { kind: "free" };
    try {
      const head = await pub.getBlockNumber({ cacheTime: 0 });
      for (let to = head; to > 0n && head - to < BACK; to -= PIECE) {
        const logs = await pub.getLogs({ address: entryPoint.address, event: USED, args: { sender: account.address }, fromBlock: to > PIECE ? to - PIECE + 1n : 0n, toBlock: to });
        const told = became(at, logs.flatMap((l) => (l.args.nonce === undefined ? [] : [{ nonce: l.args.nonce, success: l.args.success === true, tx: l.transactionHash }])));
        if (told) return told;
      }
      return { kind: "old" };
    } catch { return { kind: "unknown" }; /* the number is used, and that is all we know */ }
  };
  const url = relayUrl(chain.id, "spot"), client = createKernelAccountClient({ account, chain, bundlerTransport: http(url), userOperation: userOpGasConfig(pub, url) });
  return payOnce({
    held,
    past: async () => { const at = await account.getNonce({ key: numberKey(pay.nth) }); return { at, past: await ended(at) }; },
    unpaid: async () => {
      const r = await fetch(walletUrl("/api/grants", "spot"), { cache: "no-store", signal: AbortSignal.timeout(15_000) }); if (!r.ok) return false;
      const now = (await r.json()) as { grant?: { smartAccount?: string }; plan?: { paid?: number; fresh?: boolean } };
      return now.grant?.smartAccount?.toLowerCase() === account.address.toLowerCase() && now.plan?.fresh === true && now.plan.paid === pay.nth - 1;
    },
    dollars: () => pub.readContract({ address: PLAN_TOKEN as Hex, abi: erc20Abi, functionName: "balanceOf", args: [account.address] }),
    ether: async () => (await pub.getBalance({ address: account.address })) + (await pub.readContract({ address: entryPoint.address, abi: [parseAbiItem("function balanceOf(address) view returns (uint256)")], functionName: "balanceOf", args: [account.address] })),
    sign: async (at) => {
      await getRecoveryTicket(w);
      const operation = await client.prepareUserOperation({ callData: await account.encodeCalls([paymentCall(pay.to, pay.usd6)]), nonce: at });
      const signed = { ...operation, signature: await account.signUserOperation(operation as never) };
      const hash = getUserOperationHash({ userOperation: signed as never, chainId: chain.id, entryPointAddress: entryPoint.address, entryPointVersion: "0.7" });
      return { hash, send: () => client.request({ method: "eth_sendUserOperation", params: [formatUserOperationRequest(signed as never) as RpcUserOperation<"0.7"> as never, entryPoint.address] }) };
    },
    heard: async (hash) => { const r = await client.waitForUserOperationReceipt({ hash, timeout: WAIT_MS }); return { success: r.success, tx: r.receipt.transactionHash }; },
  }, pay.usd6, pay.fresh);
}
