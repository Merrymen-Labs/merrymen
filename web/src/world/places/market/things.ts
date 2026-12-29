/** WHAT OF A LIST HANGS IN THE EVENING: how far up is how much it changed, how large is the money that was traded, how bright is who bought. */
import type { AnyRow, Span } from "../../logic/market-rows";
import { heaps } from "./figures";
import type { Light } from "./lantern";
import type { Thing } from "./Sky";

/** In per cent. Null: nobody told us. */
export const upOf = (r: AnyRow, over: Span): number | null => (r.kind === "stock" ? r.today : r.spans[over].change);

export function thingsOf(rows: readonly AnyRow[], over: Span, holds: (id: string) => unknown, noName: string): Thing[] {
  const size = heaps(rows.map((r) => (r.kind === "launch" ? r.trades : r.spans[over].traded)), 2), light = heaps(rows.map((r) => (r.kind === "launch" ? r.addresses : r.spans[over].buyers)), 1);
  return rows.map((r, i) => {
    const up = upOf(r, over);
    return { id: r.id, name: r.label ?? noName, tag: r.label ?? "", seed: r.id, kind: r.kind === "stock" ? "stock" : "coin", up: up === null ? null : up / 100, size: size[i]! as 1 | 2 | 3, light: (r.kind === "stock" ? 2 : light[i]!) as Light, mine: !!holds(r.id) };
  });
}
