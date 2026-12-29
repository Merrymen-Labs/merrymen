/**
 * THE OWNER'S OWN FEED, READ RAW.
 *
 * `mineOf` in terminal/live.ts turns /api/feed into what the old desk drew, and
 * leaves things behind on the way: what a return is measured at, whether the
 * deposits are known, how many orders ever landed, the coin's address, and the
 * ledger's own word for each trade. There, an order that never arrived and one
 * still on its way are the same "pending", and a practice fill is "landed".
 *
 * This reads the same answer beside it and changes nothing there. Null stays
 * null: a figure nobody read is never a zero, and a word nobody knows is
 * "unknown". Every time is in milliseconds. Pure: no clock, no request, no React.
 */
import { CASH, STOCK_TOKENS, isEnergyReserveToken } from "@merrymen/core";
import { ownerRejectRuleLabel, rejectRuleRemedy } from "@merrymen/thesis";
import { DESK_TAPE_LIMIT } from "@/lib/desk-trades";
import { ledgerSeconds } from "@/terminal/live";
import { opOfKind, type SwapOp } from "@/terminal/swaps";
import { msOf } from "./when";

/**
 * HOW ONE ORDER ENDED, each on its own.
 *
 *   landed    the chain says it happened, with real money
 *   paper     practice: no real money moved
 *   pending   sent, and the chain has not answered
 *   reverted  it reached the chain and failed; a small network fee may be gone
 *   dropped   it can never reach the chain; nothing moved
 *   refused   turned back before anything was sent
 *   unknown   a word added after this list was written
 */
export type TradeOutcome = "landed" | "paper" | "pending" | "reverted" | "dropped" | "refused" | "unknown";

/** The ledger's words (`TradeRow.status` in worker/src/store.ts). */
const OUTCOMES: Readonly<Record<string, TradeOutcome>> = {
  landed: "landed",
  paper: "paper",
  submitted: "pending",
  reverted: "reverted",
  dropped: "dropped",
  rejected: "refused",
};

export interface OwnerTrade {
  /** This row and how it ended, so an order that was on its way and then landed has two keys. Null when the server named no row. */
  key: string | null;
  id: number | null;
  /** The ledger's kind, as written. */
  kind: string;
  /** What it was. Only a "trade" bought or sold something; "energy" set money aside for thinking. */
  op: SwapOp | "energy";
  side: "buy" | "sell" | null;
  /** The ledger's word, as written, and what it means. */
  status: string;
  outcome: TradeOutcome;
  /** The rule that stopped it, as written: it picks what is played and is never shown. */
  rule: string | null;
  /** The owner's sentence for that rule. Null when our list has none: then no reason is known. */
  label: string | null;
  /** What the owner can do about it. Null when there is nothing to do. */
  remedy: string | null;
  /** The coin's address in small letters, as `LiveToken.id` is. Null when the side is not known. */
  token: string | null;
  symbol: string | null;
  /** The coin's own name. Its maker chose it: to show, never to tell two coins apart. */
  name: string | null;
  sizeUsdg: number | null;
  /** What a sale brought in, as executed. */
  cashUsdg: number | null;
  /** What a sale made or lost. Say it only while `realizedVouched` is true. */
  realizedUsdg: number | null;
  realizedVouched: boolean;
  hash: string | null;
  /** Null when the time cannot be read. */
  atMs: number | null;
  /** Written with the decision, before the trade. */
  reason: string | null;
}

export interface OwnerWarning {
  level: "warn" | "err";
  text: string;
  atMs: number | null;
}

export interface OwnerFeed {
  /** Whose feed this is, as the server says. Check it against the login before showing any of it. */
  tenant: string | null;
  /** What a return is measured at: a worth and the deposits booked by then. Null when nothing was measured yet. */
  measured: { equityUsdg: number; netContributionsUsdg: number | null; atMs: number | null } | null;
  /** When the worth that is shown was counted. That may be later than what a return is measured at: while an order is open the books count, and measure nothing. */
  countedMs: number | null;
  /** All that was put in, less all that was taken out. Null when that is not on record. */
  netContributionsUsdg: number | null;
  /** Are the deposits known? Null: never assessed. */
  contributionsKnown: boolean | null;
  /** Why the deposits are held back though there are some on record. */
  contributionsWithheld: "review" | "unread" | null;
  /** How many orders ever landed in this run, of every kind. Null when that was not counted. */
  landed: number | null;
  /** Newest first: the last 7 days, 30 at most. */
  trades: OwnerTrade[];
  /** The list came back full, so older rows may be missing. */
  full: boolean;
  /** What the worker warned about, newest first. */
  warnings: OwnerWarning[];
}

