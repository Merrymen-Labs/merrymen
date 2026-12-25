/**
 * WHAT THE YES CARD KNOWS ABOUT THE THING IT ASKS FOR, and what became of an order. Pure.
 *
 * An order carries a name, and on Robinhood Chain the address of the coin its owner saw on this card: the worker does not
 * trade another one of that name. So the card says which coin it is by that address, with the price and the pool that were
 * read, and whether anything else has the same name. What was not read is null, never zero.
 */
import { DERIVED_ID } from "@merrymen/thesis";
import type { CommandArg } from "@/lib/chat-commands";
import type { OrderReceipt } from "@/lib/order-state";
import type { ChatMessage } from "@/terminal/account";
import { orderAnswer, unansweredLine } from "@/terminal/order-follow";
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
  /** What the lists or its maker call it, whole. */
  name: string | null;
  what: "stock" | "coin" | "launch" | "held" | null;
  priceUsd: number | null;
  /** When that price was read. Null: nobody says. */
  priceAtMs: number | null;
  /** Dollars in a real pool. Never the figure of a launch curve, which nobody can sell into. */
  poolUsd: number | null;
  /** Still on its launch curve, so it is sold whole or not at all. Null: nobody can tell from here. */
  curve: boolean | null;
  /** A stock whose trading is halted. Null: not read. */
  halted: boolean | null;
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
    id, symbol, called: derived ? calledWhat(symbol, name) ?? symbol : symbol, name,
    what: listed?.kind ?? (mine ? "held" : null),
    priceUsd,
    priceAtMs: listed?.priceUsd == null ? null : stock ? stock.priceAtMs : at(coin ? market.trending : market.fresh),
    poolUsd: listed && listed.kind !== "stock" && !listed.onCurve ? listed.poolUsd : null,
    curve, halted: stock?.halted ?? null, held: mine,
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

/**
 * How much a sale asks for, or null when nobody can say yet. "All of it" asks for a little more than it is worth, once: a
 * price that moves while the card is read changes nothing until it has eaten that up. A coin on its curve goes whole
 * whatever is asked for, so without a price any amount asks for all of it.
 */
export function saleOf({ amount, worth, whole, curve, ceiling }: { amount: number | null; worth: number | null; whole: boolean; curve: boolean | null; ceiling: number | null }): number | null {
  const all = worth !== null && worth > 0 ? wholeOf(worth) : curve === true ? 1 : null; if (amount === null) return all === null ? null : within(all, ceiling);
  if (worth !== null && worth > 0 && (whole ? amount < worth * 1.02 : amount >= worth - 0.005 && amount < worth * 1.02)) return within(Math.max(all!, cents(amount)), ceiling);
  return within(cents(amount), ceiling);
}

/** A sentence and what comes after it. A dot inside $5.00 ends nothing. */
export function firstOf(sentence: string): [string, string] {
  const m = /^(.+?[.!?])\s+(\S[\s\S]*)$/.exec(sentence); return m ? [m[1]!, m[2]!] : [sentence, ""];
}
const BIGGEST = 74;
/** What is asked in big letters, and what is read under it. A first sentence too long for that is cut where it takes a breath. */
export function asTitle(sentence: string): [string, string] {
  const [head, rest] = firstOf(sentence); if (head.length <= BIGGEST) return [head, rest];
  const m = /^(.+?)(?::| —)\s+(\S[\s\S]*)$/.exec(head); if (!m || m[1]!.length > BIGGEST) return [head, rest];
  return [`${m[1]}.`, `${m[2]![0]!.toUpperCase()}${m[2]!.slice(1)}${rest ? ` ${rest}` : ""}`];
}

/** The registry's sentence written as a page writes: whole dollars without cents, and a new sentence where it has a dash. Nothing else of it changes. */
export const asWritten = (sentence: string): string => sentence.replace(/(\$[\d,]*\d)\.00(?!\d)/g, "$1").replace(/ [—–] (\p{L})/gu, (_, first: string) => `. ${first.toUpperCase()}`);

