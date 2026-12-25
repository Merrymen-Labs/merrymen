/**
 * EVERYTHING AN AGENT TRADED, the newest first, back to its first day, for its
 * owner only.
 *
 * REAL AND PRACTICE ARE TWO LISTS. One answer is never about both, so nobody
 * adds a pretend trade to a real one.
 *
 * WHAT MOVED IS READ, NEVER GUESSED. When the receipt could not be read, the
 * ledger holds what was expected before the trade. That is no amount received
 * and no price paid, so here it is left out, and `figures` is null.
 *
 * Server only: it opens the ledger. A screen may import the types.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { MERRYMEN_TOKEN, robinhoodChain, STOCK_TOKENS } from "@merrymen/core";
import { purposeHome } from "@merrymen/home";
import { formatUnits } from "viem";
import type { Db } from "../../../worker/src/db";
import { fmtEpoch, withReadDb } from "./ledger";
import { accountsIn, LOCAL, type OwnAgent } from "./own-agent";
import { positionFillSymbol } from "./position-labels";
import { readTradePage, txUrl, type TradeCursor, type TradeView } from "./services/portfolio";
import { csvCell } from "./services/reports";

export interface PastTrade {
  /** The same id as in the feed. */
  id: string;
  at: number;
  /** True only when we know that it was about real money: not practice, and not on the test network. */
  real: boolean;
  /**
   * landed: the chain took it. sent: its end is not known. failed: it reached
   * the chain and came back, so nothing was bought or sold. practice: nothing
   * was sent. turned-back: a practice order that was refused.
   */
  state: "landed" | "sent" | "failed" | "practice" | "turned-back";
  /** other: the records do not say what it was. */
  kind: "trade" | "savings-in" | "savings-out" | "energy" | "sent-away" | "other";
  side: "buy" | "sell" | null;
  /** The coin's address, which is what it is. `symbol` and `name` are what it calls itself. */
  coin: string | null;
  symbol: string | null;
  name: string | null;
  askedUsdg: number | null;
  /** Where the next three were read. Null: nobody could read them, and they are null too. */
  figures: "receipt" | "practice" | null;
  /** Paid for a buy, received for a sale. */
  cashUsdg: number | null;
  /** Whole coins received or sold, exact, as text. Null as well when the coin's decimals are not known. */
  amount: string | null;
  /** Dollars for one coin: cash divided by amount. */
  priceUsd: number | null;
  /** Who paid the network fee. unpriced: this agent did, and its worth in dollars was not known then. */
  fee: "mine" | "unpriced" | "paid-for-me" | "not-read" | "none";
  feeUsdg: number | null;
  /** A sale only: more (or less) than it cost, before the fee. Null when it can not be proven. */
  madeUsdg: number | null;
  /** The agent's own reason. Not in the file. */
  why: string | null;
  /** Why it came back, in plain words. */
  refusal: string | null;
  hash: string | null;
  link: string | null;
}

export interface PastTradesAsk {
  practice: boolean;
  /** Only what is older than this one. */
  older: TradeCursor | null;
  limit: number;
  /** With the agent's reasons, which cost one more read. */
  reasons: boolean;
}

/** Throws when the records cannot be read: "no trades" is an answer, "we could not look" is not. */
export async function readPastTrades(agent: OwnAgent, ask: PastTradesAsk): Promise<{ trades: PastTrade[]; older: TradeCursor | null }> {
  return withReadDb(async (db) => {
    if (!db) {
      // On an own machine the first worker makes the ledger. Before that there is nothing to have traded.
      if (agent.asker === LOCAL && !existsSync(path.join(purposeHome("spot"), "merrymen.db"))) return { trades: [], older: null };
      throw new Error("the ledger could not be opened");
    }
    const accounts = (await accountsIn(db, agent)).map((a) => a.toLowerCase());
    const chains = await chainsOf(db, accounts);
    const { trades, next } = await readTradePage(
      db,
      { accounts, current: accounts[0] ?? null, chainId: robinhoodChain.id },
      { book: ask.practice ? "paper" : "live", status: "all", token: null, since: null },
      ask.older,
      ask.limit,
    );
    const reasons = ask.reasons ? await reasonsOf(db, accounts, trades) : new Map<string, string>();
    return { trades: trades.map((t) => pastTrade(t, chains.get(t.account) ?? null, reasons.get(t.decision_id ?? "") ?? null)), older: next };
  }, "spot");
}