type Raw = Record<string, unknown>;
const isRaw = (x: unknown): x is Raw => !!x && typeof x === "object" && !Array.isArray(x);
const rowsOf = (x: unknown): Raw[] => (Array.isArray(x) ? x.filter(isRaw) : []);
const words = (x: unknown): string | null => (typeof x === "string" && x.trim() ? x.trim() : null);
const timeOf = (x: unknown): number | null => msOf((typeof x === "string" && ledgerSeconds(x)) || null);

/** A number, or the text of one, which is how a database driver may return it. An empty cell is not a zero. */
function figure(x: unknown): number | null {
  const n = typeof x === "number" ? x : typeof x === "string" && x.trim() ? Number(x) : NaN;
  return Number.isFinite(n) ? n : null;
}

/**
 * A ticker fit to print. An address in its place is no ticker (the same rule as terminal/live.ts), and neither is the
 * worker's own shorthand for a coin it could not name: a T and eleven signs of the address. The coin's recorded name
 * stands there instead, or nobody would know what was bought.
 */
const tickerOf = (x: unknown): string | null =>
  typeof x === "string" && /^[A-Za-z0-9$._-]{1,32}$/.test(x) && !/^(?:0x|T[0-9A-F]{11}$)/i.test(x) ? x : null;

function tradeOf(row: Raw): OwnerTrade {
  const kind = typeof row.kind === "string" ? row.kind : "";
  const status = typeof row.status === "string" ? row.status : "";
  const outcome = Object.hasOwn(OUTCOMES, status) ? OUTCOMES[status]! : "unknown";
  const id = typeof row.id === "number" && Number.isSafeInteger(row.id) && row.id > 0 ? row.id : null;
  const bought = words(row.buy_token)?.toLowerCase() ?? null;
  const sold = words(row.sell_token)?.toLowerCase() ?? null;
  const stockAt = (address: string | null) => STOCK_TOKENS.find((t) => t.address.toLowerCase() === address);

  // The fill's own side, then the one the decision asked for, then what a listed
  // stock on one end of the pair can prove. Never guessed: see live.ts `mineOf`.
  const recorded = [row.fill_side, row.action].find((s) => s === "buy" || s === "sell") as "buy" | "sell" | undefined;
  const side = recorded ?? (stockAt(bought) ? "buy" : stockAt(sold) ? "sell" : null);
  const token = side === "buy" ? bought : side === "sell" ? sold : null;

  // Money set aside for thinking left the book: by its kind or by its two ends,
  // as worker/src/energy-settle.ts `isEnergyRow` reads the same row.
  const energy = kind === "energy-buy" || (sold === CASH.USDG.toLowerCase() && isEnergyReserveToken(bought));

  const size = figure(row.amount_usdg);
  const rule = words(row.reject_rule);
  return {
    key: id === null ? null : `${id}:${outcome}`,
    id,
    kind,
    op: energy ? "energy" : opOfKind(kind),
    side,
    status,
    outcome,
    rule,
    label: ownerRejectRuleLabel(rule),
    remedy: rejectRuleRemedy(rule),
    token,
    symbol: stockAt(token)?.symbol ?? tickerOf(row.symbol),
    name: words(row.display_name),
    // Nobody trades nothing: a 0 here is a size nobody wrote down.
    sizeUsdg: size !== null && size > 0 ? size : null,
    cashUsdg: figure(row.fill_cash_usdg),
    realizedUsdg: figure(row.realized_pnl_usdg),
    realizedVouched: row.realized_vouched === true,
    hash: words(row.tx_hash),
    atMs: timeOf(row.created_at),
    reason: words(row.reason),
  };
}

function measuredOf(x: unknown): OwnerFeed["measured"] {
  if (!isRaw(x)) return null;
  const equityUsdg = figure(x.equityUsdg);
  return equityUsdg === null ? null : { equityUsdg, netContributionsUsdg: figure(x.netContributionsUsdg), atMs: timeOf(x.at) };
}

/**
 * The raw answer of /api/feed (`sources.feed.body`), or null when there is
 * none to read. `source: "none"` is the server saying that it opened no
 * ledger: its zeros and empty lists were never counted, so nothing of them is
 * passed on.
 */
