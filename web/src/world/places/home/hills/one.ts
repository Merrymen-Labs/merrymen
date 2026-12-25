/** ONE TRADE: what it cost and what came back, where that is proven, and whether a picture may be made of it. Pure. */
import { canOfferPnlCard, pnlCardName, type SwapRow } from "@/terminal/swaps";
import type { OwnerTrade } from "../../../logic/owner-feed";
import type { Way } from "./holding";

export interface Stacks { costUsd: number; gotUsd: number; byUsd: number; way: Way }
/** Null: not a sale, or nobody can prove what it made or lost. */
export function stacksOf(t: OwnerTrade): Stacks | null {
  if (t.op !== "trade" || t.side !== "sell" || t.outcome !== "landed" || !t.realizedVouched || t.cashUsdg === null || t.realizedUsdg === null) return null;
  const costUsd = t.cashUsdg - t.realizedUsdg; if (!(costUsd >= 0.005) || t.cashUsdg < 0) return null;
  return { costUsd, gotUsd: t.cashUsdg, byUsd: Math.abs(t.realizedUsdg), way: Math.abs(t.realizedUsdg) < 0.005 ? "even" : t.realizedUsdg > 0 ? "more" : "less" };
}

/** The name on the picture, or null where none may be made: the same test the old screen makes, and the server makes it again. */
export function pictureName(t: OwnerTrade): string | null {
  const row: SwapRow = { id: t.key ?? "", tradeId: t.id, fillCashUsdg: t.cashUsdg, op: t.op === "energy" ? "other" : t.op, side: t.side, status: t.outcome === "landed" ? "filled" : "refused", symbol: t.symbol, displayName: t.name, at: null, paper: t.outcome === "paper", sizeUsdg: t.sizeUsdg, realizedBps: null, realizedUsd: t.realizedVouched ? t.realizedUsdg : null, reason: null, why: null };
  return canOfferPnlCard(row) ? pnlCardName(row) : null;
}

/** Two heaps of one kind of coin, true to scale: the higher one is `tall`. Up to `both` they are alike. */
export function heightsOf(s: Pick<Stacks, "costUsd" | "gotUsd">, tall: number): { cost: number; got: number; both: number } {
  const most = Math.max(s.costUsd, s.gotUsd), cost = (s.costUsd / most) * tall, got = (s.gotUsd / most) * tall; return { cost, got, both: Math.min(cost, got) };
}
/** From one height to another as coins of one thickness: the last is only as thick as what is left. */
export function coinsBetween(from: number, to: number, thick: number): { at: number; h: number }[] {
  const out: { at: number; h: number }[] = []; for (let at = from; at < to - 0.05; at += thick) out.push({ at, h: Math.min(thick, to - at) }); return out;
}