const marks = (n: number) => Array.from({ length: n }, () => "?").join(", ");

async function chainsOf(db: Db, accounts: readonly string[]): Promise<Map<string, number>> {
  if (!accounts.length) return new Map();
  const rows = (await db
    .prepare(`SELECT LOWER(smart_account) AS account, chain_id FROM agents WHERE LOWER(smart_account) IN (${marks(accounts.length)})`)
    .all(...accounts)) as Array<{ account: string; chain_id: number }>;
  return new Map(rows.map((r) => [r.account, Number(r.chain_id)]));
}

async function reasonsOf(db: Db, accounts: readonly string[], trades: readonly TradeView[]): Promise<Map<string, string>> {
  const ids = [...new Set(trades.map((t) => t.decision_id).filter((id): id is string => id !== null))];
  if (!ids.length) return new Map();
  const rows = (await db
    .prepare(`SELECT id, reason FROM decisions WHERE id IN (${marks(ids.length)}) AND LOWER(agent_id) IN (${marks(accounts.length)})`)
    .all(...ids, ...accounts)) as Array<{ id: string; reason: string | null }>;
  return new Map(rows.flatMap((r) => (r.reason ? [[r.id, r.reason] as const] : [])));
}

const STATES: Record<string, PastTrade["state"]> = { landed: "landed", submitted: "sent", reverted: "failed", paper: "practice", rejected: "turned-back" };
const KINDS: Record<string, PastTrade["kind"]> = {
  swap: "trade", "curve-trade": "trade", "equity-order": "trade",
  "vault-deposit": "savings-in", "vault-withdraw": "savings-out", "energy-buy": "energy", transfer: "sent-away",
};

export function pastTrade(t: TradeView, chainId: number | null, reason: string | null): PastTrade {
  const state = STATES[t.ledger_status] ?? "sent";
  const side = t.side === "swap" ? null : t.side;
  const known = KINDS[t.kind] ?? "other";
  // Found on the chain after a restart, with nothing beside it: no coin, no side, and a size of 0 that nobody measured.
  const kind = known === "trade" && !side && !t.token ? "other" : known;
  const figures = state === "landed" && t.basis_source === "receipt" ? "receipt" : state === "practice" && t.basis_source === "paper" ? "practice" : null;
  const amount = figures ? wholeCoins(t) : null;
  const symbol = t.token ? positionFillSymbol(t.token, t.symbol) : null;
  return {
    id: t.id,
    at: t.at,
    real: chainId === robinhoodChain.id && state !== "practice" && state !== "turned-back",
    state,
    kind,
    side,
    coin: t.token,
    symbol,
    name: t.token ? nameOf(t.token, t.display_name, symbol) : null,
    askedUsdg: t.amount_usdg || null,
    figures,
    cashUsdg: figures ? t.fill_cash_usdg : null,
    amount,
    priceUsd: amount && t.fill_cash_usdg ? t.fill_cash_usdg / Number(amount) : null,
    ...feeOf(t, state),
    madeUsdg: t.realized_pnl_measured ? t.realized_pnl_usdg : null,
    why: plain(reason, 600),
    refusal: t.rule?.label ?? null,
    hash: t.tx_hash,
    link: chainId === null ? null : txUrl(chainId, t.tx_hash),
  };
}

