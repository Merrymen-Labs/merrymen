"use client";
/**
 * SOMEBODY ELSE COMES. Paper clouds burst up where the last one stood, and when they are blown away the next one is
 * there. Behind the clouds the body is fetched and dressed, so nobody ever sees a figure that is half another one.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useFrame } from "../../frame/frame";
import { play } from "../../kit";
import { dice, f1 } from "../../kit/hand";
import type { BodyWord } from "../../look";

const INK = "#120f12";
/** A cloud cut out with scissors: bumps of uneven size round a middle, 100 wide. */
export function cloud(seed: number): string {
  const n = 7 + Math.floor(dice(seed, 1) * 3), P: [number, number][] = []; let a = dice(seed, 2) * 0.6;
  for (let i = 0; i < n; i++) { const r = 34 + dice(seed, i + 10) * 9; P.push([50 + Math.cos(a) * r * 1.08, 50 + Math.sin(a) * r * 0.92]); a += (Math.PI * 2) / n + (dice(seed, i + 30) - 0.5) * 0.34; }
  let d = `M${f1(P[0]![0])} ${f1(P[0]![1])}`; for (let i = 1; i <= n; i++) { const [x0, y0] = P[i - 1]!, [x, y] = P[i % n]!, r = Math.hypot(x - x0, y - y0) * (0.54 + dice(seed, i + 50) * 0.1); d += `A${f1(r)} ${f1(r)} 0 0 1 ${f1(x)} ${f1(y)}`; } return `${d}Z`;
}
/** Where each cloud stands at its fullest, in body heights from the middle of the figure, how large, and when it comes. */
const PUFFS = [
  [0, 0.33, 0.68, 0], [-0.2, 0.18, 0.54, 20], [0.21, 0.2, 0.56, 10], [0, -0.02, 0.66, 0], [-0.24, -0.16, 0.5, 30], [0.24, -0.14, 0.52, 40], [0.01, -0.32, 0.6, 24], [-0.15, -0.42, 0.42, 60], [0.17, -0.44, 0.4, 70], [-0.3, 0.4, 0.36, 60], [0.31, 0.42, 0.38, 50],
] as const;
/** What flies out of it: stars and bits of leaf, as angles. */
const BITS = [[-150, 0.86, "#ffc93c"], [-118, 0.98, "#8edb5c"], [-84, 1.02, "#ffc93c"], [-56, 0.94, "#ff8a94"], [-24, 0.88, "#ffc93c"], [168, 0.8, "#8edb5c"], [16, 0.82, "#ff8a94"]] as const;
const STAR = "M12 1.5L15 8.6L22.6 9.3L16.9 14.3L18.6 21.8L12 17.8L5.4 21.8L7.1 14.3L1.4 9.3L9 8.6Z", LEAF = "M2 20C2 8 10 2 22 2C22 14 15 22 4 21Z";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)), frames = (n: number) => new Promise<void>((r) => { let k = n; const f = () => (k-- > 0 ? requestAnimationFrame(f) : r()); f(); setTimeout(r, 60 * n + 120); });
/** The body is fetched before it is needed, so the clouds never wait long. */
export const fetchBody = (body: BodyWord) => import("../../engine/cast").then((m) => m.bodyAhead(body)).then(() => {}, () => {});

/**
 * `poof(body, swap)` puts the clouds up, runs `swap` behind them and blows them away. It answers when the new one can be
 * seen. A second call while one is up only does its own swap: whoever taps fast is never made to wait.
 */