/** What the registry says of every sale, because it cannot know which coin is still on its launch curve. */
export const ON_A_CURVE = ", and if it is a coin on a bonding curve I have to sell the whole position — I'll tell you which happened";
/** The same without what this card has read to be otherwise. A sale of a whole holding is told by the card itself. */
export function saleRest(rest: string, whole: boolean): string {
  const at = rest.indexOf(ON_A_CURVE); if (at < 0) return rest;
  return whole ? rest.slice(at + ON_A_CURVE.length).replace(/^\.\s*/, "") : rest.slice(0, at) + rest.slice(at + ON_A_CURVE.length);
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

/** The words of an order that nobody can say of whether it was placed: logic/confirmWith.ts, held together by a test. */
export const NOT_KNOWN_PLACED = "I couldn't confirm that order reached my key";
/** Its place among the orders. It never had a number. */
export const lostId = (m: ChatMessage) => `lost:${m.id}`, isLost = (id: string) => id.startsWith("lost:");

const SAID = { running: unansweredLine({ state: "running" }), waits: unansweredLine({ state: "queued" }), nothing: unansweredLine(null), expired: orderAnswer({ state: "expired" }), closed: orderAnswer({ state: "done" }) };
/** Asked for twice within a minute it is one order, and saying so ends nothing (logic/confirmWith.ts). */
export const SAME_AGAIN = ["That exact order is already queued", "I already had that one queued"] as const;
/** Only the newest lines are kept, so the end of an order can be there without its beginning. */
const isEnd = (text: string) => /^(?:📝|🏹|✅|🧱|↩️|🤔|⏳)/u.test(text) || Object.values(SAID).includes(text.trim());

/** Every yes of this visit. When the answer to a placing is lost, no line says what was asked for, so it is looked up by its time. */
const yeses: { atMs: number; asked: NonNullable<Story["asked"]> }[] = [];
export function noteYes(asked: NonNullable<Story["asked"]>, atMs = Date.now()): void { yeses.push({ atMs, asked }); if (yeses.length > 24) yeses.shift(); }
const yesBefore = (atMs: number | null) => (atMs === null ? null : yeses.findLast((y) => y.atMs <= atMs + 1000 && atMs - y.atMs < 5 * 60_000)?.asked ?? null);

/** Every order of the conversation, oldest first. An order has a line when it was placed and another when it ended. */
export function storiesIn(messages: readonly ChatMessage[]): Story[] {
  const all = new Map<string, Story>();
  for (const m of messages) {
    if (m.role !== "agent") continue;
    if (!m.order) { if (m.text.startsWith(NOT_KNOWN_PLACED)) all.set(lostId(m), { id: lostId(m), asked: yesBefore(m.at), placed: m, end: { text: m.text, receipt: null, atMs: m.at } }); continue; }
    const { id, receipt } = m.order, had = all.get(id);
    if (!had) { all.set(id, receipt || isEnd(m.text) ? { id, asked: null, placed: null, end: { text: m.text, receipt: receipt ?? null, atMs: m.at } } : { id, asked: askedIn(m.text) ?? yesBefore(m.at), placed: m, end: null }); continue; }
    if (receipt || !SAME_AGAIN.some((t) => m.text.includes(t))) had.end = { text: m.text, receipt: receipt ?? null, atMs: m.at };
  }
  return [...all.values()];
}

/**
 * How an order ended, as far as anybody said. `unknown` is never a failure and never a success: `lost` is an order whose
 * placing was never answered, `running` one the worker has and is silent about, `waits` one nobody has picked up yet.
 */
export type Ending =
  | { is: "open" }
  | { is: "filled" | "refused" | "failed" | "expired"; receipt: OrderReceipt | null }
  | { is: "practice"; rule: string | null }
  | { is: "sent" }
  | { is: "unknown"; how: "lost" | "running" | "waits" | "silent" };

/** Whoever follows an order gives up long before this (terminal/order-follow.ts). One that is still open then is one nobody asks about any more. */
export const LONG_GONE_MS = 20 * 60_000;
export function endingOf({ id, placed, end }: Pick<Story, "id" | "placed" | "end">, nowMs: number): Ending {
  if (!end) return placed?.at != null && nowMs - placed.at > LONG_GONE_MS ? { is: "unknown", how: "silent" } : { is: "open" }; if (end.receipt) return { is: end.receipt.status, receipt: end.receipt };
  const text = end.text.trim(), rule = /\(([a-z0-9]+(?:-[a-z0-9]+)*)\)\. Your money did not move\.$/.exec(text)?.[1] ?? null;
  // Two endings have no receipt by design (worker/src/order-receipt.ts): only pretended, and sent but not settled yet.
  if (text.startsWith("📝")) return { is: "practice", rule }; if (text.startsWith("🏹")) return { is: "sent" };
  if (text === SAID.expired) return { is: "expired", receipt: null };
  return { is: "unknown", how: isLost(id) ? "lost" : text === SAID.running ? "running" : text === SAID.waits ? "waits" : "silent" };
}
/** Is this order still under way, as far as anybody knows? The server takes one at a time. */
export const isUnderWay = (story: Story | undefined, nowMs: number): boolean => !!story && endingOf(story, nowMs).is === "open";

/**
 * What the worker's own line says beyond its receipt (sayTradeOutcome in worker/src/index.ts, heldReply in
 * worker/src/exec-backoff.ts): that a sale took everything, that an order was dropped before it reached the chain,
 * and after how many minutes asking again can help.
 */
export function besides(text: string): { all: "more" | "less" | null; dropped: boolean; again: number | null } {
  const minutes = Number(/, retry after (\d+)m\b/.exec(text)?.[1]);
  return { all: text.includes("(all of it — MORE than") ? "more" : text.includes("(that was all of it — less than") ? "less" : null, dropped: / was dropped before it reached the chain\./.test(text), again: Number.isFinite(minutes) && minutes > 0 ? minutes : null };
}
/** What the worker said, without the little picture in front of it and the name of a rule behind it. */
export const plainEnd = (text: string) => text.replace(/^\P{L}+/u, "").replace(/\s*\([a-z0-9]+(?:-[a-z0-9]+)*\)\.?$/, "").replace(/^./u, (c) => c.toUpperCase()).trim();
