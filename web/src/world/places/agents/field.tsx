"use client";
/**
 * THE MOWN FIELD: a flag for each ranked agent, as far from the chalk line as its return. The names of the reader's own and
 * of the first three hang over their flags, and so does the one whose row is being looked at. The figures stand beside
 * their chalk lines. All of it is in the table too. The yard uses the same field: it says itself what hangs over its flags,
 * what a touch on them does, and how its scale is written.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Point } from "../../engine/api";
import { useFrame } from "../../frame/frame";
import { Touch, cx } from "../../kit/touch";
import type { Strip } from "../../logic/board-rows";
import { agentHref } from "../../logic/place";
import type { Look } from "../../look";
import { useWords } from "../../words";
import { inkOf } from "./ink";
import { layLabels, layMarks, stepOf } from "./places-of-labels";
import { AGENTS } from "./words";

/** Somebody on the field: how far from the chalk, in hundredths of a percent, and who comes first where names would lie on each other. */
export type Flag = Omit<Strip["flags"][number], "x">;
export type Tag = { words: string; label: string; onPress: () => void };
const percent = (m: number) => `${m > 0 ? "+" : m < 0 ? "−" : ""}${Math.abs(m)}%`;
export function Field({ flags, look, near, tag, mark = percent }: { flags: readonly Flag[]; look: (slug: string) => Look; /** Whose row is under the finger. */ near: string | null; tag?: (slug: string) => Tag; mark?: (percent: number) => string }) {
  const say = useWords("agents", AGENTS), { world, w, h, wall, ground, wide, edge } = useFrame(), box = useRef<HTMLDivElement>(null), [marks, setMarks] = useState<number[]>([]);
  const named = useMemo(() => { const first = (f: Flag) => (f.slug === near ? -2 : f.mine ? -1 : f.place); return flags.filter((f) => f.label || f.slug === near).sort((a, b) => first(a) - first(b)); }, [flags, near]);
  const facts = useMemo(() => flags.map((f) => ({ id: f.slug, look: look(f.slug), ret: f.bps / 10_000 })), [flags, look]);
  useEffect(() => { world.data("flags", facts); }, [world, facts]);
  useLayoutEffect(() => {
    const b = box.current; if (!b) return; const p: Point = { x: 0, y: 0, in: false, unit: 0 }, W = w - wall; let step: number | null = null;
    const put = () => {
      const H = wide ? h - ground : edge.y || h, at = (id: string) => { const q = world.headAt(id, p); return q && q.x > -40 && q.x < W + 40 ? { x: q.x, y: q.y } : null; };
      step ??= stepOf((k) => !!world.headAt(`mark:${k}`, p)); const tags = [...b.querySelectorAll<HTMLElement>("[data-flag]")];
      const laid = new Map(layLabels(tags.flatMap((e) => { const q = at(e.dataset.flag!); return q ? [{ id: e.dataset.flag!, x: q.x, y: q.y, w: e.offsetWidth }] : []; }), { line: wide ? 33 : 25, left: 6, right: W - 6, top: wide ? 150 : 104 }).map((l) => [l.id, l]));
      for (const e of tags) { const l = laid.get(e.dataset.flag!), q = at(e.dataset.flag!); e.style.visibility = l ? "visible" : "hidden"; if (l && q) { e.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px) translate(-50%,-100%)`; e.style.setProperty("--up", `${l.up}px`); e.style.setProperty("--off", `${(q.x - l.x).toFixed(1)}px`); } }
      if (step !== null) { const all = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].flatMap((k) => { const v = Math.round(k * step! * 10) / 10, q = at(`mark:${v}`); return q && q.x > 0 && q.x < W - (wide ? 62 : 40) ? [{ at: v, x: q.x }] : []; }), some = layMarks(all, wide ? 90 : 62), key = some.join(); setMarks((m) => (m.join() === key ? m : some)); }
      for (const e of b.querySelectorAll<HTMLElement>("[data-mark]")) { const q = at(`mark:${e.dataset.mark}`); e.style.visibility = q ? "visible" : "hidden"; if (q) e.style.transform = `translate(${(q.x + (wide ? 9 : 5)).toFixed(1)}px,${(wide ? Math.min(H - 8, q.y + 30) : q.y - 25).toFixed(1)}px) translate(0,-100%)`; }
    };
    put(); return world.each(put);
  }, [world, w, h, wall, ground, wide, edge, named, marks]);
  return <div ref={box} className="ag-field" data-near={(near !== null && flags.some((f) => f.slug === near)) || undefined}>
    {marks.map((m) => <span key={m} data-mark={m} className={cx("ag-mark", m === 0 && "ag-mark-0")} aria-hidden="true">{mark(m)}</span>)}
    {named.map((f) => { const own = tag?.(f.slug); return <span key={f.slug} data-flag={f.slug} className="ag-flag" data-mine={f.mine || undefined} data-it={f.slug === near || undefined} style={{ "--ink-of": inkOf(look(f.slug)) } as CSSProperties}>
      {own ? <Touch onPress={own.onPress} label={own.label}><b>{own.words}</b></Touch> : <Touch href={agentHref(f.slug)} label={say("flagOf", { place: f.place, name: f.name })}><b>{f.place}</b> <span>{f.mine ? say("you") : f.name}</span></Touch>}
    </span>; })}
  </div>;
}