function feeOf(t: TradeView, state: PastTrade["state"]): Pick<PastTrade, "fee" | "feeUsdg"> {
  if (state === "practice" || state === "turned-back") return { fee: "none", feeUsdg: null };
  if (t.gas_sponsored) return { fee: "paid-for-me", feeUsdg: 0 };
  if (t.gas_usdg !== null) return { fee: "mine", feeUsdg: t.gas_usdg };
  return { fee: t.gas_unpriced ? "unpriced" : "not-read", feeUsdg: null };
}

const DECIMALS = new Map([...STOCK_TOKENS.map((s) => [s.address.toLowerCase(), 18] as const), [MERRYMEN_TOKEN.address.toLowerCase(), MERRYMEN_TOKEN.decimals] as const]);

/**
 * The ledger keeps the raw count and not how many decimals the coin has. But
 * the price beside it was worked out with them, and amount times price is the
 * cash, so the row itself says which power of ten it was. A row that does not
 * add up is not made to.
 */
function wholeCoins(t: TradeView): string | null {
  if (!t.fill_qty_raw || !(Number(t.fill_qty_raw) > 0)) return null;
  const known = t.token ? DECIMALS.get(t.token) : undefined;
  if (known !== undefined) return formatUnits(BigInt(t.fill_qty_raw), known);
  if (!t.fill_cash_usdg || !t.fill_price_usd) return null;
  const power = Math.log10((Number(t.fill_qty_raw) * t.fill_price_usd) / t.fill_cash_usdg);
  const decimals = Math.round(power);
  return decimals >= 0 && decimals <= 36 && Math.abs(power - decimals) < 0.05 ? formatUnits(BigInt(t.fill_qty_raw), decimals) : null;
}

/** The coin's longer name, when it adds something. It may borrow no ticker of a stock or of cash, and be no address, as a symbol may not either. */
function nameOf(token: string, raw: string | null, symbol: string | null): string | null {
  const name = plain(raw, 64);
  if (!name || name.toUpperCase() === symbol?.toUpperCase()) return null;
  const letters = name.replace(/[^A-Za-z0-9]/g, "").slice(0, 32);
  return letters && !positionFillSymbol(token, letters) ? null : name;
}

/** Words a stranger or a model wrote: one line, nothing invisible, and an end. */
function plain(text: string | null, most: number): string | null {
  const line = (text ?? "").replace(/[\p{Cf}\p{Cs}]/gu, "").replace(/[\p{Cc}\s]+/gu, " ").trim();
  return line.length > most ? `${line.slice(0, most - 1).trimEnd()}…` : line || null;
}

const COLUMNS: ReadonlyArray<readonly [string, (t: PastTrade) => string | number | boolean | null]> = [
  ["time_utc", (t) => fmtEpoch(t.at)],
  ["real_money", (t) => t.real],
  ["state", (t) => t.state],
  ["kind", (t) => t.kind],
  ["side", (t) => t.side],
  ["symbol", (t) => t.symbol],
  ["name", (t) => t.name],
  ["coin_address", (t) => t.coin],
  ["asked_usdg", (t) => t.askedUsdg],
  ["cash_usdg", (t) => t.cashUsdg],
  ["amount", (t) => t.amount],
  ["price_usd", (t) => t.priceUsd],
  ["figures_from", (t) => t.figures],
  ["network_fee_usdg", (t) => t.feeUsdg],
  ["network_fee", (t) => t.fee],
  ["made_usdg", (t) => t.madeUsdg],
  ["came_back_because", (t) => t.refusal],
  ["transaction", (t) => t.hash],
  ["trade_id", (t) => t.id],
];

/** The same trades as a table for a spreadsheet. An empty cell is a thing nobody knows, never a zero. */
export function tradesFile(trades: readonly PastTrade[], cut: boolean): string {
  const lines = [COLUMNS.map(([name]) => name), ...trades.map((t) => COLUMNS.map(([, of]) => of(t)))].map((cells) => cells.map(csvCell).join(","));
  if (cut) lines.push(`# Only the newest ${trades.length} are in this file. There are older ones.`);
  return `${lines.join("\r\n")}\r\n`;
}
