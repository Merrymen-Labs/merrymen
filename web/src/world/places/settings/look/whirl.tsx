"use client";
/**
 * THE WHIRL AND THE THROW. When the die is thrown he turns so fast that his coat flies round him, and out of the whirl
 * steps somebody else: behind it the other body is fetched and dressed, so nobody ever sees half of one and half of
 * another. Whatever is chosen from the paper is thrown at him instead, and only when it lands is it his.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useFrame } from "../../../frame/frame";
import { play } from "../../../kit";
import { dice, f1, INK } from "../../../kit/hand";
import type { BodyWord, Look } from "../../../look";
import type { Turning } from "./turning";

/** The edges of the bands from the hem to the collar: how high they fly and how wide, on a sheet of 240 by 290. */
const EDGE = [[272, 40], [238, 76], [198, 100], [156, 104], [116, 88], [80, 64], [46, 38]] as const, FLAT = 0.25, SLANT = 7;
/** One band from edge `i` to the one above it, seen from the front: the near half of both rings. */
const band = (i: number): string => { const [y1, r1] = EDGE[i]!, [y2, r2] = EDGE[i + 1]!, m = (y1 + y2) / 2; return `M${120 - r1} ${y1 + SLANT}A${r1} ${f1(r1 * FLAT)} 0 0 0 ${120 + r1} ${y1 - SLANT}Q${120 + Math.max(r1, r2) + 9} ${m - SLANT} ${120 + r2} ${y2 - SLANT}A${r2} ${f1(r2 * FLAT)} 0 0 1 ${120 - r2} ${y2 + SLANT}Q${120 - Math.max(r1, r2) - 9} ${m + SLANT} ${120 - r1} ${y1 + SLANT}Z`; };
/** The streaks that run round on it. */
const run = (i: number, k: number): string => { const [y1, r1] = EDGE[i]!, [y2, r2] = EDGE[i + 1]!, r = r1 + (r2 - r1) * k, y = y1 + (y2 - y1) * k; return `M${f1(120 - r)} ${f1(y + SLANT)}A${f1(r)} ${f1(r * FLAT)} 0 0 0 ${f1(120 + r)} ${f1(y - SLANT)}`; };
const BANDS = [0, 1, 2, 3, 4, 5];
const paints = (l: Look) => [l.dyes.cloth, l.dyes.light, l.dyes.cloth, l.dyes.accent, l.dyes.cloth, l.dyes.hair];
/** Rags of what he had on fly off: where to, how far, which cloth. */
const RAGS = [[-160, 0.92, 0], [-128, 1.06, 3], [-88, 1.12, 1], [-52, 1.02, 2], [-20, 0.94, 3], [12, 0.8, 0], [168, 0.82, 2]] as const;
const RAG = ["M4 9L21 3L27 15L12 25L3 20Z", "M3 6L25 4L20 14L26 24L6 22Z", "M14 2L27 13L15 27L2 14Z"];

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)), over = (a: Animation) => a.finished.then(() => {}, () => {});
const frames = (n: number) => new Promise<void>((r) => { let k = n; const f = () => (k-- > 0 ? requestAnimationFrame(f) : r()); f(); setTimeout(r, 60 * n + 120); });
/** Fetched before it is needed, so that the whirl never has to wait long. */
export const fetchBody = (body: BodyWord) => import("../../../engine/cast").then((m) => m.theBody(body)).then(() => {}, () => {});

