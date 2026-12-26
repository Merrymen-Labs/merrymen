/**
 * ONE COIN IN THE BAG, as the books have it. Pure.
 *
 * Read from the raw rows of the owner's feed: the shell's own list drops a coin that is worth nothing today, and loses
 * where a price came from. What was not read is null and never zero. A gain or a loss is only there when the cost came
 * from receipts and the price is fresh. Two coins are told apart by their address, never by a name.
 */
import { STOCK_TOKENS, isEnergyReserveToken } from "@merrymen/core";
import { DERIVED_ID } from "@merrymen/thesis";
import { TAKEN, addressOf, calledWhat, knownAs, sharedWith, type SharedWith } from "../../../logic/shared-name";

export type Way = "more" | "less" | "even";

export interface Holding {
  /** One line of the page: the address, or the name where the books have no address. */
  key: string;
  /** In small letters. */
  token: string | null;
  /** The name the worker knows it by: an order carries this one. */
  symbol: string;
  /** What a person calls it. Null: nobody named it. */
  name: string | null;
  kind: "stock" | "coin" | "thinking";
  worthUsd: number | null;
  /** What was paid for what is held now. Null: the books have none, which is not "free". */
  costUsd: number | null;
  /** That cost came from receipts, all of it. */
  costSure: boolean;
  made: { usd: number; pct: number; way: Way } | null;
  /** The price behind the worth is an old one. */
  old: boolean;
  /** Still on its launch curve, so it is sold whole or not at all. Null: nobody can tell from here. */
  curve: boolean | null;
  /** The fall at which this one is sold, set when it was bought. Hundredths of a per cent. */
  floorBps: number | null;
  /** Something else has its name, so an order could mean the wrong one. */
  shared: SharedWith | null;
}

/** A number, or the text of one, which is how a database driver may return it. An empty cell is not a zero. */
export const figure = (x: unknown) => { const n = typeof x === "number" ? x : typeof x === "string" && x.trim() ? Number(x) : NaN; return Number.isFinite(n) ? n : null; };
const word = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : null);
const STOCKS = new Set(STOCK_TOKENS.map((t) => t.address.toLowerCase()));
/** Where a price that is not a launch curve's comes from (`PriceQuote.source` in core). Anything else is not known here. */
const TRADED = new Set(["chainlink", "pool", "v4", "sampled", "broker"]);
/** Some books hold a coin nobody named under the ends of its address. That is not a name. */
const isAddressy = (s: string) => /^0x[0-9a-f]{2,}/i.test(s);

/** Every coin in the books. Null: they were not read, which is not the same as an empty bag. "none" is the server saying that it opened no books at all. */
export function holdingsOf(body: unknown): Holding[] | null {
  const b = body as { positions?: unknown; source?: unknown } | null | undefined, rows = b?.positions;
  if (!Array.isArray(rows) || b?.source === "none") return null;
  const read = (rows as (Record<string, unknown> | null)[]).flatMap((r) => {
    const symbol = word(r?.symbol); if (!r || !symbol) return [];
    const token = addressOf(r.token), called = word(r.display_symbol) ?? null, name = isAddressy(symbol) ? called : calledWhat(symbol, called);
    return [{ r, symbol, token, called, name: name && !isAddressy(name) ? name : null }];
  });
  const mine = read.flatMap((h) => knownAs(h.token, "mine", [h.symbol, h.called]));
  return read.map(({ r, symbol, token, called, name }, i): Holding => {
    const worthUsd = figure(r.value_usdg), paid = figure(r.cost_usdg), costUsd = paid !== null && paid > 0 ? paid : null;
    const costSure = costUsd !== null && r.cost_from_quote === false, old = !!r.price_stale, by = worthUsd !== null && costSure && !old ? worthUsd - costUsd! : null, floor = figure(r.stop_floor_bps), source = word(r.price_source);
    return {
      key: token ?? `${symbol}#${i}`, token, symbol, name,
      kind: isEnergyReserveToken(token) ? "thinking" : token && STOCKS.has(token) ? "stock" : "coin",
      worthUsd, costUsd, costSure, old, curve: source === "curve" ? true : source && TRADED.has(source) ? false : null, floorBps: floor !== null && floor > 0 ? floor : null,
      made: by === null ? null : { usd: Math.abs(by), pct: (by / costUsd!) * 100, way: Math.abs(by) < 0.005 ? "even" : by > 0 ? "more" : "less" },
      // A coin the books know by its address has a name nobody else can have.
      shared: DERIVED_ID.test(symbol.toUpperCase()) ? null : sharedWith([...TAKEN, ...mine], token, [symbol, called].filter((n) => n !== null), "sell"),
    };
  });
}

/** A ticker anybody can read for what it is. */
const PLAIN = /^\$?[a-z0-9._-]{1,32}$/i;
/**
 * The ends of its address, where the name alone does not say which coin it is: nobody named it, or its name has letters
 * that can pass for others. Two of those would be the same line twice. Null where the name is enough, or there is no address.
 */
export const endsOf = (h: Pick<Holding, "name" | "token">): string | null => (h.token && !(h.name && PLAIN.test(h.name)) ? `${h.token.slice(0, 6)}…${h.token.slice(-4)}` : null);

/** The dearest first, what is worth nothing last. Whoever stood somewhere stays there: a line does not move away under a finger. */
export function inOrder(all: readonly Holding[], before: readonly string[]): Holding[] {
  const at = new Map(before.map((k, i) => [k, i])), worth = (h: Holding) => h.worthUsd ?? -1;
  return [...all].sort((a, b) => { const p = at.get(a.key), q = at.get(b.key); return p !== undefined && q !== undefined ? p - q : p !== undefined ? -1 : q !== undefined ? 1 : worth(b) - worth(a); });
}

/** How many of each, for the one big sentence. What is kept for thinking is not a coin he trades. */
export const countOf = (all: readonly Holding[]) => ({ coins: all.filter((h) => h.kind === "coin").length, stocks: all.filter((h) => h.kind === "stock").length });
