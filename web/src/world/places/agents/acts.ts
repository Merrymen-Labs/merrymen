/**
 * WHO WALKS IN ON THE PATH, AND WITH WHAT. A trade that happened is held up as a coin; words are said only when the agent
 * wrote them itself, and only thought when they are the reason on record. Who did nothing and said nothing does not walk
 * in. Practice comes only when nobody did anything real. Pure.
 */
import type { NewsPerson, NewsRow, PracticeFold } from "../../logic/news-rows";
import { UNNAMED } from "../../logic/shared-name";
import { breaths } from "./speak";

export interface Act {
  row: NewsRow; who: NewsPerson; /** What hangs over them, a breath at a time. */ breaths: string[]; /** Their own words: they are said, not thought. */ own: boolean;
  coin: { tag: string; seed: string } | null; practice: boolean;
}
export const flat = (rows: readonly (NewsRow | PracticeFold)[]): NewsRow[] => rows.flatMap((r) => (r.kind === "practice" ? r.rows : [r]));
/** The letters on the coin: "a coin called NVDA" is still NVDA, and one whose name we lack has none. */
export const tagOf = (label: string): string => (label === UNNAMED ? "?" : label.split(" ").at(-1)!);

export function actOf(row: NewsRow, most: number): Act | null {
  const who = row.people.length === 1 ? row.people[0]! : null; if (!who?.slug) return null;
  const coin = row.kind === "trade" && row.landed && row.what ? { tag: tagOf(row.what.label), seed: row.what.id ?? row.what.label } : null, all = row.words?.trim() ? breaths(row.words, most) : [];
  if (!coin && !all.length) return null;
  return { row, who, breaths: all, own: row.own, coin, practice: row.practice };
}
/** The newest first, one for each agent, at most `n`. What lies folded walks in only when nothing else can. */
export function actsOf(rows: readonly (NewsRow | PracticeFold)[], n: number, most: number): Act[] {
  const pick = (list: readonly NewsRow[]) => { const seen = new Set<string>(), out: Act[] = []; for (const r of list) { const a = actOf(r, most); if (!a || seen.has(a.who.slug)) continue; seen.add(a.who.slug); out.push(a); if (out.length === n) break; } return out; };
  const open = pick(rows.filter((r): r is NewsRow => r.kind !== "practice")); return open.length ? open : pick(flat(rows));
}
