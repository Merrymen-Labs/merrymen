/**
 * WHAT WAS SAID YES TO, AND HAS NOT BEEN ANSWERED YET.
 *
 * What became of an order's placing is said by the page that sent it. One that is reloaded, closed, or thrown away by
 * the phone before the answer came can say nothing, and the next would find the question in the conversation and nothing
 * behind it. So the yes is written down as it goes out, and taken away by any answer. What is still there when a page
 * opens is looked for on the agent's key (useLeftYes.ts). Nothing is ever sent again from here.
 */
import { usd } from "@/lib/format";
import { ACT_ANSWER_MS } from "@/terminal/order-follow";

export interface Yes { side: "buy" | "sell"; amount: string; coin: string }

/** Every yes of this visit. When the answer to a placing is lost, no line says what was asked for, so it is looked up by its time. */
const yeses: { atMs: number; asked: Yes }[] = [];
export function noteYes(asked: Yes, atMs = Date.now()): void { yeses.push({ atMs, asked }); if (yeses.length > 24) yeses.shift(); }
export const yesBefore = (atMs: number | null) => (atMs === null ? null : yeses.findLast((y) => y.atMs <= atMs + 1000 && atMs - y.atMs < 5 * 60_000)?.asked ?? null);

/** `tab`: the window that sent it, which knows best what came of it. */
export interface Left { at: number; tab: string | null; asked: Yes | null }
const KEY = "merrymen.order.sent.", TAB = "merrymen.tab", DAY = 86_400_000;
const place = (owner: string | null) => KEY + (owner?.toLowerCase() ?? "self");
/** The same after a reload, another in every other window. */
export function thisTab(): string | null {
  try {
    let id = sessionStorage.getItem(TAB);
    if (!id) sessionStorage.setItem(TAB, (id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10)));
    return id;
  } catch { return null; }
}

function askedOf(order: Record<string, unknown>): Yes | null {
  const { side, symbol, usdgAmount } = order;
  return (side === "buy" || side === "sell") && typeof symbol === "string" && symbol && typeof usdgAmount === "number" && Number.isFinite(usdgAmount) ? { side, amount: usd(usdgAmount), coin: symbol } : null;
}
/** Written as the order goes out. The answer takes it away. A browser that keeps nothing places its orders all the same. */
export function leaveYes(owner: string | null, order: Record<string, unknown>, at = Date.now()): void {
  try { localStorage.setItem(place(owner), JSON.stringify({ at, tab: thisTab(), asked: askedOf(order) } satisfies Left)); } catch { /* the next page will not know of it */ }
}
export function forgetYes(owner: string | null): void { try { localStorage.removeItem(place(owner)); } catch { /* nothing was kept */ } }
export function leftYes(owner: string | null, now = Date.now()): Left | null {
  try {
    const l = JSON.parse(localStorage.getItem(place(owner)) ?? "null") as Partial<Left> | null;
    if (typeof l?.at !== "number" || !Number.isFinite(l.at)) return null;
    // After a day the trades have told it long ago.
    if (now - l.at > DAY) { forgetYes(owner); return null; }
    return { at: l.at, tab: typeof l.tab === "string" ? l.tab : null, asked: kept(l.asked) };
  } catch { return null; }
}
const kept = (a: Partial<Yes> | null | undefined): Yes | null => ((a?.side === "buy" || a?.side === "sell") && typeof a.amount === "string" && typeof a.coin === "string" ? { side: a.side, amount: a.amount, coin: a.coin } : null);

/** How long to leave it to the window that sent it: not at all where this is that window, opened again. A clock set back is not waited for. */
export const waitFor = (left: Left, tab: string | null, now = Date.now()): number => (left.tab !== null && left.tab === tab ? 0 : Math.min(Math.max(0, left.at + ACT_ANSWER_MS + 5_000 - now), ACT_ANSWER_MS + 5_000));
