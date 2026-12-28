/**
 * A TRADE WHOSE OUTCOME WAS LEARNED LATE ENDS IN THE ROW AN ORDINARY ONE ENDS IN.
 *
 * The worker was killed between a broadcast and its ledger write, or could not
 * read the receipt: the operation is then settled from the chain (index.ts
 * resolveStrandedOps, reconcileInFlightAtArm). The receipt that settles it says
 * all the ordinary way reads off it, so the fill, the cost and the clock of the
 * position come from there, and the rest from the row written before the send.
 *
 * THE COST IS BOOKED ONCE, AND BEFORE THE ROW IS SETTLED. A worker killed
 * between the two asks again, and what the wallet holds says whether the cost
 * is already in: a buy whose units would come to more than is held is in, a
 * sale after which the book already holds no more than the wallet is in. A
 * holding that cannot be read settles nothing; the next pass asks again.
 */
import type { TradeRow } from "./store";
import { fillFromDeltas, netTokenDeltas, slippageBpsAgainst, type ReceiptFill, type ReceiptLog } from "./fills";
import { pickAcquiredLeg } from "./inflight-reconcile";

export interface LateTrade {
  kind: string;
  sellToken?: string;
  buyToken?: string;
  /** What the quote promised, in the units of the leg that is received. */
  simQuoteOut?: string;
}

export interface LateFillDeps {
  usdg: string;
  /** Every address that is this account's money (custody.ts bookAddresses). */
  book: readonly string[];
  /** The name the coin is booked under, given the address of ours it moved at. */
  symbolOf(token: string, holder: string): string | undefined;
  decimalsOf(token: string): Promise<number | null>;
  /** Held over the whole book, or null when a read failed. */
  heldOf(token: string): Promise<bigint | null>;
  /** The quantity the cost basis stands for now. */
  bookedQtyOf(symbol: string): Promise<bigint>;
  /** Books the cost and says the columns that describe it (index.ts bookFill). */
  bookFill(fill: ReceiptFill, token: string): Promise<LateColumns>;
  /** A buy whose cost is in already: the clock it is sold by, if that write was lost. */
  stampEntry(symbol: string, token: string): Promise<void>;
}

type LateColumns = Partial<Pick<TradeRow,
  | "sell_token" | "buy_token" | "fill_side" | "fill_qty_raw" | "fill_cash_usdg" | "fill_price_usd"
  | "realized_pnl_usdg" | "basis_source" | "fill_slippage_bps">>;

export interface LateFill {
  /** For the settled row. */
  columns: LateColumns;
  /** The name its cost is booked under, when it has one. */
  symbol: string | null;
  /** It opened or grew a position that is still held. */
  bought: boolean;
}

/** What the receipt says this trade was; "ask-again" when the wallet could not be read. */
export async function settleLateFill(
  trade: LateTrade,
  logs: readonly ReceiptLog[],
  deps: LateFillDeps,
): Promise<LateFill | "ask-again"> {
  const none: LateFill = { columns: {}, symbol: null, bought: false };
  // A vault move, a transfer home and an energy purchase are no fill.
  if (trade.kind !== "swap" && trade.kind !== "curve-trade") return none;
  const usdg = deps.usdg.toLowerCase();
  const deltas = netTokenDeltas(logs, deps.book);
  const legs = [trade.sellToken, trade.buyToken].filter((t): t is string => !!t).map((t) => t.toLowerCase());
  const named = legs.length === 2 && legs.includes(usdg) ? legs.find((t) => t !== usdg) : undefined;
  const token = named ?? (legs.length === 0 ? pickAcquiredLeg(deltas, usdg)?.token : undefined);
  if (!token) return none;

  const decimals = await deps.decimalsOf(token);
  const holder = deps.book.find((a) => (netTokenDeltas(logs, a).get(token) ?? 0n) !== 0n) ?? deps.book[0]!;
  const symbol = deps.symbolOf(token, holder);
  const fill = fillFromDeltas({ deltas, usdgToken: usdg, stockToken: token, symbol: symbol ?? "", ...(decimals === null ? {} : { decimals }) });
  if (!fill) return none;

  const received = fill.side === "buy" ? fill.qtyRaw : fill.cashUsdg;
  const slippage = trade.simQuoteOut === undefined ? null : slippageBpsAgainst(BigInt(trade.simQuoteOut), received);
  const columns: LateColumns = {
    ...(fill.side === "buy" ? { sell_token: deps.usdg, buy_token: token } : { sell_token: token, buy_token: deps.usdg }),
    fill_side: fill.side,
    fill_qty_raw: fill.qtyRaw.toString(),
    fill_cash_usdg: Number(fill.cashUsdg) / 1e6,
    ...(decimals === null ? {} : { fill_price_usd: fill.priceUsd }),
    ...(slippage === null ? {} : { fill_slippage_bps: slippage }),
    basis_source: "receipt",
  };
  // A coin with no name in this book has no cost basis to book it under.
  if (symbol === undefined) return { columns, symbol: null, bought: false };

  const held = await deps.heldOf(token);
  if (held === null) return "ask-again";
  const booked = await deps.bookedQtyOf(symbol);
  const owed = fill.side === "buy"
    ? booked === 0n ? held > 0n : booked + fill.qtyRaw <= held
    : booked > held;
  if (owed) {
    const { fill_price_usd: _price, ...cost } = await deps.bookFill(fill, token);
    return { columns: { ...columns, ...cost }, symbol, bought: fill.side === "buy" };
  }
  const bought = fill.side === "buy" && held > 0n;
  if (bought) await deps.stampEntry(symbol, token);
  return { columns, symbol, bought };
}
