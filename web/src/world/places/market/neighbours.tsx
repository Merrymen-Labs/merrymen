"use client";
/** THE LIST STAYS BESIDE A COIN: on a wide window the ones around it hang over its page, and each is one touch away. */
import { Touch } from "../../kit/touch";
import type { AnyRow } from "../../logic/market-rows";
import { coinHref } from "../../logic/place";
import type { CoinWords } from "./facts";
import { change } from "./figures";
import { Lantern } from "./lantern";
import { around } from "./trail";

const MOST = 6;
export function Neighbours({ id, others, rowOf, say }: { id: string; others: readonly string[]; rowOf: (id: string) => AnyRow | undefined; say: CoinWords }) {
  const all = around(id, others).ids.flatMap((x) => rowOf(x) ?? []), i = all.findIndex((r) => r.id === id), from = Math.max(0, Math.min(i < 0 ? 0 : i - 2, all.length - MOST)), some = all.slice(from, from + MOST); if (some.length < 2) return null;
  return <nav className="mk-near" aria-label={say("near")}>{some.map((r, k) => {
    const up = r.kind === "stock" ? r.today : r.spans.h24.change, name = r.kind === "stock" ? r.symbol : r.label ?? say("noName");
    return <Touch key={r.id} href={coinHref(r.id)} current={r.id === id} label={up === null ? name : `${name}, ${change(up)}`} style={{ "--hang": `${[22, 8, 30, 14, 26, 10][(from + k) % 6]}px` } as React.CSSProperties}><Lantern seed={r.id} kind={r.kind === "stock" ? "stock" : "coin"} size={r.id === id ? 40 : 32} light={r.id === id ? 3 : 1} /><b>{name}</b></Touch>;
  })}</nav>;
}
