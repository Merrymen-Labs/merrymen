/**
 * WHAT THE YES CARD KNOWS ABOUT THE THING IT ASKS FOR, and what became of an order. Pure.
 *
 * An order carries a name and no address, so the card says which coin that name means here: by its address, with the
 * price and the pool that were read, and whether anything else has the same name. What was not read is null, never zero.
 */
import { DERIVED_ID } from "@merrymen/thesis";
import type { CommandArg } from "@/lib/chat-commands";
import type { OrderReceipt } from "@/lib/order-state";
import type { ChatMessage } from "@/terminal/account";
import type { Market } from "../logic/market-rows";
import { addressOf, calledWhat, nameKey, sharedWith, type SharedWith } from "../logic/shared-name";

export type Side = "buy" | "sell";
export type Args = Record<string, CommandArg>;

/** One thing the agent holds, as its own books have it. */
export interface Held {
  token: string | null;
  /** The name the worker knows it by. */
  symbol: string;
  /** The name its maker chose. */
  called: string | null;
  worthUsd: number | null;
  priceUsd: number | null;
  /** Where that price came from: "curve" is a launch that can only be sold whole. */
  source: string | null;
  /** The price behind the worth is an old one. */
  old: boolean;
}

const figure = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);
const word = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : null);

/** The holdings of the owner's feed. Null: not read, which is not the same as none. */
export function heldIn(body: unknown): Held[] | null {
  const rows = (body as { positions?: unknown } | null | undefined)?.positions;
  if (!Array.isArray(rows)) return null;
  return (rows as (Record<string, unknown> | null)[]).flatMap((r) => {
    const symbol = word(r?.symbol);
    return r && symbol ? [{ token: addressOf(r.token), symbol, called: word(r.display_symbol), worthUsd: figure(r.value_usdg), priceUsd: figure(r.price_usd), source: word(r.price_source), old: !!r.price_stale }] : [];
  });
}

export interface Thing {
  /** Its address in small letters. Null: only a name, or more than one thing has it. */
  id: string | null;
  /** The name as the order will say it. */
  symbol: string;
  /** Its name for a person. */
  called: string;
  what: "stock" | "coin" | "launch" | "held" | null;
  priceUsd: number | null;
  /** When that price was read. Null: nobody says. */
  priceAtMs: number | null;
  /** Dollars in a real pool. Never the figure of a launch curve, which nobody can sell into. */
  poolUsd: number | null;
  /** Still on its launch curve, so it is sold whole or not at all. Null: nobody can tell from here. */
  curve: boolean | null;
  held: Held | null;
  shared: SharedWith | null;
}

/** Where a price that is not a launch curve's comes from. */
const REAL_PRICE = new Set(["chainlink", "pool", "v4", "sampled", "broker"]);
const upper = (s: string) => s.toUpperCase();
/** A typed name without the dollar sign people put before it. */
export const askedName = (args: Args) => String(args.symbol ?? args.query ?? "").trim().replace(/^\$/, "");

export function thingOf({ args, side, market, held, coinsAtMs }: { args: Args; side: Side; market: Market; held: readonly Held[]; coinsAtMs: number | null }): Thing {
  const symbol = askedName(args), derived = DERIVED_ID.test(upper(symbol)), key = nameKey(symbol);
  const own = held.find((h) => upper(h.symbol) === upper(symbol)) ?? null;
  // Which one thing the name means here: the one the caller named, the one they hold, or the only one that has it.
  const known = [...new Set([
    ...market.names.filter((n) => (derived ? n.id.endsWith(symbol.slice(1).toLowerCase()) : n.key === key)).map((n) => n.id),
    ...held.flatMap((h) => (h.token && (h === own || (!derived && nameKey(h.called) === key)) ? [h.token] : [])),
  ])];
  const id = addressOf(args.address) ?? addressOf(symbol) ?? (side === "sell" ? own?.token ?? null : null) ?? (known.length === 1 ? known[0]! : null);
  const mine = (id ? held.find((h) => h.token === id) : null) ?? (side === "sell" ? own : null);

  const stock = id ? market.stocks.rows.find((r) => r.id === id) : undefined, coin = id ? market.trending.rows.find((r) => r.id === id) : undefined, launch = id ? market.fresh.rows.find((r) => r.id === id) : undefined;
  const listed = stock ?? coin ?? launch, name = word(args.name) ?? mine?.called ?? listed?.name ?? null;
  const at = (list: Market["trending"] | Market["fresh"]) => (list.state.kind === "old" ? list.state.atMs : coinsAtMs);
  const curve = listed && listed.kind !== "stock" ? listed.onCurve : listed || (mine?.source && REAL_PRICE.has(mine.source)) ? false : mine?.source === "curve" ? true : null;
  const priceUsd = listed?.priceUsd ?? mine?.priceUsd ?? null;

  return {
    id, symbol, called: derived ? calledWhat(symbol, name) ?? symbol : symbol,
    what: listed?.kind ?? (mine ? "held" : null),
    priceUsd,
    priceAtMs: listed?.priceUsd == null ? null : stock ? stock.priceAtMs : at(coin ? market.trending : market.fresh),
    poolUsd: listed && listed.kind !== "stock" && !listed.onCurve ? listed.poolUsd : null,
    curve, held: mine,
    // A coin the books know by its address has a name nobody else can have.
    shared: derived ? null : sharedWith(market.names, id, [symbol, word(args.name)].filter((n) => n !== null), side),
  };
}

