/**
 * THE MARKET, AS ROWS.
 *
 * Reads the answers the shell already holds (`sources` of useShell) and gives
 * the five lists of the Market: Trending, New, Stocks, Agents bought, Starred.
 * terminal/live.ts folds the same answers into one list of tokens, and age,
 * windows, progress and the reason a list is empty are lost on the way.
 *
 * A COIN IS ITS ADDRESS. The index's label was chosen by whoever made the coin,
 * so rows are joined by address, and a name that something else has too says so
 * (`sharedName`, see shared-name.ts).
 *
 * A LIST IS EMPTY FOR ONE REASON AT A TIME, and only one of them means that
 * nothing trades: see `MarketState`. A figure the index did not give stays
 * null, and is never a zero. Every time is in milliseconds. Pure: no clock, no
 * request, no React.
 */
import { CASH, STOCK_TOKENS, TRADEABLE_SYMBOLS, builtinGrantTargets, isEnergyReserveToken, sellableAssets, type StoredGrant } from "@merrymen/core";
import { DERIVED_ID } from "@merrymen/thesis";
import { clockTime } from "@/terminal/groupchat";
import type { LiveSources } from "@/terminal/live";
import { ownWords, type OwnWords } from "./own-words";
import { wasPractice } from "./practice";
import { TAKEN, UNNAMED, addressOf, knownAs, nameKey, plainName, sharedWith, type KnownName, type SharedWith } from "./shared-name";
import { msOf } from "./when";

/** 5 minutes, 1, 6 and 24 hours: the windows the index gives. There is no 4. */
export const SPANS = ["m5", "h1", "h6", "h24"] as const;
export type Span = (typeof SPANS)[number];
export type Order = "buyers" | "up" | "down" | "traded" | "newest";

export interface Figures {
  /** Per cent, as the index writes it: 17.7 is 17.7% up. */
  change: number | null;
  /** Dollars that changed hands. */
  traded: number | null;
  /** Addresses, not people: one person can have many. */
  buyers: number | null;
  sellers: number | null;
}

/** What every row carries. */
export interface MarketRow {
  /** The address in small letters: the key of the row, and `/t/<id>`. */
  id: string;
  /** 14 letters at most, for the row. Show it with the address, always. Null: we do not know its name, which is not to say that it has none. */
  label: string | null;
  /** The whole name. */
  name: string | null;
  /** Dollars. Null is a dash, never a zero. */
  priceUsd: number | null;
  /** All of it at this price: "FDV". */
  fdvUsd: number | null;
  poolUsd: number | null;
  /** Still on its launch curve: most of `poolUsd` is a figure on paper that nobody can sell into. Do not call it a pool. */
  onCurve: boolean;
  /** About when it began. `ageWords` in when.ts says how old it is. */
  bornAtMs: number | null;
  spans: Record<Span, Figures>;
  sharedName: SharedWith | null;
}

export interface CoinRow extends MarketRow {
  kind: "coin";
  /** It left its launch curve for a real pool. */
  graduated: boolean;
  /** Where it is traded, as the index names it. Null: it did not say. */
  venue: string | null;
  /** What the scout wrote. "An opinion, not a trade." Null: look at `Market.scout` before saying that it passed. */
  opinion: { conviction: number | null; reason: string } | null;
}

export interface LaunchRow extends MarketRow {
  kind: "launch";
  /** The coin's own ticker, read from the chain. */
  symbol: string | null;
  /** Whole per cent of the way to a real pool. */
  progress: number | null;
  trades: number | null;
  /** How many addresses traded it. */
  addresses: number | null;
  /** Through our own server, so that a stranger's address never reaches the reader's browser. */
  picture: string | null;
  /** What its maker wrote about it: their claim. Null: not read. */
  own: OwnWords | null;
}

export interface Buyer {
  /** Null: this agent has no page to open. */
  slug: string | null;
  name: string;
  atMs: number | null;
}

