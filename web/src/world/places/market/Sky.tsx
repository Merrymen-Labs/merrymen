"use client";
/** THE EVENING OVER THE LIST: the first coins of it as lanterns, the stocks as kites, each with its name under it. Whatever can be touched up there is a row down here too. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useTouched } from "../../frame/frame";
import { InSky } from "../../frame/hill";
import type { Facts, Point } from "../../engine/api";
import { coinHref } from "../../logic/place";
import { useDrawn } from "./drawn";
import { hang } from "./hang";
import { Lantern } from "./lantern";

export type Thing = Facts["sky"]["things"][number] & { name: string };
/** How many the sky takes so that each still has room for its name: fewer where nobody knows a change and they hang in rows. */
export const SKY = { phone: 6, rows: 5, wide: 14 } as const;
/** A leap that is not over by now is not waited for. */
const LEAP_MS = 1500;

/** What stands beside the rope: "above: up", over which time, and both ends of it in one word. */
export type Above = { up: string; over: string; short: string; down: string };
/** `null` things: nothing new is known, so nothing up there moves. */
export function Sky({ things, lit, above }: { things: Thing[] | null; lit: boolean; above: Above | null }) {
  const { world, go, wide } = useFrame(), told = useRef<Thing[]>([]), going = useRef(false); if (things) told.current = things; const shown = told.current;
  useEffect(() => { if (things) world.data("sky", { lit, things: things.map(({ name, ...t }) => { void name; return t; }) }); }, [world, things, lit]);
  useEffect(() => () => world.hold(null), [world]);
  useTouched((id) => {
    if (!id || going.current || !shown.some((t) => t.id === id)) return; going.current = true;
    // Up they go for the string of it; the page opens when they have it, or without them.
    void Promise.race([world.catch(id).catch(() => {}), new Promise<void>((ok) => setTimeout(ok, LEAP_MS))]).then(() => { going.current = false; go(coinHref(id)); }); return true;
  });
  const is = useDrawn(shown[0]?.id ?? null), real = shown.some((t) => t.up !== null) && lit;
  if (is === "paper") return <Paper things={shown} lit={lit} above={real ? above : null} />;
  return <Over things={lit ? shown : NOBODY} above={real ? above : null} />;
}
const NOBODY: Thing[] = [];

/**
 * THE WORDS IN THE EVENING. Every name goes with its lantern and never hides behind the grass. What the rope means stands
 * where nothing else is: "above: up in the last hour", or where that has no room two small words at its end, up over it
 * and down under it.
 */
