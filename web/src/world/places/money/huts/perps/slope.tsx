"use client";
/**
 * ONE OPEN TRADE AS LAND. The agent stands on it where the price is now. To the right it gets better; to the left it
 * gets worse, down to the edge where the land breaks off and the trade is taken away. Whoever pulls the little one
 * along sees what another price would do. That is a picture and nothing else: it asks for nothing and sends nothing.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Face } from "../../../../kit";
import { useCalm } from "../../../../kit/calm";
import { Bounce, clamp, dice, f1, INK, move, rest, seedOf, tear, useSize } from "../../../../kit/hand";
import { play } from "../../../../kit/sound";
import { buzz } from "../../../../kit/touch";
import { amount } from "../../../../logic/amount";
import { useWords } from "../../../../words";
import { price } from "../figures";
import { PERPS } from "../words";
import { groundOf, TALL, type Ground } from "./ground";
import { Signpost } from "./marks";
import { ifAt, landOf, type If, type Trade } from "./trade";

/** How long another price is looked at before everything goes back to what is. */
const LINGER = 5000;

export function Slope({ trade: t, slug, look }: { trade: Trade; slug: string | null; look?: unknown }) {
  const say = useWords("perps", PERPS), calm = useCalm(), hint = useId(), [box, { w }] = useSize<HTMLDivElement>(), seed = seedOf(t.market) % 40;
  const land = useMemo(() => landOf(t), [t.up, t.times, t.began, t.now, t.stop, t.gone]), g = useMemo(() => (w ? groundOf(land, w, seed) : null), [land.edge, land.steep, w, seed]);
  const [asked, setAsked] = useState<number | null>(null), rests = land.now, stands = asked ?? rests, at = asked === null ? null : land.price(asked), what: If | null = at === null ? null : ifAt(t, at);
  useEffect(() => { setAsked(null); }, [t.market]);
  useEffect(() => { if (asked === null) return; const back = setTimeout(() => setAsked(null), LINGER); return () => clearTimeout(back); }, [asked]);
  // Over a mark: it can be felt, and heard by whoever wants sound.
  const was = useRef<If["ends"]>(null); useEffect(() => { const ends = what?.ends ?? null; if (ends === was.current) return; was.current = ends; if (ends) { play(ends === "gone" ? "thud" : "knock"); buzz(ends === "gone" ? 24 : 9); } }, [what?.ends]);

  // ── the little one on its stick ──
  const pup = useRef<HTMLDivElement>(null), tag = useRef<HTMLDivElement>(null), body = useRef(new Bounce(stands ?? 0.5, stands ?? 0.5, 13, 0.5));
  useLayoutEffect(() => {
    const b = body.current; if (!g || stands === null) return; b.to = stands;
    const put = () => {
      const p = pup.current, l = tag.current, s = b.x, on = g.at(Math.max(s, land.edge ?? -1)), over = land.edge !== null && s < land.edge ? (land.edge - s) / land.edge : 0, hop = Math.min(15, Math.abs(b.v) * 9) * (1 - over);
      const x = s * w, y = on.y + over * 74 - hop; if (p) p.style.transform = `translate(${f1(x)}px,${f1(y)}px) rotate(${f1(on.lean * 0.35 - over * 34 + clamp(b.v * 7, -13, 13))}deg)`;
      if (l) { const lw = l.offsetWidth, left = x > w / 2, lx = clamp(left ? x - 36 - lw : x + 36, 6, Math.max(6, w - lw - 6)); l.style.transform = `translate(${f1(lx)}px,${f1(clamp(y - 96, 9, TALL - 74))}px)`; l.dataset.side = left ? "r" : "l"; }
    };
    if (calm || !box.current?.isConnected) { b.jump(stands); put(); return; }
    const tick = (dt: number) => { b.step(dt); put(); const on = !(Math.abs(b.v) < 0.004 && Math.abs(b.to - b.x) < 0.0006); if (!on) { b.jump(); put(); } return on; };
    put(); move(tick); return () => rest(tick);
  }, [g, stands, calm, w, land.edge, box, what?.ends, what?.worth, t.worth]);

  // ── a finger, a mouse, the arrow keys ──
  const drag = useRef<{ id: number; x: number; on: boolean } | null>(null), can = rests !== null && w > 0;
  const to = (x: number) => { const r = box.current?.getBoundingClientRect(); if (r?.width) setAsked(clamp((x - r.left) / r.width, 0.02, 0.98)); };
  const hands = !can ? {} : {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => { if (e.button) return; drag.current = { id: e.pointerId, x: e.clientX, on: false }; },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => { const d = drag.current; if (!d || d.id !== e.pointerId) return; if (!d.on) { if (Math.abs(e.clientX - d.x) < 6) return; d.on = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ } } to(e.clientX); },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => { const d = drag.current; drag.current = null; if (d && d.id === e.pointerId) to(e.clientX); },
    onPointerCancel: () => { const d = drag.current; drag.current = null; if (d?.on) setAsked(null); },
    // While it is pulled along, the hill does not come with the finger.
    onTouchMove: (e: React.TouchEvent) => { if (drag.current?.on) e.stopPropagation(); },
  };
  const step = (e: React.KeyboardEvent) => { const by = { ArrowLeft: -0.02, ArrowDown: -0.02, ArrowRight: 0.02, ArrowUp: 0.02, PageDown: -0.1, PageUp: 0.1 }[e.key]; if (e.key === "Escape" && asked !== null) { e.preventDefault(); e.stopPropagation(); setAsked(null); return; } if (e.key === "Home" || e.key === "End") { e.preventDefault(); setAsked(e.key === "Home" ? 0.04 : 0.97); return; } if (by === undefined) return; e.preventDefault(); setAsked(clamp((asked ?? rests ?? 0.5) + by, 0.02, 0.98)); };

  const p = at === null ? "" : price(at), told = what === null ? null : what.ends === "gone" ? say("toldGone", { price: p }) : what.ends === "stop" ? (what.worth === null ? say("toldStopBare", { price: p }) : say("toldStop", { price: p, worth: amount(what.worth) })) : what.worth === null ? say("toldBare", { price: p }) : say("told", { price: p, worth: amount(what.worth) });
  const small = what === null ? say("now") : what.ends === "stop" ? say("whatStop", { price: price(t.stop) }) : say("what", { coin: t.coin, price: p }), big = what === null ? (t.worth === null ? null : amount(t.worth)) : what.ends === "gone" ? say("whatGone") : what.worth === null ? null : amount(what.worth);
  return <div className="hut-slope-box">
    <div ref={box} className="hut-slope" style={{ height: TALL }} data-what={what ? what.ends ?? "open" : undefined} {...hands}>
      {g && <Land g={g} land={land} seed={seed} />}
      <Marks g={g} trade={t} land={land} />
      {rests !== null && <>
        <div ref={pup} className="hut-pup" role="slider" tabIndex={can ? 0 : -1} aria-label={say("pullLabel", { coin: t.coin })} aria-describedby={hint} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((stands ?? 0) * 100)} aria-valuetext={told ?? `${say("coinNow", { coin: t.coin, price: price(t.now) })}. ${t.worth === null ? "" : amount(t.worth)}`} onKeyDown={can ? step : undefined} onBlur={() => setAsked(null)}>
          <span className="hut-pup-in"><svg viewBox="0 0 10 24" className="hut-pup-stick" aria-hidden="true"><path d="M5 0V23" stroke={INK} strokeWidth={7} strokeLinecap="round" /><path d="M5 0V22.4" stroke="#d9a05c" strokeWidth={3} strokeLinecap="round" /></svg><Face slug={slug} look={look} size={50} /></span>
        </div>
        <div ref={tag} className="hut-tag hut-tag-now" data-what={what ? "" : undefined} aria-hidden="true"><i>{small}</i>{big !== null && <b>{big}</b>}</div>
      </>}
    </div>
    <p id={hint} className="hut-pull">{can ? say("pull") : ""}</p>
  </div>;
}