/** Who bought, with real money and with practice money. Two lists, never one count. One agent once in each, newest first. */
export interface Buys {
  bought: Buyer[];
  practice: Buyer[];
}

export interface StockRow extends MarketRow, Buys {
  kind: "stock";
  symbol: string;
  /** A fund rather than one company. */
  fund: boolean;
  /** When this price was made: "Price from 3 h ago". */
  priceAtMs: number | null;
  /** Per cent since the last session closed. Say "today", not "in 24 h". */
  today: number | null;
  /** Null: not read, which is neither halted nor trading as usual. */
  halted: boolean | null;
  /** How many shares one token stands for: 1 until a split or a dividend is counted in, 8 after a split into eight. Null: not read. */
  shares: number | null;
  /** Addresses that hold it on the chain, and dollars that changed hands there in a day. Null: not counted. */
  holders: number | null;
  tradedUsd: number | null;
  /** It can be sold again, so it can be bought. */
  canBuy: boolean;
}

export type AnyRow = CoinRow | LaunchRow | StockRow;

/** A coin that agents posted a buy of. */
export interface NamedBuys extends Buys {
  /** Which coin it was, by the trade's own address. Null: a post that stands for more than one coin has only their name. */
  id: string | null;
  label: string;
  /** The whole name. */
  name: string | null;
  sharedName: SharedWith | null;
  /** The same coin in Trending or New, with its price and its age. Null: in neither of them now, and then it has no page to open. */
  row: CoinRow | LaunchRow | null;
}

/**
 *   unread    nobody has answered yet
 *   refused   asked, and we could not be told
 *   old       rows from an earlier answer, with its time: no asking from these
 *   quiet     the index answered and nothing passed our bar; `looked` is how many it was
 *   no-scan   nobody can say what has launched
 *   unstarred nothing is starred on this device
 *   empty     read, and there is nothing in this list
 *   ready     rows from a fresh answer
 */
export type MarketState =
  | { kind: "unread" | "refused" | "no-scan" | "unstarred" | "empty" | "ready" }
  | { kind: "old"; atMs: number }
  | { kind: "quiet"; looked: number };

export interface List<R> {
  state: MarketState;
  rows: R[];
}

export interface Market {
  /** In the index's own order. Sort them with `sortRows`. */
  trending: List<CoinRow>;
  /** Launches of the last quarter of an hour that people trade, most addresses first. */
  fresh: List<LaunchRow>;
  /**
   * The scan came back, and one of the three reads after it did not: names and
   * how far each one is, pictures, or ages. They fail together and for every
   * launch at once, so it is said once over the list. Said by nobody, thirty
   * rows without a name read as thirty coins that have none.
   */
  freshGap: boolean;
  /** Those that can be bought first. The rows are there even when no price was read. */
  stocks: List<StockRow>;
  /** Stocks and coins that agents posted a buy of in the last day. */
  bought: List<StockRow> & { coins: NamedBuys[] };
  /** `elsewhere`: starred, but in none of our lists right now, so it has no page to open either. */
  starred: List<AnyRow> & { elsewhere: string[] };
  /** The index stopped answering half way: there are more coins than these. */
  cutShort: boolean;
  /** Only after "looked" is a row without an opinion a coin the scout passed over. */
  scout: "looked" | "off" | "no-answer" | null;
  /** Every name we know, for `sharedWith`. */
  names: KnownName[];
}

/** The last list the index gave, kept for when it stops. */
export interface KeptIndex {
  atMs: number;
  body: unknown;
}

/**
 * AFTER THIS A LIST IS OLD. The server may hand out an answer for ten minutes
 * while it makes the next (lib/read-discoveries.ts), and the page asks every
 * two: a list older than a quarter of an hour is one that nobody renews.
 */
const OLD_AFTER_MS = 15 * 60_000;
/** "As it was at 14:05" names no day, so a list from yesterday is not shown. */
const KEPT_FOR_MS = 12 * 3_600_000;

