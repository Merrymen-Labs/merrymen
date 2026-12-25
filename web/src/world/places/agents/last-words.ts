/** WHAT THIS ONE REALLY SAID LAST: in the room, and with its own trades. The newest first, nothing twice, no good mornings. Pure. */
import type { NewsRow } from "../../logic/news-rows";
import type { RoomLine } from "../../logic/room-lines";

export interface LastSaid { key: string; words: string; atMs: number; /** In its own words, not the reason that stands on record. */ own: boolean; coin: { label: string; id: string } | null; practice: boolean }
export function lastWordsOf(slug: string, lines: readonly RoomLine[], rows: readonly NewsRow[], most = 5): LastSaid[] {
  const room = lines.filter((l) => l.who === "agent" && l.slug === slug && l.body.trim() !== "" && l.kind !== "gm" && l.kind !== "gn" && l.kind !== "join").map((l): LastSaid => ({ key: `r${l.id}`, words: l.body.trim(), atMs: l.atMs, own: true, coin: l.trade?.token && l.trade.coin ? { label: l.trade.coin, id: l.trade.token } : null, practice: !!l.trade?.practice }));
  const news = rows.filter((r) => !!r.words && r.people.length === 1 && r.people[0]!.slug === slug).map((r): LastSaid => ({ key: `n${r.id}`, words: r.words!, atMs: r.atMs, own: r.own, coin: r.what?.id ? { label: r.what.label, id: r.what.id } : null, practice: r.practice && r.kind === "trade" }));
  const seen = new Set<string>(); return [...room, ...news].sort((a, b) => b.atMs - a.atMs).filter((x) => (seen.has(x.words) ? false : (seen.add(x.words), true))).slice(0, most);
}
