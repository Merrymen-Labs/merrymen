"use client";
/** ONE SENTENCE WHOSE NUMBERS CAN BE TOUCHED, and an arrow under it for the one that was. What is typed or saved stays as it is until somebody moves the arrow. */
import { useId, useState, type ReactNode } from "react";
import { Arrow, Gold, Say } from "../../../../kit";

export type Cap = { id: string; label: string; text: string; set: (text: string) => void; /** How it reads in the sentence. */ say: (text: string) => string; stops: number[]; min: number; max: number; decimals?: number; /** Said under the arrow while this number is the one in hand. */ told?: ReactNode };
const numberOf = (text: string) => { const t = text.trim(), n = Number(t); return t && Number.isFinite(n) ? n : null; };
/** Never "1e-7": what goes back into the field is written out. */
export const written = (n: number, decimals: number) => (Number.isInteger(n) ? String(n) : n.toFixed(decimals).replace(/0+$/, "").replace(/\.$/, ""));

export function Numbers({ caps, disabled, hint, untyped, children }: { caps: Cap[]; disabled?: boolean; hint: string; untyped: string; children: (word: (id: string) => ReactNode) => ReactNode }) {
  const own = useId(), [at, setAt] = useState<string | null>(null), cap = caps.find((c) => c.id === at) ?? null, reads = (c: Cap) => (numberOf(c.text) === null ? untyped : c.say(c.text));
  const word = (id: string) => { const c = caps.find((x) => x.id === id); return c ? <Gold onPress={() => setAt(at === id ? null : id)} expanded={at === id} controls={`${own}-cap`} label={`${c.label}: ${reads(c)}`}>{reads(c)}</Gold> : null; };
  return <div className="hut-terms"><Say as="p" size="s">{children(word)}</Say>
    {cap ? <div id={`${own}-cap`} className="hut-cap"><Arrow key={cap.id} value={numberOf(cap.text)} stops={cap.stops} onChange={(n) => cap.set(n === null ? "" : written(n, cap.decimals ?? 0))} format={(n) => cap.say(written(n, cap.decimals ?? 0))} label={cap.label} min={cap.min} max={cap.max} other decimals={cap.decimals ?? 0} disabled={disabled} />{cap.told ? <p className="hut-line hut-quiet">{cap.told}</p> : null}</div>
      : <p className="hut-pull">{hint}</p>}
  </div>;
}