export type Whirl = (from: Look, to: Look, swap: () => void) => Promise<void>;
/** `whirl(from, to, swap)` answers when the new one can be seen. A second one while it turns only makes its own change: whoever taps fast is never made to wait. */
export function useWhirl(turning: Turning): [Whirl, ReactNode] {
  const { world, calm } = useFrame(), box = useRef<HTMLDivElement>(null), [on, setOn] = useState<{ n: number; x: number; foot: number; u: number; was: Look; look: Look } | null>(null), up = useRef(false), n = useRef(0), alive = useRef(true), quiet = useRef(calm); quiet.current = calm;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const whirl = useCallback<Whirl>(async (from, to, swap) => {
    const p = world.headAt("me", { x: 0, y: 0, in: false, unit: 0 }), other = from.body !== to.body;
    if (!p || !p.in || !world.live || quiet.current) { if (other) await fetchBody(to.body); if (alive.current) swap(); return; }
    if (up.current) { await fetchBody(to.body); if (alive.current) { setOn((o) => (o ? { ...o, look: to } : o)); swap(); } return; }
    up.current = true;
    try {
      setOn({ n: ++n.current, x: p.x, foot: p.y + p.unit * 0.92, u: p.unit, was: from, look: from }); turning.go(turning.x + Math.PI * 3.4, 0.5); play("whoosh"); await frames(1); const el = box.current; if (!el) { swap(); return; }
      const all = el.querySelector<SVGGElement>("[data-all]")!, bands = [...el.querySelectorAll<SVGGElement>("[data-band]")], rags = [...el.querySelectorAll<HTMLElement>("[data-rag]")];
      const rise = all.animate([{ transform: "scale(.42,.03)" }, { transform: "scale(.8,.5)", offset: 0.4 }, { transform: "scale(1.09,1.07)", offset: 0.8 }, { transform: "scale(1,1)" }], { duration: 250, easing: "cubic-bezier(.3,.1,.3,1)", fill: "both" });
      const ready = fetchBody(to.body); await Promise.all([Promise.race([over(rise), wait(420)]), Promise.race([ready, wait(6000)])]); if (!alive.current) return;
      setOn((o) => (o ? { ...o, look: to } : o)); swap(); await Promise.all([frames(4), wait(110)]); if (!alive.current) return;
      if (other) turning.zero(); else turning.go(0, 0.42); play("cloth");
      const off = bands.map((b, i) => { const side = i % 2 ? 1 : -1; return b.animate([{ transform: "none" }, { transform: `translate(${side * 16}px,${-6 - i * 3}px) scale(1.1,.9)`, offset: 0.28 }, { transform: `translate(${side * (70 + i * 9)}px,${-30 - i * 12}px) rotate(${side * (18 + i * 5)}deg) scale(.04)` }], { duration: 330 + i * 16, easing: "cubic-bezier(.35,0,.75,1)", fill: "both" }); });
      rags.forEach((r, i) => { const [deg, far] = RAGS[i]!, a = (deg * Math.PI) / 180, x = Math.cos(a) * far * p.unit * 0.62, y = Math.sin(a) * far * p.unit * 0.56; r.animate([{ transform: "translate(0,0) scale(.3)", opacity: 1 }, { transform: `translate(${f1(x)}px,${f1(y)}px) scale(1.15) rotate(${i % 2 ? 210 : -170}deg)`, opacity: 1, offset: 0.55, easing: "ease-in" }, { transform: `translate(${f1(x * 1.16)}px,${f1(y + p.unit * 0.5)}px) scale(.5) rotate(${i % 2 ? 330 : -300}deg)`, opacity: 1 }], { duration: 640 + i * 24, easing: "cubic-bezier(.1,.7,.4,1)", fill: "both" }); });
      if (other) { turning.go(-0.8, 0.14); setTimeout(() => { if (alive.current) turning.go(0, 0.46); }, 150); }
      void Promise.race([Promise.all(off.map(over)), wait(900)]).then(() => wait(330)).then(() => { if (alive.current && !up.current) setOn(null); }); await wait(170);
    } finally { up.current = false; }
  }, [world, turning]);
  const H = on ? on.u * 1.2 : 0, W = (H * 240) / 290, now = on ? paints(on.look) : [], old = on ? paints(on.was) : [];
  const node = on ? <div className="s-whirl" key={on.n} ref={box} aria-hidden="true" style={{ transform: `translate(${f1(on.x)}px,${f1(on.foot)}px)` }}>
    <svg viewBox="0 0 240 290" width={W} height={H} style={{ left: -W / 2, top: -H }}><g data-all="" style={{ transformOrigin: "120px 280px" }}>
      {BANDS.map((i) => <g key={i} data-band="" style={{ transformOrigin: `120px ${EDGE[i]![0] - 20}px` }}><g className="s-wob" style={{ animationDelay: `${-i * 47}ms` }}>
        <path d={band(i)} fill={now[i]} stroke={INK} strokeWidth={5} strokeLinejoin="round" /><path className="s-run" d={run(i, 0.34)} stroke="#fff6e6" opacity={0.55} strokeWidth={5} /><path className="s-run s-run-2" d={run(i, 0.7)} stroke={INK} opacity={0.42} strokeWidth={4} />
      </g></g>)}</g></svg>
    {RAGS.map(([, , c], i) => <b key={i} data-rag="" style={{ opacity: 0, top: -on.u * 0.52 }}><svg viewBox="0 0 30 30" width={26} height={26}><path d={RAG[i % 3]} fill={old[c]} stroke={INK} strokeWidth={3} strokeLinejoin="round" /></svg></b>)}
  </div> : null;
  return [whirl, node];
}

