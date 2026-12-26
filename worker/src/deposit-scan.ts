/** Receipt-backed capital booking for one completely read scan window. */
import { findTransferFlows, type TransferFlow } from "./deposit-log";
import { matchInferredDelta } from "./flow-inference";
import type { ReconcileChain } from "./inflight-reconcile";
import { errorText } from "./redact-urls";
import { bookCapitalFlow, type CashLook } from "./store";

/**
 * Reads before writing, then books each receipt and both peaks in one transaction.
 *
 * A failed read or write throws: the caller must keep the scan cursor and cash
 * baseline and hold the accounting look. Falling back to balance inference here
 * would book a deposit once as a guess and again when its receipt becomes readable.
 * A crash between receipts is safe to retry, including another log in the same
 * block: the store, rather than the reader's cached keys, gates each peak move.
 */
export async function scanAndBookDepositWindow(
  scan: Parameters<typeof findTransferFlows>[0],
  accounting: {
    agentId: string;
    mode: "live" | "paper";
    /** Notifications and the in-memory peak refresh happen only after commit. */
    afterBooked?: (flow: TransferFlow) => Promise<void>;
  },
): Promise<void> {
  if (accounting.agentId.toLowerCase() !== scan.smartAccount.toLowerCase()) {
    throw new Error("deposit scan account does not match the capital ledger account");
  }
  const flows = await findTransferFlows(scan);
  for (const flow of flows) {
    const booked = await bookCapitalFlow({
      agentId: accounting.agentId,
      direction: flow.direction,
      amountUsdg: Number(flow.amountUsdg6) / 1e6,
      source: "chain-log",
      txHash: flow.txHash,
      blockNumber: flow.blockNumber,
      logIndex: flow.logIndex,
      mode: accounting.mode,
      chainId: scan.chainId,
    });
    if (booked.kind === "refused") {
      throw new Error(`deposit scan could not book ${flow.txHash}#${flow.logIndex}: ${booked.why}`);
    }
    if (booked.kind === "booked") await accounting.afterBooked?.(flow);
  }
}

/**
 * THE SAME CHAIN FOR ONE SEARCH: so many questions, and so long in all. Past
 * either every question fails at once, in words that are not asked again
 * (rpc-error.ts), so a node that takes a few blocks at a time, or answers
 * nothing, ends the search and not the check it is made in. A window that was
 * not read whole books nothing (findTransferFlows refuses it).
 */