/** The labels that stay where they are: in the earth the prices, over it what was put in. */
function Marks({ g, trade: t, land }: { g: Ground | null; trade: Trade; land: ReturnType<typeof landOf> }) {
  const say = useWords("perps", PERPS), gone = useRef<HTMLSpanElement>(null), stop = useRef<HTMLSpanElement>(null), into = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!g) return; const began = land.began === null ? null : g.at(land.began);
    if (into.current && began) into.current.style.transform = `translate(8px,${f1(clamp(began.y - 13 - into.current.offsetHeight / 2, 8, TALL - 100))}px)`;
    if (stop.current && land.stop !== null) {
      const e = stop.current, on = g.at(land.stop), from = gone.current ? gone.current.offsetWidth + 16 : 8, x = clamp(on.x - e.offsetWidth / 2, from, Math.max(from, g.w - e.offsetWidth - 8)), under = on.y + 20;
      // In the earth under its post where the earth is deep enough, otherwise in the air beside it.
      e.style.transform = `translate(${f1(x)}px,${f1(under <= TALL - 72 ? under : on.y - 66)}px)`;
    }
  }, [g, land.began, land.stop, t.stop, t.gone, t.inIt]);
  return <div className="hut-marks" aria-hidden="true">
    {t.inIt !== null && land.began !== null && <span ref={into} className="hut-tag hut-tag-in">{say("putIn", { in: amount(t.inIt) })}</span>}
    {land.stop !== null && <span ref={stop} className="hut-tag hut-tag-stop">{say("getOut", { price: price(t.stop) })}</span>}
    {t.gone !== null && <span ref={gone} className="hut-tag hut-tag-gone">{say("gone", { price: price(t.gone) })}</span>}
    {t.now !== null && <span className="hut-tag hut-tag-price">{say("coinNow", { coin: t.coin, price: price(t.now) })}</span>}
  </div>;
}