export function readOwnerFeed(body: unknown): OwnerFeed | null {
  if (!isRaw(body) || body.source === "none") return null;
  const trades = rowsOf(body.trades).map(tradeOf);
  const landed = figure(body.landed);
  return {
    tenant: words(body.tenant),
    measured: measuredOf(body.measured),
    countedMs: timeOf(rowsOf(body.equity).at(-1)?.at),
    netContributionsUsdg: figure(body.netContributionsUsdg),
    contributionsKnown: typeof body.contributionsKnown === "boolean" ? body.contributionsKnown : null,
    contributionsWithheld: body.contributionsWithheld === "review" || body.contributionsWithheld === "unread" ? body.contributionsWithheld : null,
    // The server also sends 0 when its count failed. Beside an order that did
    // land, a 0 is not a count.
    landed: landed === 0 && trades.some((t) => t.outcome === "landed") ? null : landed,
    trades,
    full: trades.length >= DESK_TAPE_LIMIT,
    warnings: rowsOf(body.events).flatMap((e): OwnerWarning[] => {
      const text = words(e.message);
      const level = e.level === "warn" ? "warn" : e.level === "err" || e.level === "error" ? "err" : null;
      return text && level ? [{ level, text, atMs: timeOf(e.created_at) }] : [];
    }),
  };
}

export type MoreOrLess =
  /** Before network fees. "even" is less than half a cent either way. */
  | { usdg: number; way: "more" | "less" | "even"; atMs: number | null; why: null }
  | {
      usdg: null;
      way: null;
      atMs: null;
      why: "unread" | "money-check" | "practice" | "deposits-withheld" | "deposits-unknown" | "not-measured";
    };

/**
 * "$3.10 more than you put in, before network fees", or why that cannot be said.
 *
 * MEASURED WORTH LESS MEASURED DEPOSITS, NEVER THE LIVE NUMBER. The live worth
 * can already hold a top-up that no deposit record has yet, and then the
 * owner's own money reads as profit. `simulated` is the owner state's own
 * (`autonomy.simulated`), and `moneyCheck` is true while a recovery holds the
 * books: the feed alone knows neither, so both have to be handed in.
 */
export function moreOrLess(feed: OwnerFeed | null, state: { simulated: boolean; moneyCheck: boolean }): MoreOrLess {
  const hidden = (why: Exclude<MoreOrLess["why"], null>): MoreOrLess => ({ usdg: null, way: null, atMs: null, why });
  if (!feed) return hidden("unread");
  if (state.moneyCheck) return hidden("money-check");
  if (state.simulated) return hidden("practice");
  if (feed.contributionsWithheld !== null) return hidden("deposits-withheld");
  if (feed.contributionsKnown !== true) return hidden("deposits-unknown");
  if (feed.measured === null || feed.measured.netContributionsUsdg === null) return hidden("not-measured");
  const usdg = feed.measured.equityUsdg - feed.measured.netContributionsUsdg;
  return { usdg, way: Math.abs(usdg) < 0.005 ? "even" : usdg > 0 ? "more" : "less", atMs: feed.measured.atMs, why: null };
}

/**
 * WHAT WENT OUT ON BUYS IN THE LAST 24 HOURS, for the belt: real buys the chain
 * confirmed, and nothing else. No sale, no practice, nothing still on its way.
 *
 * `atLeast` is the honest half: the list was full, a buy has no size or no
 * time, or something else went out that the day's limit counts as well
 * (worker/src/store.ts: a buy on its way, money sent out or put in a vault,
 * energy). Then the true figure can be higher, never lower. Null: not read.
 */
export function spentToday(feed: OwnerFeed | null, nowMs: number): { usdg: number; atLeast: boolean } | null {
  if (!feed) return null;
  const from = nowMs - 86_400_000;
  let usdg = 0;
  let atLeast = feed.full;
  for (const t of feed.trades) {
    if (t.outcome !== "landed" && t.outcome !== "pending") continue;
    // Money coming back is not spending.
    if (t.side === "sell" || t.op === "vault-out") continue;
    // An order on its way counts against the day however old it is.
    if (t.outcome === "landed" && t.atMs !== null && t.atMs <= from) continue;
    if (t.outcome === "landed" && t.op === "trade" && t.side === "buy" && t.sizeUsdg !== null && t.atMs !== null) usdg += t.sizeUsdg;
    else atLeast = true;
  }
  return { usdg, atLeast };
}