export function askingAtMost(chain: ReconcileChain, most: { calls: number; ms: number }): ReconcileChain {
  let left = most.calls;
  const until = Date.now() + most.ms;
  const ask = async <T>(question: () => Promise<T>): Promise<T> => {
    const wait = until - Date.now();
    if (left <= 0 || wait <= 0) throw new Error("this search has asked the chain all it may");
    left -= 1;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        question(),
        new Promise<never>((_, no) => {
          timer = setTimeout(() => {
            left = 0;
            no(new Error("this search has waited for the chain as long as it may"));
          }, wait);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  };
  return {
    getBlockNumber: () => ask(() => chain.getBlockNumber()),
    getLogs: (a) => ask(() => chain.getLogs(a)),
    getReceiptLogs: (hash) => ask(() => chain.getReceiptLogs(hash)),
  };
}

/** What the chain said about one change a look would otherwise book by inference. */
export type InferredReceipt =
  /** The one receipt that is the change, booked as chain-log with both peaks. */
  | { kind: "booked"; flow: TransferFlow }
  /** That receipt was already on the books; its peaks moved when it was booked, and nothing moved now. */
  | { kind: "already"; flow: TransferFlow }
  /** No receipt stands for the change. The caller books it by inference, as before. `unread`: the chain did not say, so it may another time. */
  | { kind: "unmatched"; why: string; unread?: true };

const blocksOf = (scan: { fromBlock: bigint; toBlock: bigint }) => `blocks ${scan.fromBlock}..${scan.toBlock}`;

/** The window's capital transfers that no flow row names, oldest first, or why nobody can say. */
async function unbookedTransfers(
  scan: Parameters<typeof findTransferFlows>[0],
  flowBookedForTx: (txHash: string) => Promise<boolean | null>,
): Promise<{ flows: TransferFlow[] } | Extract<InferredReceipt, { kind: "unmatched" }>> {
  let flows: TransferFlow[];
  try {
    flows = await findTransferFlows(scan);
  } catch (e) {
    return { kind: "unmatched", why: `the transfers in ${blocksOf(scan)} could not be read (${errorText(e)})`, unread: true };
  }
  const unbooked: TransferFlow[] = [];
  for (const flow of flows) {
    const booked = await flowBookedForTx(flow.txHash);
    if (booked === null) return { kind: "unmatched", why: `the ledger could not say whether ${flow.txHash} is booked` };
    if (!booked) unbooked.push(flow);
  }
  return { flows: unbooked };
}

/**
 * THE RECEIPT FOR A CHANGE INFERENCE WOULD BOOK, booked in its place
 * (flow-inference.ts RULE 4).
 *
 * The window is read with the scanner's own reader, so a transfer counts as
 * capital by exactly the rule the scan books by. A transfer whose transaction
 * already has a flow row of any source is then left out: the executor books a
 * transfer home with its tx and no log index, which `knownKeys` cannot see.
 * What remains must be exactly one transfer equal to the change
 * (matchInferredDelta), and only then is anything booked.
 *
 * A READ THAT FAILS IS NOT AN ABSENCE, but here it is not a hold either: the
 * window could not be read, an amount, a receipt or a classification was
 * unreadable, and the caller books by inference as it always has. A booking
 * the store refuses comes back the same way. A database error from the
 * booking itself THROWS, rolled back, and the caller's look is retried whole.
 */
export async function bookInferredReceipt(
  scan: Parameters<typeof findTransferFlows>[0],
  accounting: {
    agentId: string;
    mode: "live" | "paper";
    /** The change to explain, signed raw 6dp USDG: in is positive. */
    deltaUsdg6: bigint;
    /** Does any flow row name this transaction? Null when the ledger did not answer. */
    flowBookedForTx: (txHash: string) => Promise<boolean | null>;
    /** The cash reading the change was found in, kept in the same write (store.ts CashLook). */
    look?: CashLook;
  },
): Promise<InferredReceipt> {
  if (accounting.agentId.toLowerCase() !== scan.smartAccount.toLowerCase()) {
    return { kind: "unmatched", why: "the transfers read are not this ledger's account" };
  }
  // The store admits a real receipt whatever the mode (paper-boundary.ts), but
  // a paper book's change is simulated: no transfer on chain can BE it.
  if (accounting.mode === "paper") return { kind: "unmatched", why: "a paper book's change is simulated" };
  const unbooked = await unbookedTransfers(scan, accounting.flowBookedForTx);
  if ("why" in unbooked) return unbooked;
  const found = matchInferredDelta(unbooked.flows, accounting.deltaUsdg6);
  if ("none" in found) return { kind: "unmatched", why: `${found.none} (${blocksOf(scan)})` };
  const flow = found.match;
  const booked = await bookCapitalFlow({
    agentId: accounting.agentId,
    direction: flow.direction,
    amountUsdg: Number(flow.amountUsdg6) / 1e6,
    source: "chain-log",
    txHash: flow.txHash,
    blockNumber: flow.blockNumber,
    logIndex: flow.logIndex,
    mode: accounting.mode,
    chainId: scan.chainId,
  }, accounting.look);
  if (booked.kind === "refused") return { kind: "unmatched", why: `its receipt ${flow.txHash} could not be booked: ${booked.why}` };
  return { kind: booked.kind, flow };
}

/**
 * WHAT MOVED WHILE NO WORKER RAN, booked by its receipts (flow-inference.ts
 * RULE 4, ACROSS A STOP): every capital transfer of the window that no flow row
 * names, when together they are the change to the micro-USDG, and else none.
 *
 * In the order they happened, each with both peaks in a transaction of its own.
 * `afterEach` hears of one as soon as it stands, with what it moved, so a look
 * that is asked again asks for the rest only. Each leaves a cash reading with
 * it, the money less what is still to be booked: a worker that ends between two
 * of them starts from there, and finds the rest by the receipts that are left.
 */
export async function bookReceiptsTogether(
  scan: Parameters<typeof findTransferFlows>[0],
  accounting: {
    agentId: string;
    /** The change to explain, signed raw 6dp USDG: in is positive. */
    deltaUsdg6: bigint;
    flowBookedForTx: (txHash: string) => Promise<boolean | null>;
    look?: CashLook;
    afterEach: (stood: Exclude<InferredReceipt, { kind: "unmatched" }>, movedUsdg6: bigint) => Promise<void>;
  },
): Promise<{ kind: "booked" } | Extract<InferredReceipt, { kind: "unmatched" }>> {
  if (accounting.agentId.toLowerCase() !== scan.smartAccount.toLowerCase()) {
    return { kind: "unmatched", why: "the transfers read are not this ledger's account" };
  }
  const unbooked = await unbookedTransfers(scan, accounting.flowBookedForTx);
  if ("why" in unbooked) return unbooked;
  const { flows } = unbooked;
  const moved = (f: TransferFlow) => (f.direction === "in" ? f.amountUsdg6 : -f.amountUsdg6);
  const sum = flows.reduce((n, f) => n + moved(f), 0n);
  if (flows.length === 0 || sum !== accounting.deltaUsdg6) {
    return {
      kind: "unmatched",
      why: `${flows.length} capital transfer(s) in ${blocksOf(scan)} moved ${sum} micro-USDG, and the change is ${accounting.deltaUsdg6}`,
    };
  }
  let left = sum;
  for (const flow of flows) {
    left -= moved(flow);
    // EACH LEAVES THE CASH WITHOUT WHAT IS STILL TO BE BOOKED, and where to look
    // for it: a worker that ends between two of them finds the rest on its next
    // start, and not the whole change with a part of it already on the books.
    const look = accounting.look && (flow === flows.at(-1)
      ? accounting.look
      : { ...accounting.look, cashUsdg6: accounting.look.cashUsdg6 - left, receiptsFrom: scan.fromBlock });
    const booked = await bookCapitalFlow({
      agentId: accounting.agentId,
      direction: flow.direction,
      amountUsdg: Number(flow.amountUsdg6) / 1e6,
      source: "chain-log",
      txHash: flow.txHash,
      blockNumber: flow.blockNumber,
      logIndex: flow.logIndex,
      mode: "live",
      chainId: scan.chainId,
    }, look);
    if (booked.kind === "refused") return { kind: "unmatched", why: `the receipt ${flow.txHash} could not be booked: ${booked.why}` };
    await accounting.afterEach({ kind: booked.kind, flow }, moved(flow));
  }
  return { kind: "booked" };
}