export function usePoof(): [(body: BodyWord, swap: () => void) => Promise<void>, ReactNode] {
  const { world, calm } = useFrame(), el = useRef<HTMLDivElement>(null), [on, setOn] = useState<{ n: number; x: number; y: number; u: number } | null>(null), up = useRef<Promise<void> | null>(null), n = useRef(0), alive = useRef(true), still = useRef(calm); still.current = calm;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const poof = useCallback(async (body: BodyWord, swap: () => void) => {
    const p = world.headAt("me", { x: 0, y: 0, in: false, unit: 0 });
    if (!p || !world.live) { swap(); return; }
    if (up.current) { await fetchBody(body); if (alive.current) swap(); return; }
    const run = (async () => {
      setOn({ n: ++n.current, x: p.x, y: p.y + p.unit * 0.39, u: p.unit }); await frames(1); const box = el.current; if (!box) { swap(); return; }
      const quiet = still.current, puffs = [...box.querySelectorAll<HTMLElement>("[data-puff]")], bits = [...box.querySelectorAll<HTMLElement>("[data-bit]")]; if (!quiet) play("paper");
      const at = (i: number, k: number, s: number, turn: number) => { const [x, y] = PUFFS[i]!; return `translate(${f1(x * p.unit * k)}px,${f1(-y * p.unit * k)}px) scale(${s}) rotate(${turn}deg)`; };
      const rise = puffs.map((e, i) => (quiet ? e.animate([{ transform: at(i, 1, 1, 0), opacity: 0 }, { transform: at(i, 1, 1, 0), opacity: 1 }], { duration: 130, fill: "both" }) : e.animate([{ transform: at(i, 0.25, 0.12, -40), opacity: 1 }, { transform: at(i, 1.1, 1.14, 6), opacity: 1, offset: 0.7 }, { transform: at(i, 1, 1, 0), opacity: 1 }], { duration: 230, delay: PUFFS[i]![3], easing: "cubic-bezier(.2,.9,.3,1)", fill: "both" })));
      const ready = fetchBody(body); await Promise.all([Promise.race([Promise.all(rise.map((a) => a.finished.catch(() => {}))), wait(420)]), Promise.race([ready, wait(6000)])]); if (!alive.current) return;
      swap(); await frames(4); if (!alive.current) return; if (!quiet) play("whoosh");
      const go = puffs.map((e, i) => (quiet ? e.animate([{ transform: at(i, 1, 1, 0), opacity: 1 }, { transform: at(i, 1, 1, 0), opacity: 0 }], { duration: 220, fill: "both" }) : e.animate([{ transform: at(i, 1, 1, 0) }, { transform: at(i, 1.32, 0.86, 14 * (i % 2 ? 1 : -1)), offset: 0.35 }, { transform: at(i, 1.9, 0, 50 * (i % 2 ? 1 : -1)) }], { duration: 430 + (i % 4) * 45, easing: "cubic-bezier(.3,.1,.5,1)", fill: "both" })));
      if (!quiet) bits.forEach((e, i) => { const [deg, r] = BITS[i]!, x = Math.cos((deg * Math.PI) / 180) * r * p.unit * 0.62, y = Math.sin((deg * Math.PI) / 180) * r * p.unit * 0.62; e.animate([{ transform: "translate(0,0) scale(.3)", opacity: 1 }, { transform: `translate(${f1(x)}px,${f1(y)}px) scale(1.1) rotate(${i % 2 ? 160 : -190}deg)`, opacity: 1, offset: 0.62 }, { transform: `translate(${f1(x * 1.16)}px,${f1(y * 1.1 + 40)}px) scale(.2) rotate(${i % 2 ? 260 : -300}deg)`, opacity: 1 }], { duration: 700, easing: "cubic-bezier(.15,.8,.4,1)", fill: "both" }); });
      void Promise.race([Promise.all(go.map((a) => a.finished.catch(() => {}))), wait(900)]).then(() => { if (alive.current) setOn(null); });
      await wait(quiet ? 120 : 150);
    })();
    up.current = run; try { await run; } finally { up.current = null; }
  }, [world]);
  const node = on ? <div className="fi-poof" key={on.n} ref={el} aria-hidden="true" style={{ transform: `translate(${f1(on.x)}px,${f1(on.y)}px)` }}>
    {PUFFS.map(([, , size], i) => <i key={i} data-puff="" style={{ width: on.u * size, height: on.u * size, margin: `${f1((-on.u * size) / 2)}px 0 0 ${f1((-on.u * size) / 2)}px`, opacity: 0 }}><svg viewBox="-3 -3 106 106"><path d={cloud(i + on.n * 13)} fill={i % 3 ? "#fff6e6" : "#f3e4f2"} stroke={INK} strokeWidth={300 / (on.u * size) + 0.4} strokeLinejoin="round" /><path d={`M${30 + (i % 3) * 4} 66C40 74 56 75 66 68`} fill="none" stroke="#cdb6d6" strokeWidth={3} strokeLinecap="round" /></svg></i>)}
    {BITS.map(([, , paint], i) => <b key={i} data-bit="" style={{ opacity: 0 }}><svg viewBox="-2 -2 28 28"><path d={i % 3 ? STAR : LEAF} fill={paint} stroke={INK} strokeWidth={2.6} strokeLinejoin="round" /></svg></b>)}
  </div> : null;
  return [poof, node];
}