/** The picture of what was tapped flies from the paper to him and bursts. Answers when it has landed; at once where nothing moves. */
export async function throwAt(air: HTMLElement | null, from: Element | null, to: { x: number; y: number } | null, paint: string, still: boolean): Promise<void> {
  const art = from?.querySelector("svg,img"); if (!air || !art || !to || still || typeof air.animate !== "function") return; const a = art.getBoundingClientRect(), b = air.getBoundingClientRect(), x = a.left + a.width / 2 - b.left, y = a.top + a.height / 2 - b.top, dx = to.x - x, dy = to.y - y, size = Math.min(56, a.width);
  const el = document.createElement("div"); el.className = "s-thrown"; const copy = art.cloneNode(true) as HTMLElement; copy.setAttribute("width", String(size)); copy.setAttribute("height", String(size)); copy.style.width = copy.style.height = `${size}px`; el.append(copy); el.style.left = `${x - size / 2}px`; el.style.top = `${y - size / 2}px`; air.append(el); play("leaf");
  await over(el.animate([{ transform: "translate(0,0) rotate(0deg) scale(1)" }, { transform: `translate(${f1(dx * 0.46)}px,${f1(Math.min(dy, 0) * 0.8 - 44)}px) rotate(190deg) scale(1.2)`, offset: 0.55, easing: "cubic-bezier(.5,0,.9,.6)" }, { transform: `translate(${f1(dx)}px,${f1(dy)}px) rotate(380deg) scale(.5)` }], { duration: 330, easing: "cubic-bezier(.1,.6,.5,1)" })); el.remove(); if (!air.isConnected) return;
  const s = document.createElement("div"), seed = Math.round(x + y); s.className = "s-splat"; s.style.left = `${to.x}px`; s.style.top = `${to.y}px`;
  for (let i = 0; i < 7; i++) { const drop = document.createElement("i"), big = `${f1(7 + dice(seed, i) * 8)}px`; drop.style.background = paint; drop.style.width = drop.style.height = big; s.append(drop); } air.append(s); play("stamp", 0.5);
  void Promise.all([...s.children].map((e, i) => { const q = (i / 7) * Math.PI * 2 + dice(seed, i + 9), r = 26 + dice(seed, i + 20) * 30; return over((e as HTMLElement).animate([{ transform: "translate(0,0) scale(1.4)" }, { transform: `translate(${f1(Math.cos(q) * r)}px,${f1(Math.sin(q) * r)}px) scale(0)` }], { duration: 300 + i * 18, easing: "cubic-bezier(.1,.7,.4,1)", fill: "forwards" })); })).then(() => s.remove());
}