type Raw = Record<string, unknown>;
const isRaw = (x: unknown): x is Raw => !!x && typeof x === "object" && !Array.isArray(x);
const rawOf = (x: unknown): Raw | null => (isRaw(x) ? x : null);
const rowsOf = (x: unknown): Raw[] => (Array.isArray(x) ? x.filter(isRaw) : []);
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const count = (x: unknown): number | null => (typeof x === "number" && Number.isInteger(x) && x >= 0 ? x : null);
const above0 = (x: unknown): number | null => { const n = num(x); return n !== null && n > 0 ? n : null; };

// ── rows ───────────────────────────────────────────────────────────────────

const inRow = (name: string | null): string | null => {
  const letters = name === null ? [] : [...name];
  return letters.length > 14 ? `${letters.slice(0, 14).join("").trimEnd()}…` : name;
};

const spansOf = (buckets: unknown): Record<Span, Figures> =>
  Object.fromEntries(
    SPANS.map((s) => {
      const b = rawOf(rawOf(buckets)?.[s]);
      return [s, { change: num(b?.changePct), traded: num(b?.volumeUsd), buyers: count(b?.buyers), sellers: count(b?.sellers) }];
    }),
  ) as Record<Span, Figures>;

/** The index names a pool, "PEPE / WETH 1%". The coin is what stands before the last bar. */
function coinOfPair(name: unknown): string | null {
  const plain = plainName(name), bar = plain?.lastIndexOf(" / ") ?? -1;
  return plain && bar > 0 ? plain.slice(0, bar) : plain;
}

/** "uniswap-v3-robinhood" is Uniswap v3. A name nobody here chose, so it is short and plain. */
function venueOf(v: unknown): string | null {
  const name = plainName(v)?.replace(/-robinhood$/i, "").replace(/[-_]+/g, " ").trim().slice(0, 24).trim(); return name ? name[0]!.toUpperCase() + name.slice(1) : null;
}

const STOCK_IDS = new Set(STOCK_TOKENS.map((t) => t.address.toLowerCase()));

function coinsOf(body: Raw): CoinRow[] {
  const atMs = msOf(body.fetchedAt);
  return rowsOf(body.rows).flatMap((r): CoinRow[] => {
    const id = addressOf(r.token);
    // A pool of a listed stock does not make the stock a coin.
    if (!id || STOCK_IDS.has(id)) return [];
    const name = coinOfPair(r.name), days = num(r.ageDays), verdict = rawOf(r.verdict), reason = plainName(verdict?.reason);
    return [{
      kind: "coin", id, label: inRow(name), name,
      priceUsd: num(r.priceUsd), fdvUsd: num(r.fdvUsd), poolUsd: num(r.reserveUsd), onCurve: r.onCurve === true,
      bornAtMs: atMs !== null && days !== null ? Math.round(atMs - days * 86_400_000) : null,
      spans: spansOf(r.buckets), sharedName: null,
      graduated: r.graduated === true, venue: venueOf(r.venue), opinion: reason ? { conviction: num(verdict?.conviction), reason } : null,
    }];
  });
}

function launchesOf(body: Raw): LaunchRow[] {
  const atMs = msOf(body.fetchedAt);
  return rowsOf(body.fresh).flatMap((r): LaunchRow[] => {
    const id = addressOf(r.token);
    if (!id) return [];
    const symbol = plainName(r.symbol), name = plainName(r.name) ?? symbol, age = num(r.ageSec), way = num(r.progressBps);
    return [{
      kind: "launch", id, label: inRow(symbol ?? name), name, symbol,
      // A launch has no price yet, so it has no change either.
      priceUsd: null, fdvUsd: null, poolUsd: null, onCurve: true,
      bornAtMs: atMs !== null && age !== null ? Math.round(atMs - age * 1000) : null,
      spans: spansOf(null), sharedName: null,
      progress: way === null ? null : Math.floor(Math.min(10_000, Math.max(0, way)) / 100),
      trades: count(r.trades), addresses: count(r.traders),
      picture: typeof r.logo === "string" && r.logo ? `/api/coin-image?uri=${encodeURIComponent(r.logo)}` : null,
      own: ownWords(r),
    }];
  });
}

