/**
 * WHAT WAS PAID, READ OFF THE CHAIN. Two ways in, one rule for both:
 *
 *   THE SCAN looks for transfers to a plan address, from the last block it read on. It finds a payment whose page
 *   was closed, and one that was sent by hand.
 *   A TRANSACTION THE PAGE HANDS IN is looked up at once, so that an owner need not wait for the next scan.
 *
 * Either way a payment is a Transfer event of the dollar token, to a plan address, in a transaction that went through
 * and lies PLAN_CONFIRMATIONS blocks deep. Who paid is the event's own sender: whoever hands in somebody else's
 * transaction has paid nothing. A read that fails throws, and nothing is booked and no mark moves.
 */
import { classifyRpcError, TRANSFER_TOPIC, type RawChainLog, type RpcCall } from "../chain-capital";
import { DAY, PLAN_TOKEN } from "./settings";
import type { ChainPayment } from "./store";

/** As the partner API counts its payments (gateway/lib/billing.mjs). */
export const PLAN_CONFIRMATIONS = 64;
/** Read again behind the mark each time: a node that was a little behind left something out. One read twice is one row. */
const READ_AGAIN = 5_000;
/** Where the first scan of an address begins: this long before it. */
const FIRST_LOOK_BACK_SEC = 2 * DAY;

const topicOf = (a: string): string => "0x" + a.toLowerCase().replace(/^0x/, "").padStart(64, "0");
const hex = (n: number): string => "0x" + n.toString(16);

/** One event as a payment, or null for anything else. The block's time is not in it. */
export function paymentOf(log: RawChainLog & { removed?: boolean }, addresses: readonly string[]): Omit<ChainPayment, "at"> | null {
  if (log.removed || log.address.toLowerCase() !== PLAN_TOKEN || log.topics.length !== 3 || log.topics[0]!.toLowerCase() !== TRANSFER_TOPIC) return null;
  const paidTo = addresses.find((a) => topicOf(a) === log.topics[2]!.toLowerCase());
  const account = "0x" + log.topics[1]!.slice(-40).toLowerCase();
  if (!paidTo || account === paidTo.toLowerCase() || !/^0x[0-9a-fA-F]{64}$/.test(log.data)) return null;
  const amountRaw = BigInt(log.data);
  if (amountRaw <= 0n) return null;
  return { txHash: log.transactionHash.toLowerCase(), logIndex: Number(log.logIndex), account, paidTo: paidTo.toLowerCase(), amountRaw, block: Number(log.blockNumber) };
}

export async function blockTime(rpc: RpcCall, block: number): Promise<number> {
  const b = await rpc("eth_getBlockByNumber", [hex(block), false]) as { timestamp?: string } | null;
  const t = Number(b?.timestamp ?? NaN);
  if (!Number.isFinite(t) || t <= 0) throw new Error(`block ${block} has no time to read`);
  return t;
}
const headOf = async (rpc: RpcCall): Promise<number> => {
  const n = Number(await rpc("eth_blockNumber", []));
  if (!Number.isFinite(n) || n <= 0) throw new Error("the chain's height could not be read");
  return n;
};

async function timed(rpc: RpcCall, found: Omit<ChainPayment, "at">[]): Promise<ChainPayment[]> {
  const times = new Map<number, number>();
  for (const p of found) if (!times.has(p.block)) times.set(p.block, await blockTime(rpc, p.block));
  return found.map((p) => ({ ...p, at: times.get(p.block)! }));
}

/** Every transfer to `to` in these blocks. A range the node calls too large is asked for in halves. */
async function transfersTo(rpc: RpcCall, to: string, from: number, until: number): Promise<RawChainLog[]> {
  try {
    return await rpc("eth_getLogs", [{ address: PLAN_TOKEN, fromBlock: hex(from), toBlock: hex(until), topics: [TRANSFER_TOPIC, null, topicOf(to)] }]) as RawChainLog[];
  } catch (e) {
    if (classifyRpcError(e) !== "too-many-results" || from >= until) throw e;
    const mid = from + Math.floor((until - from) / 2);
    return [...await transfersTo(rpc, to, from, mid), ...await transfersTo(rpc, to, mid + 1, until)];
  }
}

/** The block about this long ago, by the pace the chain has kept lately. */
async function blockAgo(rpc: RpcCall, head: number, sec: number): Promise<number> {
  const span = Math.min(head - 1, 200_000);
  if (span <= 0) return 0;
  const [then, now] = [await blockTime(rpc, head - span), await blockTime(rpc, head)];
  const each = Math.max(0.02, (now - then) / span);
  return Math.max(0, head - Math.ceil(sec / each));
}

/** What was paid to one address since the block this mark names, and the mark for the next time. */
export async function scanPayments(rpc: RpcCall, address: string, mark: number | null): Promise<{ payments: ChainPayment[]; upTo: number }> {
  const deep = await headOf(rpc) - PLAN_CONFIRMATIONS;
  const from = Math.max(0, mark === null ? await blockAgo(rpc, deep, FIRST_LOOK_BACK_SEC) : mark + 1 - READ_AGAIN);
  // A node that is behind the last one asked: nothing to read, and the mark stays where it is.
  if (deep < from) return { payments: [], upTo: mark ?? Math.max(0, deep) };
  const found = (await transfersTo(rpc, address, from, deep)).map((l) => paymentOf(l, [address])).filter((p) => p !== null);
  return { payments: await timed(rpc, found), upTo: Math.max(mark ?? 0, deep) };
}

export type HandedIn =
  /** The chain does not know this transaction yet. */
  | { kind: "unseen" }
  /** It is there, and not deep enough to count. */
  | { kind: "young"; deep: number }
  /** It went through without a payment to us, or did not go through. */
  | { kind: "none" }
  | { kind: "paid"; payments: ChainPayment[] };

/** Look at one transaction. Only the chain's answer is used: nothing about it is taken from whoever names it. */
export async function readHandedIn(rpc: RpcCall, txHash: string, addresses: readonly string[]): Promise<HandedIn> {
  const receipt = await rpc("eth_getTransactionReceipt", [txHash]) as { status?: string; blockNumber?: string; transactionHash?: string; logs?: RawChainLog[] } | null;
  if (!receipt?.blockNumber) return { kind: "unseen" };
  if (Number(receipt.status) !== 1 || receipt.transactionHash?.toLowerCase() !== txHash.toLowerCase()) return { kind: "none" };
  const found = (receipt.logs ?? []).map((l) => paymentOf(l, addresses)).filter((p) => p !== null);
  if (found.length === 0) return { kind: "none" };
  const deep = await headOf(rpc) - Number(receipt.blockNumber);
  if (deep < PLAN_CONFIRMATIONS) return { kind: "young", deep: Math.max(0, deep) };
  return { kind: "paid", payments: await timed(rpc, found) };
}
