"use client";
/**
 * WILLOW HOOPS, one to a step, and an arrow that goes through them. It goes through a hoop when that step is really
 * done and not a moment before; a step that did not work is a broken hoop, and the arrow waits there.
 */
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useCalm } from "./calm";
import { Bounce, f1, move, rest } from "./hand";
import { useSaid } from "./said";
import { play } from "./sound";
import { plain, there } from "./touch";

export type HoopState = "todo" | "now" | "done" | "failed";
const RING = 23, WILLOW: Record<HoopState, string> = { todo: "#8f7aad", now: "#d39b5f", done: "#ffc93c", failed: "#b48a5c" };
const arc = (d: string, c: string) => <><path d={d} stroke="#120f12" strokeWidth={9.4} /><path d={d} stroke={c} strokeWidth={4.6} /></>;
const Half = ({ state, front }: { state: HoopState; front?: boolean }) => <svg className={front ? "mw-hoop-f" : "mw-hoop-k"} viewBox="0 0 52 46" aria-hidden="true" focusable="false" fill="none" strokeLinecap="round" strokeLinejoin="round">
  {!front ? arc("M7 23C7 10 45 10 45 23", WILLOW[state]) : state === "failed" ? <>{arc("M7 23C7 28 11 31 17 32.4", WILLOW[state])}{arc("M45 23C45 27.5 42 30 37.5 31.4", WILLOW[state])}<path d="M17 32.4L22 29M17.5 32.5L21 37M37.5 31.4L32.5 28.5M37 31.6L34 36.5" stroke="#120f12" strokeWidth={3} /></> : <>{arc("M7 23C7 36 45 36 45 23", WILLOW[state])}<path d="M11.5 26.5L9 31.5M15.5 28.6L13.6 33.8M40.5 26.5L43 31.5M36.5 28.6L38.4 33.8" stroke="#120f12" strokeWidth={2} /></>}
</svg>;

export function Hoops({ steps, label }: { steps: { label: ReactNode; state: HoopState; note?: ReactNode }[]; label?: string }) {
  const said = useSaid(), calm = useCalm(), list = useRef<HTMLOListElement>(null), arrow = useRef<HTMLSpanElement>(null), y = useRef(new Bounce(0, 0, 11, 0.7)), was = useRef<number | null>(null);
  const over = steps.length > 0 && steps.every((s) => s.state === "done"), here = steps.findIndex((s) => s.state === "now" || s.state === "failed"), at = over ? steps.length : here;
  const paint = () => { if (arrow.current) arrow.current.style.transform = `translateY(${f1(y.current.x)}px)`; }, tick = useRef((dt: number) => { if (!arrow.current) return false; y.current.step(dt); paint(); return !y.current.still; });
  useLayoutEffect(() => {
    const el = list.current; if (!el) return;
    const read = (settled: boolean) => { const li = el.querySelectorAll<HTMLElement>(":scope>li"), one = li[Math.min(at, li.length - 1)]; if (!one) return; y.current.to = one.offsetTop + RING + (over ? 44 : -23); if (settled || calm || was.current === null || was.current < 0) { y.current.jump(); paint(); } else move(tick.current); };
    const moved = was.current !== at; read(!moved); if (moved && was.current !== null && at > was.current && !calm) play("whoosh"); was.current = at;
    if (typeof ResizeObserver === "undefined") return; const o = new ResizeObserver(() => read(y.current.still)); o.observe(el); return () => o.disconnect();
  }, [at, over, calm, steps.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = tick.current; return () => rest(t); }, []);
  const now = at >= 0 && at < steps.length ? steps[at]! : over ? steps[steps.length - 1]! : null;
  return <div className="mw-hoops" data-over={over ? "" : undefined}><ol ref={list} aria-label={label}>{steps.map((s, i) => <li key={i} className="mw-hoop" data-state={s.state} aria-current={i === here && s.state === "now" ? "step" : undefined}><Half state={s.state} /><Half state={s.state} front />
      <span className="mw-hoop-t"><span className="mw-hoop-l">{s.label}{s.state === "done" && <svg className="mw-hoop-d" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 13.5L9.6 19.5L20.5 5" fill="none" stroke="#120f12" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" /><path d="M4 13.5L9.6 19.5L20.5 5" fill="none" stroke="#8edb5c" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" /></svg>}<span className="mw-sr">, {said(s.state)}</span></span>{there(s.note) ? <span className="mw-hoop-n">{s.note}</span> : null}</span></li>)}</ol>
    <span ref={arrow} className="mw-hoop-a" data-hidden={at < 0 ? "" : undefined} data-bob={here >= 0 && steps[here]!.state === "now" ? "" : undefined} data-stuck={here >= 0 && steps[here]!.state === "failed" ? "" : undefined} aria-hidden="true"><svg viewBox="-14 -32 28 64" focusable="false" strokeLinejoin="round" strokeLinecap="round"><path d="M0 -25V17" stroke="#120f12" strokeWidth={7.6} /><path d="M0 -25V17" stroke="#c98f55" strokeWidth={3.2} /><path d="M-1.5 -11L-9.5 -18.5V-29.5L-1.5 -22Z" fill="#e8394a" stroke="#120f12" strokeWidth={2.8} /><path d="M1.5 -11L9.5 -18.5V-29.5L1.5 -22Z" fill="#fff6e6" stroke="#120f12" strokeWidth={2.8} /><path d="M0 30.5L-7.5 12L0 16.5L7.5 12Z" fill="#dfe6ee" stroke="#120f12" strokeWidth={2.8} /></svg></span>
    {over && <svg className="mw-hoops-g" viewBox="0 0 72 26" aria-hidden="true" focusable="false"><path d="M4 24C12 13 24 11 34 12C48 12 60 15 68 24Z" fill="#6b4296" stroke="#120f12" strokeWidth={3} strokeLinejoin="round" /><path d="M14 18L10 8M18 16L19 5M50 15L54 4M56 17L62 9M45 14L44 6" stroke="#120f12" strokeWidth={5} strokeLinecap="round" /><path d="M14 18L10 8M18 16L19 5M50 15L54 4M56 17L62 9M45 14L44 6" stroke="#8a56b8" strokeWidth={2.2} strokeLinecap="round" /></svg>}
    <p className="mw-sr" aria-live="polite">{now ? `${plain(now.label)}: ${said(now.state)}${now.state === "failed" && now.note ? `. ${plain(now.note)}` : ""}` : ""}</p>
  </div>;
}