function Over({ things, above }: { things: Thing[]; above: Above | null }) {
  const box = useRef<HTMLDivElement>(null), { world, wide, w, h, wall, ground, edge } = useFrame();
  useEffect(() => {
    const el = box.current; if (!el) return; const tags = [...el.querySelectorAll<HTMLElement>("[data-tag]")], [long, up, down] = [...el.querySelectorAll<HTMLElement>("[data-rope]")], W = w - wall, half = wide ? 54 : 34, low = wide ? 82 : 54, p: Point = { x: 0, y: 0, in: false, unit: 0 }, set = new Map<HTMLElement, string>(); let planned = "";
    const at = (id: string) => { const a = world.headAt(id, p); return a?.in ? { x: a.x, y: a.y, unit: a.unit } : null; };
    const put = (e: HTMLElement, x: number, y: number, on: boolean) => { const s = on ? `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)` : ""; if (set.get(e) === s) return; set.set(e, s); e.style.transform = s; e.style.visibility = on ? "visible" : "hidden"; };
    const look = () => {
      const foot = wide ? h - ground - 8 : (edge.y || h) - 27, shut: number[][] = [];
      for (const e of tags) { const id = e.dataset.tag!, n = at(`name:${id}`), t = at(id), bw = e.offsetWidth, bh = e.offsetHeight; if (t) shut.push([t.x - half, t.y - half, t.x + half, t.y + low]); if (!n) { put(e, 0, 0, false); continue; } const x = Math.max(4, Math.min(W - bw - 4, n.x - bw / 2)), y = Math.min(foot - bh, n.y + 3); put(e, x, y, true); shut.push([x - 3, y - 2, x + bw + 3, y + bh + 2]); }
      if (!long || !up || !down) return; const line = at("line"), me = at("me"); if (!line) { for (const e of [long, up, down]) put(e, 0, 0, false); planned = ""; return; }
      // Planned anew only when something went somewhere else: they always sway a little.
      const key = [line.y, ...shut.flat()].map((n) => Math.round(n / 12)).join(); if (key === planned) return; planned = key;
      // The lamp and the rope of the frame, and whoever leans on the rail.
      shut.push([0, 0, wide ? 210 : 144, wide ? 160 : 106], [W - (wide ? 140 : 114), 0, W, wide ? 150 : 106]); if (me) shut.push([me.x - me.unit * 0.24, me.y - me.unit * 0.26, me.x + me.unit * 0.24, h]);
      const free = (x: number, y: number, bw: number, bh: number) => y + bh < foot && !shut.some((s) => x < s[2]! && x + bw > s[0]! && y < s[3]! && y + bh > s[1]!), find = (e: HTMLElement, y: number, back: boolean): [number, number] | null => { const bw = e.offsetWidth + 6, bh = e.offsetHeight, from = Math.max(wide ? 150 : 44, line.x + 6), to = W - bw - 10; for (let i = 0; from + i * 5 <= to; i++) { const x = back ? to - i * 5 : from + i * 5; if (free(x, y, bw, bh)) return [x, y]; } return null; };
      const over = find(long, line.y - long.offsetHeight - 5, false) ?? find(long, line.y + 7, false), a = over ? null : find(up, line.y - up.offsetHeight - 4, true), b = over ? null : find(down, line.y + 6, true); put(long, over?.[0] ?? 0, over?.[1] ?? 0, !!over); put(up, a?.[0] ?? 0, a?.[1] ?? 0, !!a); put(down, b?.[0] ?? 0, b?.[1] ?? 0, !!b);
    };
    look(); return world.each(look);
  }, [world, things, wide, w, h, wall, ground, edge, above]);
  return <div ref={box} className="mk-over mw-air" aria-hidden="true">{things.map((t) => <b key={t.id} data-tag={t.id} className="mk-tag">{t.name}</b>)}{above ? <><span data-rope>{above.up} <i>{above.over}</i></span><span data-rope>{above.short}</span><span data-rope>{above.down}</span></> : null}</div>;
}

/** The same sky, cut out by the page. */
function Paper({ things, lit, above }: { things: Thing[]; lit: boolean; above: Above | null }) {
  const { w, h, wall, ground, wide, edge } = useFrame(), W = w - wall - (wide ? 60 : 40), H = (wide ? h - ground : Math.max(220, edge.y || 290)) - 22, size = wide ? 62 : W < 320 ? 34 : 42;
  const { line, at } = useMemo(() => hang(things, { w: W, h: H, top: wide ? 150 : 104, name: wide ? 122 : 114, size }), [things, W, H, wide, size]), of = new Map(at.map((a) => [a.id, a]));
  return <InSky className="mk-paper">
    {line === null ? null : <svg className="mk-rope" style={{ top: line - 8 }} viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6C60 11 130 4 200 8S340 11 400 6" fill="none" stroke="#fff2dc" strokeWidth={2.4} strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>}
    {things.map((t) => { const p = of.get(t.id); return p ? <a key={t.id} href={coinHref(t.id)} tabIndex={-1} aria-hidden="true" className="mk-hung" style={{ left: p.x, top: p.y }}><Lantern seed={t.seed} kind={t.kind} size={size * [0.78, 0.9, 1.05][t.size - 1]!} light={lit ? t.light : 0} ink={2.6} /><span className="mk-tag mw-air">{t.name}</span></a> : null; })}
    {above && line !== null ? <><span className="mk-line mw-air" style={{ top: line - 21 }} aria-hidden="true">{above.short}</span><span className="mk-line mw-air" style={{ top: line + 5 }} aria-hidden="true">{above.down}</span></> : null}
  </InSky>;
}