/** The stocks that have a pool to be sold into, and that this permission can sell again: the worker turns back every other buy. */
function buyable(grant: MarketInput["grant"]): ReadonlySet<string> {
  const sells = grant ? sellableAssets(grant) : builtinGrantTargets();
  return new Set(STOCK_TOKENS.filter((t) => (TRADEABLE_SYMBOLS as readonly string[]).includes(t.symbol) && sells.has(t.address.toLowerCase())).map((t) => t.symbol));
}

/** Stocks for which nobody publishes a price on the chain. That is so about the stock, and no reading that failed: looking again does not help. */
const UNPRICED = new Set(STOCK_TOKENS.filter((t) => t.chainlinkFeed === null).map((t) => t.address.toLowerCase()));
export const isUnpriced = (id: string): boolean => UNPRICED.has(id.toLowerCase());

function stocksOf(s: MarketSources, canBuy: ReadonlySet<string>, buys: ReadonlyMap<string, Buys>): StockRow[] {
  const read = new Map(rowsOf(rawOf(s.market.body)?.tokens).map((t) => [addressOf(t.address), t]));
  const rows = STOCK_TOKENS.map((t): StockRow => {
    const id = t.address.toLowerCase(), row = read.get(id), quote = s.quotes.get(id), by = buys.get(id);
    // The quote wins over the feed's price, as in terminal/live.ts, and a time belongs to its own price.
    const priceUsd = quote ? num(quote.priceUsd) : num(row?.priceUsd);
    return {
      kind: "stock", id, label: t.symbol, name: t.name, symbol: t.symbol, fund: t.kind === "etf",
      priceUsd, priceAtMs: priceUsd === null ? null : msOf(quote ? quote.priceUpdatedAt : row?.priceUpdatedAt),
      fdvUsd: null, poolUsd: null, onCurve: false, bornAtMs: null, spans: spansOf(null), sharedName: null,
      today: num(s.changes.get(id)), halted: typeof row?.paused === "boolean" ? row.paused : null,
      shares: above0(row?.uiMultiplier) ?? above0(quote?.uiMultiplier), holders: count(row?.holders), tradedUsd: num(row?.volume24hUsd),
      canBuy: canBuy.has(t.symbol), bought: by?.bought ?? [], practice: by?.practice ?? [],
    };
  });
  return [...rows.filter((r) => r.canBuy), ...rows.filter((r) => !r.canBuy)];
}

// ── what the agents bought ─────────────────────────────────────────────────

/** One agent once per coin, with its newest buy. */
function add(to: Buyer[], who: Buyer) {
  const old = to.findIndex((b) => (b.slug ?? b.name) === (who.slug ?? who.name));
  if (old >= 0 && (to[old]!.atMs ?? 0) >= (who.atMs ?? 0)) return;
  if (old >= 0) to.splice(old, 1);
  to.push(who);
  to.sort((a, b) => (b.atMs ?? 0) - (a.atMs ?? 0));
}

/** Real buyers first; practice only breaks a tie. */
const newest = (b: Buys) => Math.max(b.bought[0]?.atMs ?? 0, b.practice[0]?.atMs ?? 0);
const moreBought = (a: Buys, b: Buys) => b.bought.length - a.bought.length || b.practice.length - a.practice.length || newest(b) - newest(a);

interface Bought extends Buys {
  id: string | null;
  /** What the posts called it, a coin's own name before its ticker. */
  names: Set<string>;
}

/**
 * Public posts, by what was bought. The trade's own address says which one that
 * was; its name never does, because a coin may wear the ticker of a stock.
 *
 * A BUY HAPPENED OR IT IS NOT HERE: an idea, a refusal, an order on its way and
 * a buy that could never have been sent all carry the word "buy".
 */
