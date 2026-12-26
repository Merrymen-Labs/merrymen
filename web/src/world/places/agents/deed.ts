/**
 * WHAT SOMEBODY DID, IN THE READER'S OWN ORDER. "Wren bought PEPE" is one line for every verb, never a name, a verb and a
 * coin put side by side: in Japanese the coin comes before the verb, and in Turkish the verb changes what stands before it.
 */
import type { ReactNode } from "react";
import { comma } from "../../logic/line";
import type { NewsRow, PracticeFold } from "../../logic/news-rows";
import type { Say } from "../../words";
import type { AGENTS } from "./words";

type Words = Say<typeof AGENTS>;
/** The logic's verbs, which are English, and the end of the two lines that say them. */
const LINE = {
  bought: "Bought", sold: "Sold", held: "Held", "is buying": "Buying", "is selling": "Selling", "is holding": "Holding",
  "tried to buy": "TriedBuy", "tried to sell": "TriedSell", "meant to hold": "TriedHold", "would buy": "WouldBuy", "would sell": "WouldSell", "would hold": "WouldHold",
  "is waiting on": "Waiting", "is still waiting on": "StillWaiting", "are waiting on": "AllWaiting", "wrote about": "Wrote",
  "is waiting": "Waits", wrote: "Writes", "put spare cash away": "Put", "took spare cash back": "Took",
} as const;
const lineOf = (verb: string) => LINE[verb as keyof typeof LINE] ?? null;

/** "Wren bought PEPE", in pieces, for a page that draws the names in gold. */
export function deedWith(say: Words, verb: string, who: ReactNode, what: ReactNode | null): ReactNode[] {
  const line = lineOf(verb); if (!line) return [who, ` ${verb}`, ...(what ? [" ", what] : [])];
  return say.with(`d${line}`, { who, what: what ?? "" });
}
/** "Bought PEPE", where everybody knows who. */
export function bareWith(say: Words, verb: string, what: ReactNode | null): ReactNode[] {
  const line = lineOf(verb); if (!line) { const bare = verb.replace(/^is /, ""); return [`${bare[0]!.toUpperCase()}${bare.slice(1)}`, ...(what ? [" ", what] : [])]; }
  return say.with(line === "AllWaiting" ? "oWaiting" : `o${line}`, { what: what ?? "" });
}
/** The same behind a name, on a small tag: "bought PEPE". A word that begins with the coin stays as the coin is written. */
export function tagged(say: Words, row: Pick<NewsRow, "verb">, coin: string | null): string {
  const line = lineOf(row.verb); if (!line) return coin ? `${row.verb} ${coin}` : row.verb;
  const key = line === "AllWaiting" ? "oWaiting" as const : `o${line}` as const, all = say(key, { what: coin ?? "" }).trim();
  return say(key).startsWith("{") ? all : `${all[0]!.toLowerCase()}${all.slice(1)}`;
}
/** "Practice: Tuck, Ash and 2 more, 6 buys" */
export function foldSaid(say: Words, { names, more, buys, sales, tries }: PracticeFold["told"]): string {
  const who = more ? say("foldMore", { names: names.join(comma()), n: more }) : names.length > 1 ? `${names.slice(0, -1).join(comma())} ${say("and")} ${names.at(-1)}` : names[0]!;
  const some = (n: number, one: "foldBuy" | "foldSale" | "foldTry", many: "foldBuys" | "foldSales" | "foldTries") => (n > 0 ? [say(n === 1 ? one : many, { n })] : []);
  return say("fold", { all: [who, ...some(buys, "foldBuy", "foldBuys"), ...some(sales, "foldSale", "foldSales"), ...some(tries, "foldTry", "foldTries")].join(comma()) });
}
