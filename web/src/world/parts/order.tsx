"use client";
/**
 * THE ONE YES CARD, and the receipt of what came of it. Every order in the app goes through here.
 *
 * ── HOW TO USE IT ───────────────────────────────────────────────────────────
 *
 *   import { OrderCard, OrderReceipt } from "../../parts/order";
 *
 *   const { chat } = useOwner();
 *   // From a press, never from an address, an effect or a voice:
 *   chat.setProposal({ id: "buy",  args: { symbol: row.symbol, usdgAmount: 5,    address: row.id, name: row.name } });
 *   chat.setProposal({ id: "sell", args: { symbol: held.symbol, usdgAmount: 5.6, address: held.token, name: held.displaySymbol } });
 *
 *   // Where the question and its answer shall stand. Both draw nothing while there is nothing.
 *   <OrderCard />
 *   <OrderReceipt />            // or <OrderReceipt coin={row.symbol} /> where only this coin's order belongs
 *
 * `symbol` is the name the worker knows: a ticker, or for a holding its `symbol` from the books (not its display name).
 * `address` and `name` are only shown and checked, they are never sent. Leave `usdgAmount` out of a sale to start with all
 * of it. `quiet` is for the talk, which brings the card into view itself and says aloud what the server answered.
 *
 * The card asks in our own sentence (`commandFor(id).say`), says which coin the name means, what price was read and when,
 * and carries out a yes through `confirmWith`, which is the only thing that sends an order. It is deaf for a moment
 * whenever its words change, it runs out after two minutes, and it goes with the next message. Not now clears it.
 * The receipt follows the newest order to its end, and says as much when nobody knows how it ended.
 *
 * order-ask.tsx asks about money, order-seek.tsx looks a name up first, order-set.tsx changes a setting or goes somewhere,
 * order-told.tsx says what became of it, and order-facts.ts decides what is true of all of them.
 */
import { commandFor } from "@/lib/chat-commands";
import type { Proposal } from "@/terminal/chat-controller";
import { useOwner } from "../frame/frame";
import { Ask } from "./order-ask";
import { noteQuestion } from "./order-lib";
import { Seek } from "./order-seek";
import { Change, Place } from "./order-set";

export { OLD_AFTER_MS } from "./order-ask";
export { noteQuestion } from "./order-lib";
export { OrderLine, OrderReceipt } from "./order-told";

/** A question whose words change is another question: it is drawn anew, and deaf anew. */
const keyOf = (p: Proposal) => `${p.id}|${JSON.stringify(p.args)}`;

export function OrderCard({ quiet = false }: { quiet?: boolean }) {
  const { chat } = useOwner(), p = chat.proposal, cmd = p ? commandFor(p.id) : null; noteQuestion(p); if (!p || !cmd) return null;
  // A place that costs nothing and shows no secret needs no card. A change of settings that is only filled in does: it shows what would change.
  const Card = cmd.via === "snipe" ? Seek : cmd.via === "order" ? Ask : cmd.via === "navigate" && !cmd.weighty ? Place : Change;
  return <Card key={keyOf(p)} p={p} cmd={cmd} quiet={quiet} />;
}
