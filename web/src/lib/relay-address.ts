/**
 * AN ADDRESS OF RELAY'S THAT TURNS WHAT ARRIVES INTO DOLLARS IN ONE ACCOUNT, and how to read what Relay says about it
 * (docs.relay.link, "Deposit Addresses" and "Get Requests", read on 2026-12-28).
 *
 * The address is Relay's and not ours: it is not on our chain, no key of ours opens it, and whatever Relay cannot turn
 * goes back to `refundTo`, a wallet of the owner's own. It is an "open" one: it takes any number of deposits and any coin
 * Relay takes there, always for the same account and the same coin.
 *
 * AN ANSWER IS BELIEVED ONLY WHERE IT SAYS WHAT WAS ASKED FOR. Another receiver, network or coin in it: no address.
 */
import { CASH, USDG_DECIMALS } from "@merrymen/core";
import { type DepositNetwork, type DepositState, isAddressOf } from "./deposit-networks";
import { isRefusal, RELAY_API, ROBINHOOD_CHAIN_ID } from "./relay-deposit";

const PATIENCE_MS = 8_000;
/** Relay's answer, or null for anything short of one. Of what it says when it refuses only the code is kept, and only for a price: the rest may quote the request. */
export async function askRelay(key: string, path: string, body?: object, codeToo = false): Promise<unknown> {
  try {
    const res = await fetch(`${RELAY_API}${path}`, { method: body ? "POST" : "GET", headers: { "x-api-key": key, ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(PATIENCE_MS), cache: "no-store" });
    if (res.ok) return await res.json();
    const code = codeToo ? bag(await res.json().catch(() => null)).errorCode : null; if (isRefusal(code)) return { errorCode: code };
    console.warn(`[deposits] Relay answered ${path.split("?")[0]} with ${res.status}`);
  } catch { console.warn(`[deposits] Relay did not answer ${path.split("?")[0]}`); }
  return null;
}

type Bag = Record<string, unknown>;
const bag = (v: unknown): Bag => (typeof v === "object" && v !== null ? (v as Bag) : {});
const list = (v: unknown): Bag[] => (Array.isArray(v) ? v.map(bag) : []);
const text = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
/** EVM addresses have two spellings, Solana's one. */
export const same = (a: unknown, b: string): boolean => typeof a === "string" && (a === b || (/^0x/i.test(a) && a.toLowerCase() === b.toLowerCase()));
const units = (v: unknown): bigint | null => (typeof v === "string" && /^\d{1,40}$/.test(v) ? BigInt(v) : null);

export interface Wanted { network: DepositNetwork; account: string; refundTo: string }
/** So many dollars of the network's usual coin. */
const amountOf = (n: DepositNetwork, dollars: number) => (BigInt(dollars) * 10n ** BigInt(n.like.decimals)).toString();
export function quoteFor({ network, account, refundTo }: Wanted, dollars: number, onlyAsking = false): object {
  return {
    user: refundTo, recipient: account, refundTo, useDepositAddress: true, tradeType: "EXACT_INPUT", amount: amountOf(network, dollars), topupGas: false,
    originChainId: network.chainId, originCurrency: network.like.address, destinationChainId: ROBINHOOD_CHAIN_ID, destinationCurrency: CASH.USDG,
    ...(onlyAsking ? { indicativeQuote: true } : {}),
  };
}
/** Is this the answer to that question: this account, our chain, USDG, from that network? */
function answers(json: unknown, { network, account }: Pick<Wanted, "network" | "account">): boolean {
  const d = bag(bag(json).details), out = bag(bag(d.currencyOut).currency), from = bag(bag(d.currencyIn).currency);
  return same(d.recipient, account) && out.chainId === ROBINHOOD_CHAIN_ID && same(out.address, CASH.USDG) && out.decimals === USDG_DECIMALS && from.chainId === network.chainId && same(from.address, network.like.address);
}
/** The address, or null where one thing in the answer is not as it was asked for. */
export function readAddress(json: unknown, want: Wanted): string | null {
  if (!answers(json, want)) return null;
  // The order that Relay's own contracts settle by, where the answer carries it: who is paid, and who gets it back.
  const order = bag(bag(bag(bag(json).protocol).v2).orderData);
  if (list(bag(order.output).payments).some((p) => !same(p.recipient, want.account) || !same(p.currency, CASH.USDG))) return null;
  // Back to the owner's own wallet, or on another chain to their account. To nobody else.
  for (const i of list(order.inputs)) if (list(i.refunds).some((r) => !same(r.recipient, want.refundTo) && (r.chainId === bag(i.payment).chainId || !same(r.recipient, want.account)))) return null;
  const given = list(bag(json).steps).filter((s) => s.depositAddress).map((s) => bag(s.depositAddress)), one = given[0], address = text(one?.address);
  if (!one || !address || given.some((g) => g.address !== address || g.type !== "open") || !isAddressOf(want.network.kind, address)) return null;
  return same(address, want.account) || same(address, want.refundTo) || same(address, CASH.USDG) || same(address, want.network.like.address) ? null : address;
}
/** What would arrive of it, in dollars, and how many seconds Relay needs. */
export function readPrice(json: unknown, want: Pick<Wanted, "network" | "account">): { comesUsd: number; seconds: number | null } | null {
  const d = bag(bag(json).details), out = units(bag(d.currencyOut).amount), t = d.timeEstimate;
  return answers(json, want) && out !== null ? { comesUsd: Number(out) / 1e6, seconds: typeof t === "number" && t >= 0 ? t : null } : null;
}
/** Which of the coins people know Relay takes at such an address. */
export function readCoins(json: unknown, network: DepositNetwork): string[] | null {
  const taken = new Set(list(json).filter((c) => c.chainId === network.chainId && bag(c.metadata).verified === true).map((c) => c.symbol)), coins = network.coins.filter((c) => taken.has(c));
  return coins.length ? coins : null;
}

/** One deposit as Relay tells it. `out`: Relay says that this transaction paid it, which nobody here has looked at yet. */
export interface Told { id: string; state: Exclude<DepositState, "here">; done: boolean; chainId: number | null; coin: string | null; sum: string | null; usd: number | null; txIn: string | null; txOut: string | null; out: bigint | null; /** When it was sent, where Relay says so. */ sentMs: number | null }
const STATES: Record<string, Told["state"]> = { waiting: "seen", depositing: "seen", pending: "way", submitted: "way", success: "way", failure: "held", refund: "back" };
const number = (v: unknown): number | null => { const n = typeof v === "string" || typeof v === "number" ? Number(v) : NaN; return Number.isFinite(n) && n >= 0 ? n : null; };
const hash = (v: unknown): string | null => (typeof v === "string" && /^(0x[0-9a-fA-F]{64}|[1-9A-HJ-NP-Za-km-z]{64,90})$/.test(v) ? v : null);

/** The deposits that came to `address` for `account`. What is about another address or another receiver is left out. */
export function readDeposits(json: unknown, { address, account }: { address: string; account: string }): Told[] | null {
  if (!Array.isArray(bag(json).requests)) return null;
  return list(bag(json).requests).flatMap((r): Told[] => {
    const at = bag(r.depositAddress), d = bag(r.data), route = bag(d.route), path = route.actual ? bag(route.actual) : bag(route.quoted), given = bag(bag(path.origin).inputCurrency), coin = bag(given.currency);
    const state = STATES[String(r.status)], id = text(r.id), ins = list(d.inTxs), outs = list(d.outTxs).filter((t) => t.status === "success"), txIn = hash(at.depositTxHash) ?? hash(ins[0]?.txHash);
    // The request an address was made with goes on waiting for ever, and one that another took over is told by that other.
    if (!state || !id || !txIn || r.supersededByRequestId || !same(at.address, address) || !same(r.recipient, account)) return [];
    const usd = number(given.amountUsd); if (usd !== null && usd < 0.01) return [];
    const why = text(d.refundFailReason), failed = r.status === "failure", little = failed && (d.failReason === "AMOUNT_TOO_LOW_TO_REFUND" || why === "AMOUNT_TOO_LOW_TO_REFUND" || why === "NEGATIVE_NEW_AMOUNT_AFTER_FEES"), stuck = failed && why !== null && why !== "N/A", sent = number(ins[0]?.timestamp), chainId = typeof coin.chainId === "number" ? coin.chainId : null, done = r.status === "success";
    const symbol = text(coin.symbol), sum = text(given.amountFormatted), out = bag(bag(path.destination).outputCurrency);
    return [{ id, state: little ? "little" : stuck ? "stuck" : state, done, chainId, coin: symbol && /^[\w.$]{1,12}$/.test(symbol) ? symbol : null, sum: sum && /^\d+(\.\d+)?$/.test(sum) ? sum : null, usd, txIn, txOut: hash(outs.find((t) => t.chainId === (done ? ROBINHOOD_CHAIN_ID : state === "back" ? chainId : null))?.txHash), out: done ? units(out.amount) : null, sentMs: sent ? sent * 1000 : null }];
  });
}
export const requestsOf = (address: string): string => `/requests/v3?${new URLSearchParams({ depositAddress: address, sortBy: "updatedAt", sortDirection: "desc", limit: "20", includePendingRequests: "true" })}`;