const L = { stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" } as const;
/** Everything that is painted: the evening, where the sun is on the good side; the land with its stones and its grass; the trees, green where it is good and bare where it is not. */
function Land({ g, land, seed }: { g: Ground; land: ReturnType<typeof landOf>; seed: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ""), { w } = g, wide = w + 24;
  const { top, foot } = useMemo(() => ({ top: tear(wide, seed + 5, 6).map(([x, y]) => [x - 12, y + 7] as const), foot: tear(wide, seed + 9, 6).map(([x, y]) => [x - 12, TALL - 8 + y] as const) }), [wide, seed]);
  const ring = (a: number, b: number) => `M${top.map(([x, y], i) => `${f1(x)} ${f1(y + a + dice(seed, i) * b)}`).join("L")}L${[...foot].reverse().map(([x, y], i) => `${f1(x)} ${f1(y - a - dice(seed, i + 70) * b)}`).join("L")}Z`;
  const taken = [land.began, land.now, land.stop].filter((s): s is number => s !== null), free = (s: number) => taken.every((o) => Math.abs(o - s) > 0.055) && s * w > g.cliff + 16, trees = ([[0.985, "round"], [0.76, "small"], [0.6, "gold"], [0.44, "gold"], [0.3, "bare"], [0.21, "bare"]] as const).filter(([s]) => free(s)).slice(0, 4);
  const began = land.began === null ? null : g.at(land.began), stop = land.stop === null ? null : g.at(land.stop);
  return <svg className="mw-art" viewBox={`0 0 ${w} ${TALL}`} width={w} height={TALL} focusable="false" aria-hidden="true">
    <defs>
      <clipPath id={`c${id}`}><path d={ring(2.5, 3)} /></clipPath>
      <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a3f83" /><stop offset=".4" stopColor="#6e4d99" /><stop offset=".68" stopColor="#c4568a" /><stop offset="1" stopColor="#ff9a6a" /></linearGradient>
      <linearGradient id={`n${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#150d2b" /><stop offset=".2" stopColor="#1c1240" stopOpacity=".86" /><stop offset=".62" stopColor="#1c1240" stopOpacity="0" /></linearGradient>
    </defs>
    <path d={ring(0, 0)} transform="translate(0 4)" fill={INK} opacity={0.4} /><path d={ring(0, 0)} fill="#fff6e6" />
    <g clipPath={`url(#c${id})`}>
      <rect width={w} height={TALL} fill={`url(#s${id})`} />
      <circle cx={w * 0.86} cy={118} r={74} fill="#ffa15f" />
      <path d={`M${w * 0.5} 58C${w * 0.5} 46 ${w * 0.56} 42 ${w * 0.6} 47C${w * 0.62} 34 ${w * 0.72} 34 ${w * 0.74} 46C${w * 0.8} 40 ${w * 0.86} 46 ${w * 0.85} 58Z`} fill="#9585b0" opacity={0.75} />
      <rect width={w} height={TALL} fill={`url(#n${id})`} />
      {[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={f1(w * (0.03 + dice(seed, i) * 0.42))} cy={f1(16 + dice(seed, i + 9) * 60)} r={1.2 + dice(seed, i + 20)} fill="#fff6e6" opacity={0.8} />)}
      {began && <path d={`M10 ${f1(began.y)}H${f1(began.x)}`} stroke="#fff1c2" strokeWidth={2.6} strokeDasharray="2 8" strokeLinecap="round" />}
      {trees.map(([s, kind], i) => { const p = g.at(s); return <Tree key={kind + s} kind={kind} x={p.x} y={p.y + 5} k={kind === "round" ? 1.24 : 0.86 + dice(seed, i + 50) * 0.24} />; })}
      <path d={g.soil} fill="#9b4c23" /><path d={g.deep} fill="#853c19" />
      {g.stones.map((s) => <ellipse key={s.k} cx={f1(s.x)} cy={f1(s.y)} rx={f1(s.w / 2)} ry={f1(s.h / 2)} transform={`rotate(${f1((dice(seed, s.k) - 0.5) * 50)} ${f1(s.x)} ${f1(s.y)})`} fill="#c18459" stroke="#5f2a10" strokeWidth={2} />)}
      <Turf g={g} id={id} />
      <path d={g.soil} fill="none" {...L} strokeWidth={3.4} />
      {land.edge !== null ? <g className="hut-falls">{[0, 1, 2].map((i) => <path key={i} d="M-4 -2L1 -5L5 -1L3 4L-3 4Z" transform={`translate(${f1(g.cliff - 6 - i * 7)} ${f1(g.at(land.edge!).y + 8 + i * 5)})`} fill={i === 1 ? "#c18459" : "#853c19"} {...L} strokeWidth={2} />)}</g>
        : <Fog />}
      {stop && <Way x={stop.x} y={stop.y} lean={stop.lean} />}
      {began && <g transform={`translate(${f1(began.x)} ${f1(began.y)}) rotate(${f1(began.lean * 0.4)})`}><path d="M0 4V-17" {...L} strokeWidth={7} /><path d="M0 3.6V-16.6" stroke="#fff1d6" strokeWidth={3} strokeLinecap="round" /><circle cy={-18} r={4.6} fill="#ffc93c" {...L} strokeWidth={2.6} /></g>}
    </g>
  </svg>;
}
/** Green where it is good, yellow in the middle, dry at the edge. */
function Turf({ g, id }: { g: Ground; id: string }) {
  return <>
    <defs><linearGradient id={`g${id}`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={g.w} y2={0}><stop offset=".12" stopColor="#c7ae9e" /><stop offset=".36" stopColor="#d68b25" /><stop offset=".62" stopColor="#8f9a2c" /><stop offset=".86" stopColor="#56972f" /></linearGradient></defs>
    <path d={g.turf} fill={`url(#g${id})`} /><path d={g.turf} fill="none" stroke={INK} strokeWidth={2} strokeLinejoin="round" opacity={0.55} />
    {g.blades.map((d, i) => <path key={i} d={d} className={`hut-blade hut-blade-${i}`} fill="none" stroke={`url(#g${id})`} strokeWidth={3} strokeLinecap="round" />)}
  </>;
}
function Tree({ kind, x, y, k }: { kind: "round" | "small" | "gold" | "bare"; x: number; y: number; k: number }) {
  const leaf = kind === "gold" ? ["#d6722a", "#eb9a3c"] : ["#3f7d2a", "#64a838"];
  return <g transform={`translate(${f1(x)} ${f1(y)}) scale(${Math.round(k * 100) / 100})`}>{kind === "bare"
    ? <><path d="M0 0C1 -14 -1 -24 1 -38M0 -14C-5 -20 -9 -22 -13 -31M1 -22C6 -27 9 -30 12 -40M-6 -21C-6 -26 -5 -28 -6 -34" fill="none" {...L} strokeWidth={6.4} /><path d="M0 0C1 -14 -1 -24 1 -38M0 -14C-5 -20 -9 -22 -13 -31M1 -22C6 -27 9 -30 12 -40M-6 -21C-6 -26 -5 -28 -6 -34" fill="none" stroke="#a78b7c" strokeWidth={2.6} strokeLinecap="round" /></>
    : <><path d="M0 1V-22" {...L} strokeWidth={9} /><path d="M0 0V-22" stroke="#7a4a2c" strokeWidth={4.4} strokeLinecap="round" /><path d="M-21 -30C-25 -43 -14 -52 -8 -50C-6 -61 11 -62 14 -51C25 -51 27 -37 21 -30C17 -20 6 -20 1 -23C-6 -18 -18 -20 -21 -30Z" fill={leaf[0]} {...L} strokeWidth={3} /><path d="M-12 -38C-11 -45 -5 -48 -1 -47M6 -49C11 -50 15 -46 16 -42" fill="none" stroke={leaf[1]} strokeWidth={4.4} strokeLinecap="round" /></>}</g>;
}
/** The way out stands where I get out by myself. */
const Way = ({ x, y, lean }: { x: number; y: number; lean: number }) => <g transform={`translate(${f1(x)} ${f1(y)}) rotate(${f1(lean * 0.3)})`}><Signpost /></g>;
function Fog() {
  return <g className="hut-fog" fill="#b9a3d8"><path opacity={0.5} d={`M-30 ${TALL}V96C-8 78 18 86 26 102C52 90 82 104 78 130C104 132 112 160 96 176C108 196 100 226 84 ${TALL}Z`} /><path opacity={0.72} d={`M-30 ${TALL}V128C-6 112 12 120 18 134C40 126 58 142 54 160C74 166 74 190 60 202C68 220 60 238 50 ${TALL}Z`} /></g>;
}
