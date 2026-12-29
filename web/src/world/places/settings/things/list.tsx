"use client";
/** HIS LIST: a basket with a tag for each name. What is not in it lies above and hops in at a touch. */
import { useMemo, useState } from "react";
import { Art, Basket, Gold, Quill } from "../../../kit";
import { Touch } from "../../../kit/touch";
import { useTent } from "../form";
import { list } from "../figures";

const MOST = 10;
export function List() {
  const { form, busy, say } = useTent(), inIt = form.activeSymbols, coins = useMemo(() => new Set(form.activeTokens.map((c) => c.symbol)), [form.activeTokens]), unsigned = new Set(form.unsellable), [q, setQ] = useState("");
  const free = useMemo(() => [...new Set([...form.activeTokens.map((c) => c.symbol), ...form.view.knownSymbols])].filter((s) => !inIt.includes(s)), [form.activeTokens, form.view.knownSymbols, inIt]), hits = free.filter((s) => s.toLowerCase().includes(q.trim().toLowerCase())), full = inIt.length >= MOST;
  return <div className="s-basket"><Basket items={inIt.map((s) => ({ id: s, label: <span translate="no">{s}</span>, art: <Art name={coins.has(s) ? "coin" : "dollar"} size={22} />, note: unsigned.has(s) ? say("basket_unsigned") : undefined }))} onTake={(s) => form.toggleSymbol(s)} max={MOST} empty={say("basket_empty")} label={say("basket_f")} busy={busy} />
    {full ? <p className="s-means">{say("basket_full")}</p> : <><p className="s-means">{say("basket_put")}</p>{free.length > 12 && <Quill quiet short value={q} onChange={setQ} label={say("basket_find")} max={20} autoComplete="off" onSend={() => { if (hits.length === 1) { form.toggleSymbol(hits[0]!); setQ(""); } }} />}
      <ul className="s-tags">{hits.map((s) => <li key={s}><Touch className="s-tag" onPress={() => { form.toggleSymbol(s); setQ(""); }} disabled={busy} label={say("basket_add1", { name: s })} sound="leaf"><span translate="no">{s}</span></Touch></li>)}</ul></>}
    {form.unsellable.length > 0 && <p className="s-means s-guard">{say.with("basket_hole", { names: list(form.unsellable, say), v: <Gold small href="/grant">{say("basket_sign")}</Gold> })}</p>}
  </div>;
}
