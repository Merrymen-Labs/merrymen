"use client";
/** THE EVENING OVER THE LIST: the first coins of it as lanterns, the stocks as kites, each with its name under it. Whatever can be touched up there is a row down here too. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useTouched } from "../../frame/frame";
import { FULL, InSky } from "../../frame/hill";
import type { Facts, Point } from "../../engine/api";
import { coinHref } from "../../logic/place";
import { addressOf } from "../../logic/shared-name";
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
/** `null` things: nothing new is known, so nothing up there moves. `top` is where the hill rests under it, as the page tells the hill. */
export function Sky({ things, lit, above, top = 290 }: { things: Thing[] | null; lit: boolean; above: Above | null; top?: number }) {
  const { world, go, wide } = useFrame(), told = useRef<Thing[]>([]), going = useRef(false); if (things) told.current = things; const shown = told.current;
  useEffect(() => { if (things) world.data("sky", { lit, things: things.map(({ name, ...t }) => { void name; return t; }) }); }, [world, things, lit]);
  useEffect(() => () => world.hold(null), [world]);
  useTouched((id) => {
    if (!id || going.current || !shown.some((t) => t.id === id)) return; going.current = true;
    // Up they go for the string of it; the page opens when they have it, or without them.
    void Promise.race([world.catch(id).catch(() => {}), new Promise<void>((ok) => setTimeout(ok, LEAP_MS))]).then(() => { going.current = false; const to = pageOf(id); if (to) go(to); }); return true;
  });
  const is = useDrawn(shown[0]?.id ?? null), real = shown.some((t) => t.up !== null) && lit;
  if (is === "paper") return <Paper things={shown} lit={lit} above={real ? above : null} top={top} />;
  return <Over things={lit ? shown : NOBODY} above={real ? above : null} top={top} />;
}
const NOBODY: Thing[] = [];
/** A lantern that only stands for "one more" (how many the scout read) can be caught, and has no page. */
const pageOf = (id: string) => (addressOf(id) ? coinHref(id) : null);

/**
 * THE WORDS IN THE EVENING. Every name goes with its lantern and never hides behind the grass. What the rope means stands
 * where nothing else is: "above: up in the last hour", or where that has no room two small words at its end, up over it
 * and down under it. It is looked for once everything hangs still, and stays there for as long as nothing gets over it.
 */
