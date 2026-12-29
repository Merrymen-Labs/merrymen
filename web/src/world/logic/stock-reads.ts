/**
 * THE STOCKS' PRICES AND THEIR DAY, READ ONLY WHILE SOMEBODY CAN SEE THEM.
 *
 * The list of every stock with its multiplier and its quote is three hundred kilobytes, and the change of the day is one
 * chart for each of some twenty stocks. A visitor who opens Home on a phone paid for all of it, twice as much as the
 * whole picture weighs, and saw none of it. So the market's clock goes on as it is, and these two reads wait until a page
 * is open on which a stock's price or its day stands. Unread stays unread (null), never a guess.
 */
import type { LiveToken } from "@/terminal/live";
import { loadSessionChanges, loadTokenQuotes, type TokenQuote } from "@/terminal/quotes";
import type { Here } from "./place";

const NONE: ReadonlyMap<string, TokenQuote> = new Map();

/** The whole market; what an agent did and holds; what mine holds, wants and did; and the talk, where an order is asked. */
export function showsStocks({ place, page }: Pick<Here, "place" | "page">): boolean {
  return place === "market" || (place === "agents" && (page === "now" || page === "agent")) || (place === "home" && ["talk", "holdings", "trades", "trade", "wants"].includes(page));
}

export type StockReads = ReturnType<typeof stockReads>;
export function stockReads(read: { quotes(): Promise<ReadonlyMap<string, TokenQuote>>; changes(tokens: LiveToken[]): Promise<ReadonlyMap<string, number>> } = { quotes: loadTokenQuotes, changes: loadSessionChanges }) {
  let seen = false, waiting: (() => void)[] = [];
  return {
    /** Tells whether such a page is open. True when one has just been opened: then the prices are due at once, not at the next pass. */
    look(now: boolean): boolean { const begins = now && !seen; seen = now; if (now) { const all = waiting; waiting = []; for (const go of all) go(); } return begins; },
    quotes: (): Promise<ReadonlyMap<string, TokenQuote>> => (seen ? read.quotes() : Promise.resolve(NONE)),
    /** Asked for while nobody looks, it waits: the clock asks once and gets its answer when somebody does. */
    changes: async (tokens: LiveToken[]): Promise<ReadonlyMap<string, number>> => { if (!seen) await new Promise<void>((go) => waiting.push(go)); return read.changes(tokens); },
  };
}