function buysOf(posts: Raw[]): Bought[] {
  const all = new Map<string, Bought>();
  for (const p of posts) {
    const symbol = plainName(p.symbol), id = addressOf(p.token);
    if (p.action !== "buy" || p.outcome !== "landed" || p.shadow === true || !symbol) continue;
    const key = id ?? nameKey(symbol)!, one = all.get(key) ?? { id, names: new Set(), bought: [], practice: [] };
    all.set(key, one);
    // The books call a launched coin by the end of its address, which is nobody's name.
    for (const n of [plainName(p.displayName), DERIVED_ID.test(symbol) ? null : symbol]) if (n) one.names.add(n);
    add(wasPractice(p) ? one.practice : one.bought, { slug: plainName(p.slug), name: plainName(p.name) ?? "An agent", atMs: msOf(p.at) });
  }
  return [...all.values()].sort(moreBought);
}

// ── the five lists ─────────────────────────────────────────────────────────

export type MarketSources = Pick<LiveSources, "discoveries" | "market" | "theses" | "quotes" | "changes">;

const spoke = (body: Raw | null): body is Raw => body !== null && body.indexUnreachable !== true && body.source !== "none";

/**
 * Remembers the last list of coins the index gave, so that it can be shown,
 * dated, while the index refuses. `useKeptIndex` holds it. An answer that says
 * "none" ends it: then there is no list to go back to.
 */
export function keepIndex(kept: KeptIndex | null, body: unknown): KeptIndex | null {
  const raw = rawOf(body), atMs = spoke(raw) ? msOf(raw.fetchedAt) : null;
  if (!raw || atMs === null || (kept && kept.atMs >= atMs)) return kept;
  return rowsOf(raw.rows).length ? { atMs, body } : null;
}

export interface MarketInput {
  sources: MarketSources;
  kept?: KeptIndex | null;
  /** `useWatchlist().ids`. */
  starred?: readonly string[];
  /** Their own coins, from the feed's `positions`: the `token`, and the names it goes by (`symbol`, `display_symbol`). */
  mine?: readonly { token: string | null | undefined; names: readonly unknown[] }[];
  /** The agent's permission, `account.status.grant`: an older one covers fewer stocks. None: what one signed today would cover. */
  grant?: Pick<StoredGrant, "grantFeatures" | "grantTokens"> | null;
  nowMs: number;
}