const STILL_MS = 420;
function Over({ things, above, top }: { things: Thing[]; above: Above | null; top: number }) {
  const box = useRef<HTMLDivElement>(null), { world, wide, w, h, wall, ground, edge } = useFrame();
  useEffect(() => {
    const el = box.current; if (!el) return; const tags = [...el.querySelectorAll<HTMLElement>("[data-tag]")], ropes = [...el.querySelectorAll<HTMLElement>("[data-rope]")], [long, up, down] = ropes, W = w - wall, p: Point = { x: 0, y: 0, in: false, unit: 0 }, set = new Map<HTMLElement, string>(); let seen = "";
    const at = (id: string) => { const a = world.headAt(id, p); return a?.in ? { x: a.x, y: a.y, unit: a.unit } : null; };
    const put = (e: HTMLElement, x: number, y: number) => { const s = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (set.get(e) !== s) { set.set(e, s); e.style.transform = s; } if (!e.dataset.on) e.dataset.on = ""; }, away = (e: HTMLElement) => { if (e.dataset.on !== undefined) delete e.dataset.on; };
    // Whatever has a place of its own: things and names while they hang, the lamp, the sign, and whoever leans on the rail.
    ropes.forEach(away); let shut: number[][] = [], said: { e: HTMLElement; x: number; dy: number; bw: number; bh: number }[] = [], was: number[] = [], since = 0, tried: number[] | null = null, wake: ReturnType<typeof setTimeout> | undefined;
    const free = (x: number, y: number, bw: number, bh: number, foot: number, near: number) => y > 0 && y + bh < foot && !shut.some((s) => x < s[2]! - near && x + bw > s[0]! + near && y < s[3]! - near && y + bh > s[1]! + near);
    const rope = (line: { x: number; y: number } | null, foot: number) => {
      if (!long || !up || !down) return; if (!line) { ropes.forEach(away); said = []; tried = null; return; }
      if (said.length) { if (said.every((r) => free(r.x, line.y + r.dy, r.bw, r.bh, foot, 11))) { for (const r of said) put(r.e, r.x, line.y + r.dy); return; } said.forEach((r) => away(r.e)); said = []; tried = null; }
      // A sway is no move.
      const now = [line.y, ...shut.flat()], t = performance.now(); if (now.length !== was.length || now.some((n, i) => Math.abs(n - was[i]!) > 12)) { was = now; since = t; } if (tried === was) return;
      if (t - since < STILL_MS) { clearTimeout(wake); wake = setTimeout(look, STILL_MS + 30); return; } tried = was;
      const find = (e: HTMLElement, dy: number, back: boolean, near: number) => { const bw = e.offsetWidth + 6, bh = e.offsetHeight, from = Math.max(wide ? 150 : 44, line.x + 6), to = W - bw - 10; for (let i = 0; from + i * 4 <= to; i++) { const x = back ? to - i * 4 : from + i * 4; if (free(x, line.y + dy, bw, bh, foot, near)) return { e, x, dy, bw, bh }; } return null; };
      for (const near of [0, 7]) { const one = find(long, -long.offsetHeight - 5, false, near) ?? find(long, 7, false, near); said = one ? [one] : [find(up, -up.offsetHeight - 4, true, near), find(down, 6, true, near)].flatMap((r) => r ?? []); if (said.length === 2 || one) break; }
      // "Up" without its "down" is a word that got lost.
      if (said.length === 1 && said[0]!.e !== long) said = [];
      for (const r of said) put(r.e, r.x, line.y + r.dy);
    };
    const half = wide ? 54 : 34, low = wide ? 82 : 54, way = new Map<HTMLElement, { x: number; y: number; t: number; since: number }>();
    /** On its way up, or to another place: faster than any wind sways it. Its name comes when it is there. Down by the grass it may only be waiting to be let go. */
    const flies = (e: HTMLElement, n: { x: number; y: number }, t: number, foot: number) => { const o = way.get(e); if (!o) { way.set(e, { x: n.x, y: n.y, t, since: t }); return true; } if (t - o.t >= 60) { if (Math.hypot(n.x - o.x, n.y - o.y) / (t - o.t) > 0.075) o.since = t; o.x = n.x; o.y = n.y; o.t = t; } return t - o.since < (n.y > foot - 34 ? 760 : 170); };
    function look() {
      // Under a hill that comes up the evening draws together, and there is no room for names any more.
      const rest = Math.max(FULL, Math.round((h * top) / 844)), part = rest / 290, clear = wide ? "1" : Math.max(0, Math.min(1, ((edge.y || rest) - rest + 78 * part) / (44 * part))).toFixed(2); if (clear !== seen) { seen = clear; el!.style.opacity = clear; } if (clear === "0.00") return;
      const foot = wide ? h - ground - 8 : (edge.y || h) - 27, t0 = performance.now(), corners = [[0, 0, wide ? 210 : 144, wide ? 160 : 106], [W - (wide ? 140 : 114), 0, W, wide ? 150 : 106]], names = [...corners]; let late = false; shut = [];
      for (const e of tags) { const id = e.dataset.tag!, n = at(`name:${id}`), t = at(id), bw = e.offsetWidth, bh = e.offsetHeight; if (t) shut.push([t.x - half, t.y - half, t.x + half, t.y + low]); if (!n) { away(e); way.delete(e); continue; } if (flies(e, n, t0, foot)) { late = true; away(e); continue; } const x = Math.max(4, Math.min(W - bw - 4, n.x - bw / 2)), y = Math.min(foot - bh, n.y + 3), near = e.dataset.on === undefined ? 5 : -2;
        // In a low window the grass pushes them all up to one height. A name that would run into another one, into the lamp or into the sign stays away, and so does one that would lie across its own lantern.
        if ((t && y < t.y + half * 0.4) || names.some((o) => x < o[2]! + near && x + bw > o[0]! - near && y < o[3]! && y + bh > o[1]!)) { away(e); continue; } names.push([x, y, x + bw, y + bh]); put(e, x, y); shut.push([x - 3, y - 2, x + bw + 3, y + bh + 2]); }
      const line = at("line"), me = at("me"); shut.push(...corners); if (me) shut.push([me.x - me.unit * 0.24, me.y - me.unit * 0.26, me.x + me.unit * 0.24, h]);
      if (late) { clearTimeout(wake); wake = setTimeout(look, 240); } rope(line, foot);
    }
    look(); const off = world.each(look); return () => { off(); clearTimeout(wake); };
  }, [world, things, wide, w, h, wall, ground, edge, above, top]);
  return <div ref={box} className="mk-over mw-air" aria-hidden="true">{things.map((t) => <b key={t.id} data-tag={t.id} className="mk-tag">{t.name}</b>)}{above ? <><span data-rope>{above.up} <i>{above.over}</i></span><span data-rope>{above.short}</span><span data-rope>{above.down}</span></> : null}</div>;
}

/** The same sky, cut out by the page. */
function Paper({ things, lit, above, top }: { things: Thing[]; lit: boolean; above: Above | null; top: number }) {
  // On a phone that lies on its side the hill leaves a strip of sky. There they hang between the lamp and the sign, and not under them.
  const { w, h, wall, ground, wide } = useFrame(), rest = Math.max(FULL, Math.round((h * top) / 844)), low = !wide && rest < 170, off = low ? 150 : wide ? 30 : 20, W = w - wall - (low ? off + 118 : off * 2), H = (wide ? h - ground : rest) - (low ? 18 : 22), size = wide ? 62 : low || W < 320 ? 34 : 42;
  const { line, at } = useMemo(() => hang(things, { w: W, h: H, top: wide ? 150 : low ? 4 : 104, name: !things.some((t) => t.name) ? 56 : wide ? 122 : low || W < 320 ? 92 : 114, size }), [things, W, H, wide, low, size]), of = new Map(at.map((a) => [a.id, a]));
  return <InSky className="mk-paper">
    {line === null ? null : <svg className="mk-rope" style={{ top: line - 8 }} viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6C60 11 130 4 200 8S340 11 400 6" fill="none" stroke="#fff2dc" strokeWidth={2.4} strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>}
    {things.map((t) => { const p = of.get(t.id), to = pageOf(t.id), it = <><Lantern seed={t.seed} kind={t.kind} size={size * [0.78, 0.9, 1.05][t.size - 1]!} light={lit ? t.light : 0} ink={2.6} /><span className="mk-tag mw-air">{t.name}</span></>, as = { className: "mk-hung", style: { left: off + (p?.x ?? 0), top: p?.y }, "aria-hidden": true } as const; return !p ? null : to ? <a key={t.id} href={to} tabIndex={-1} {...as}>{it}</a> : <span key={t.id} {...as}>{it}</span>; })}
    {above && line !== null ? <><span className="mk-line mw-air" style={{ top: line - 21 }} aria-hidden="true">{above.short}</span><span className="mk-line mw-air" style={{ top: line + 5 }} aria-hidden="true">{above.down}</span></> : null}
  </InSky>;
}