/** The one thing of theirs that a person means by a name the worker does not know it by. Null: none, or more than one. */
export function meantByCalled(args: Args, held: readonly Held[]): Held | null {
  const symbol = askedName(args), key = nameKey(symbol); if (held.some((h) => upper(h.symbol) === upper(symbol))) return null;
  const all = held.filter((h) => nameKey(h.called) === key); return key && all.length === 1 ? all[0]! : null;
}

export const cents = (n: number) => Math.floor(n * 100 + 1e-6) / 100;
/** All of it: a little more is asked for than it is worth now, because the worker sells what is there and a price moves meanwhile. */
export const wholeOf = (worthUsd: number) => Math.ceil(worthUsd * 110 - 1e-6) / 100;
/** The most one order from here may be. 0 in the server's answer is "no limit", null is "not read". */
export const within = (amount: number, ceiling: number | null) => (ceiling !== null && ceiling > 0 ? Math.min(amount, cents(ceiling)) : amount);

/** A sentence and what comes after it. A dot inside $5.00 ends nothing. */
export function firstOf(sentence: string): [string, string] {
  const m = /^(.+?[.!?])\s+(\S[\s\S]*)$/.exec(sentence); return m ? [m[1]!, m[2]!] : [sentence, ""];
}

// ── what became of an order ────────────────────────────────────────────────

export interface Story {
  id: string;
  /** What was asked, taken from our own sentence. Null when that line is gone. */
  asked: { side: Side; amount: string; coin: string } | null;
  /** The line that said it was placed. */
  placed: ChatMessage | null;
  /** The line it ended with. Null: nobody has said yet. */
  end: { text: string; receipt: OrderReceipt | null; atMs: number | null } | null;
}

/** "a buy of PEPE for $5.00", as `placed()` in lib/chat-commands.ts writes it. */
export function askedIn(text: string): Story["asked"] {
  const energy = /— a buy of up to (\S+) of (\S+), kept as energy/.exec(text); if (energy) return { side: "buy", amount: energy[1]!, coin: energy[2]! };
  const buy = /— a buy of (\S+) for (\S+?)\.(?:\s|$)/.exec(text); if (buy) return { side: "buy", amount: buy[2]!, coin: buy[1]! };
  const sell = /— a sell of (\S+) of (\S+) —/.exec(text); return sell ? { side: "sell", amount: sell[1]!, coin: sell[2]! } : null;
}

/** Every order of the conversation, oldest first. An order has a line when it was placed and another when it ended. */
export function storiesIn(messages: readonly ChatMessage[]): Story[] {
  const all = new Map<string, Story>();
  for (const m of messages) {
    if (m.role !== "agent" || !m.order) continue;
    const { id, receipt } = m.order, had = all.get(id);
    if (!had) { all.set(id, receipt ? { id, asked: null, placed: null, end: { text: m.text, receipt, atMs: m.at } } : { id, asked: askedIn(m.text), placed: m, end: null }); continue; }
    had.end = { text: m.text, receipt: receipt ?? null, atMs: m.at };
  }
  return [...all.values()];
}