export function readMarket({ sources: s, kept = null, starred = [], mine = [], grant, nowMs }: MarketInput): Market {
  const body = rawOf(s.discoveries.body);
  const nobodyYet = body === null && s.discoveries.read === "unread";
  const isOld = (atMs: number | null) => atMs !== null && nowMs - atMs > OLD_AFTER_MS;
  /** Old rows with their time, or what to say when there are none worth showing. */
  const oldOr = <R>(atMs: number, rows: R[], kind: "refused" | "no-scan"): List<R> =>
    rows.length && nowMs - atMs <= KEPT_FOR_MS ? { state: { kind: "old", atMs }, rows } : { state: { kind }, rows: [] };

  // The answer the coins come from: this one, or the last one while the index refuses.
  const from = spoke(body) ? body : rawOf(kept?.body), fromMs = msOf(from?.fetchedAt);
  const coins = nobodyYet || !from ? [] : coinsOf(from), looked = count(from?.scanned);
  const trending: List<CoinRow> = nobodyYet ? { state: { kind: "unread" }, rows: [] }
    : !from ? { state: { kind: "refused" }, rows: [] }
    : fromMs !== null && (from !== body || isOld(fromMs)) ? oldOr(fromMs, coins, "refused")
    : { state: coins.length ? { kind: "ready" } : looked ? { kind: "quiet", looked } : { kind: "empty" }, rows: coins };

  // THE SCAN BEFORE THE QUIET: "nothing has launched" is said only by a scan that came back.
  const chain = rawOf(body?.chain), scanned = chain?.launchpad === true, launches = body && scanned ? launchesOf(body) : [], scannedMs = msOf(body?.fetchedAt);
  const fresh: List<LaunchRow> = nobodyYet ? { state: { kind: "unread" }, rows: [] }
    : !scanned ? { state: { kind: "no-scan" }, rows: [] }
    : isOld(scannedMs) ? oldOr(scannedMs!, launches, "no-scan")
    : { state: { kind: launches.length ? "ready" : "empty" }, rows: launches };

  // Every name we know, so that every row can be asked who else has it.
  const names: KnownName[] = [
    ...TAKEN,
    ...mine.flatMap((m) => knownAs(m.token, "mine", m.names)),
    ...trending.rows.flatMap((r) => knownAs(r.id, "coin", [r.name])),
    ...fresh.rows.flatMap((r) => knownAs(r.id, "coin", [r.symbol, r.name])),
  ];
  const asked = <R extends AnyRow>(rows: R[]): R[] => rows.map((r) => ({ ...r, sharedName: sharedWith(names, r.id, r.kind === "coin" ? [r.name] : [r.symbol, r.name]) }));
  trending.rows = asked(trending.rows);
  fresh.rows = asked(fresh.rows);

  const posts = s.theses.read === "ok" ? rawOf(s.theses.body) : null, buys = buysOf(rowsOf(posts?.theses));
  const stockRows = asked(stocksOf(s, buyable(grant), new Map(buys.map((b) => [b.id ?? "", b]))));
  const stocks: List<StockRow> = {
    state: { kind: stockRows.some((r) => r.priceUsd !== null) ? "ready" : s.market.read === "unread" ? "unread" : "refused" },
    rows: stockRows,
  };

  const boughtCoins = buys.filter((b) => !b.id || !STOCK_IDS.has(b.id));
  // They are told apart from every name above and from each other. A post adds no name to the lists above.
  const theirNames = [...names, ...boughtCoins.flatMap((b) => knownAs(b.id, "coin", [...b.names]))];
  // Not from an old list: its price would stand here as today's.
  const now = new Map([...(fresh.state.kind === "ready" ? fresh.rows : []), ...(trending.state.kind === "ready" ? trending.rows : [])].map((r) => [r.id, r]));
  const bought: Market["bought"] = {
    // A day without buys is said only when every trade of the day reached the posts, and the server says so: silence about it proves nothing.
    state: { kind: buys.length ? "ready" : !posts ? (s.theses.read === "unread" ? "unread" : "refused") : posts.tradesComplete === true ? "empty" : "refused" },
    rows: stockRows.filter((r) => r.bought.length || r.practice.length).sort(moreBought),
    coins: boughtCoins.map((b): NamedBuys => {
      const [name = null] = b.names;
      return { id: b.id, label: inRow(name) ?? UNNAMED, name, sharedName: sharedWith(theirNames, b.id, [...b.names]), row: (b.id && now.get(b.id)) || null, bought: b.bought, practice: b.practice };
    }),
  };

  // The index's row over the launch's, because it has the figures.
  const all = new Map<string, AnyRow>([...fresh.rows, ...trending.rows, ...stockRows].map((r) => [r.id, r]));
  const ids = [...new Set(starred.map((id) => id.toLowerCase()))], rows = ids.flatMap((id) => all.get(id) ?? []), elsewhere = ids.filter((id) => !all.has(id));
  // One that is in no list may only be missing because the index is.
  const blind = elsewhere.length > 0 && (trending.state.kind === "unread" || trending.state.kind === "refused");
  const dated = trending.state.kind === "old" && rows.some((r) => r.kind === "coin");
  const starredList: Market["starred"] = { state: !ids.length ? { kind: "unstarred" } : blind || dated ? trending.state : { kind: "ready" }, rows, elsewhere };

  return {
    trending, fresh, stocks, bought, starred: starredList, names,
    // An answer from before the three were told apart has none of them, and accuses nobody.
    freshGap: fresh.rows.length > 0 && [chain?.meta, chain?.facts, chain?.clock].includes(false),
    cutShort: from?.truncated === true,
    scout: !from ? null : from.verdictsWhy === null ? "looked" : from.verdictsWhy === "no-model" ? "off" : from.verdictsWhy === "model-failed" ? "no-answer" : null,
  };
}

/**
 * MAY AN AGENT BE ASKED TO BUY THIS ROW? Not from old prices or from none, not
 * while it is halted, not by a name that something else has too, and never our
 * own token or money itself. The index knows a coin's name and not its ticker,
 * so a coin is asked for on its own page, once more through `sharedWith` with
 * the ticker.
 */
export function mayAsk(market: Market, row: AnyRow): boolean {
  const list = row.kind === "stock" ? market.stocks : row.kind === "coin" ? market.trending : market.fresh;
  if (list.state.kind !== "ready" || row.priceUsd === null || row.sharedName !== null) return false;
  if (isEnergyReserveToken(row.id) || [CASH.USDG, CASH.WETH].some((a) => a.toLowerCase() === row.id)) return false;
  return row.kind !== "stock" || (row.canBuy && row.halted !== true);
}

// ── the sentence "Most buyers in the last hour" ────────────────────────────

/** What a row is ranked by, or null when the index did not give it. `span` means nothing for "newest". */
export function figureOf(row: MarketRow, order: Order, span: Span): number | null {
  if (order === "newest") return row.bornAtMs;
  const f = row.spans[span];
  return order === "buyers" ? f.buyers : order === "traded" ? f.traded : f.change;
}

/** A new list. Rows without the figure stand last, in the order they came: not known is neither the most nor the least. */
export function sortRows<R extends MarketRow>(rows: readonly R[], order: Order, span: Span): R[] {
  const way = order === "down" ? -1 : 1, of = (r: R) => figureOf(r, order, span);
  return [...rows.filter((r) => of(r) !== null).sort((a, b) => way * (of(b)! - of(a)!)), ...rows.filter((r) => of(r) === null)];
}

/** The windows to offer for this order: those the index gave for at least one row. None for "newest". */
export const spansFor = (rows: readonly MarketRow[], order: Order): Span[] =>
  order === "newest" ? [] : SPANS.filter((s) => rows.some((r) => figureOf(r, order, s) !== null));

// ── words ──────────────────────────────────────────────────────────────────

/** Under the list, once. The figures are the server's own (`LIMITS` in lib/read-discoveries.ts); the test holds the two together. */
export const THE_BAR = "We list coins with $25,000 in the pool, $50,000 traded and 100 buyers in a day. A list, not advice.";

export type ListName = "trending" | "fresh" | "stocks" | "bought" | "starred";

const NO_PRICES = "We cannot see coin prices right now. The service we ask is not answering. That is our trouble. It does not mean nothing trades.";
const REFUSED: Record<ListName, string> = {
  trending: NO_PRICES,
  starred: NO_PRICES,
  fresh: "We cannot say what has launched.",
  stocks: "We cannot see stock prices right now. That is our trouble.",
  bought: "We cannot read what the agents bought today. That is our trouble.",
};
const EMPTY: Record<ListName, string> = {
  trending: "The service we ask has no coins for us just now.",
  starred: "",
  fresh: "Nothing launched in the last few minutes has anyone trading it.",
  stocks: "",
  bought: "No agent has posted a buy in the last 24 hours.",
};

/** What stands over the rows, or in their place. "" when the rows speak for themselves. */
export function marketWords(list: ListName, state: MarketState): string {
  switch (state.kind) {
    case "unread": return "Looking up…";
    case "refused": return REFUSED[list];
    case "old": return `As it was at ${clockTime(state.atMs)}.`;
    case "quiet": return `Nothing passed our bar today. We looked at ${state.looked} coins.`;
    case "no-scan": return REFUSED.fresh;
    case "unstarred": return "Star a coin and it hangs here. Kept on this device.";
    case "empty": return EMPTY[list];
    case "ready": return "";
  }
}
