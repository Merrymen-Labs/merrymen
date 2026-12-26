"use client";
/**
 * THE BOW: the one yes that signs, spends or starts something.
 *
 * It fires when it is let go, never when it is touched, and exactly once. It cannot be fired by a key that was already
 * held when it came, by a finger that came down before it was ready, or by a finger that slid away. While it is being
 * strung (`deafMs`, again whenever its words change) it hears nothing, so nobody signs what they have not read.
 */
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { useCalm, useDeaf } from "./calm";
import { Bounce, clamp, f1, move, rest, useLatest, useSize, wideStyle } from "./hand";
import { play } from "./sound";
import { buzz, cx, plain, useReason } from "./touch";

const INKED = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
/** Everything the hand moves, set as transforms only. */
type Parts = Record<"limbL" | "limbR" | "nockL" | "nockR" | "halfL" | "halfR" | "arc" | "arrow", SVGGElement | null>;
/** How long a finger lies on it before a pull can only be meant for the string. */
const RESTED_MS = 160;
/** Would a finger that goes down move something else: a page that lies further up, or the hill itself (`data-pulls`)? */
const moves = (el: HTMLElement) => { for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollTop > 0 || p.hasAttribute("data-pulls")) return true; return false; };

export function Bow({ children, onDraw, busy, disabled, why, deafMs = 1000, tone = "hill", small }: { children: ReactNode; onDraw: () => void | Promise<void>; busy?: boolean; disabled?: boolean; why?: ReactNode; deafMs?: number; tone?: "hill" | "paper"; small?: boolean }) {
  const calm = useCalm(), text = plain(children), words = `${text}|${!!disabled}|${!!busy}`, deaf = useDeaf(deafMs, words), [ref, { w: w0, h: h0 }] = useSize<HTMLButtonElement>(), { id, reason } = useReason(disabled, why);
  const w = w0 || 264, h = h0 || (small ? 66 : 74), y = h - (small ? 10 : 12), m = w / 2, g = small ? 9 : 11, l = small ? 9 : 11, r = w - l, fat = small ? 0.8 : 1;
  const parts = useRef<Parts>({ limbL: null, limbR: null, nockL: null, nockR: null, halfL: null, halfR: null, arc: null, arrow: null });
  const now = useLatest({ onDraw, deaf, busy: !!busy, off: !!disabled, calm, w, y, m, g, l, r, small });
  const it = useRef({ pull: new Bounce(0, 0, 44, 0.075), at: new Bounce(0.5, 0.5, 18, 0.6), down: false, away: false, key: "", from: 0, x0: 0, y0: 0, far: false, locked: false, owed: 0 as unknown as ReturnType<typeof setTimeout> | 0, fly: 2, t: 0 });

  const draw = () => {
    const s = it.current, q = now.current, p = q.off ? 0 : s.pull.x, a = q.off ? -0.035 : Math.max(0, p) * 0.0026, sin = Math.sin(a), cos = Math.cos(a), dx = q.m - q.l, dy = q.y - q.g, lx = q.m - dx * cos + dy * sin, ly = q.g + dx * sin + dy * cos, rx = 2 * q.m - lx, P = parts.current, turn = (a * 180) / Math.PI;
    // A string pressed quite flat would not be drawn at all, so nothing is ever scaled to nothing.
    const some = (v: number) => (Math.abs(v) < 0.004 ? 0.004 : v), set = (k: keyof Parts, v: string, o?: number) => { const el = P[k]; if (!el) return; el.setAttribute("transform", v); if (o !== undefined) el.style.opacity = String(Math.round(o * 100) / 100); };
    set("limbL", `rotate(${(-turn).toFixed(2)} ${q.m} ${q.g})`); set("nockL", `rotate(${(-turn).toFixed(2)} ${q.m} ${q.g})`); set("limbR", `rotate(${turn.toFixed(2)} ${q.m} ${q.g})`); set("nockR", `rotate(${turn.toFixed(2)} ${q.m} ${q.g})`);
    const held = ((s.down || q.busy) && !q.calm) || q.deaf, x = lx + (rx - lx) * s.at.x, n = (v: number) => v.toFixed(4);
    set("halfL", `matrix(${n(some((x - lx) / 100))} ${n(p / 100)} 0 1 ${f1(lx)} ${f1(ly)})`, held && !q.off ? 1 : 0); set("halfR", `matrix(${n(some((rx - x) / 100))} ${n(-p / 100)} 0 1 ${f1(rx)} ${f1(ly)})`, held && !q.off ? 1 : 0);
    // Let go, a string is a wave. Without an owner's leave it hangs loose.
    set("arc", `matrix(${n((rx - lx) / 100)} 0 0 ${n(some((q.off ? 9 : p) / 10))} ${f1(lx)} ${f1(ly)})`, held && !q.off ? 0 : 1);
    const lean = (Math.atan2(q.m - x, ly + p - q.g) * 180) / Math.PI, f = clamp(s.fly), gone = s.fly < 1 ? 460 * f * f + 60 * f : 0;
    set("arrow", `translate(${f1(x)} ${f1(ly + (s.fly < 1 ? 0 : p))}) rotate(${f1(lean)}) translate(0 ${f1(-gone)}) scale(${q.small ? 0.84 : 1})`, q.calm || q.off ? 0 : s.fly < 1 ? 1 - f * f : held && !s.away ? clamp((p - 7) / 12) : 0);
  };
  const tick = useRef((dt: number) => {
    const s = it.current, q = now.current; if (!parts.current.limbL) return false; s.t += dt; if (s.fly < 1) s.fly += dt / 0.34;
    if (q.busy) s.pull.to = 20 + Math.sin(s.t * 4.4) * 1.6;
    if (q.calm) { s.pull.jump(0); s.at.jump(0.5); s.fly = 2; } else { s.pull.step(dt); s.at.step(dt); } drawn.current(); return !q.calm && (q.busy || s.fly < 1 || !s.pull.still || !s.at.still);
  });
  const drawn = useLatest(draw), wake = () => move(tick.current);
  useLayoutEffect(() => { draw(); });
  useEffect(() => { const s = it.current; if (busy) { s.pull.w = 16; s.pull.z = 0.7; } else if (!s.down) { s.pull.to = 0; s.pull.w = 30; s.pull.z = 0.5; } wake(); }, [busy, calm, w, h]);
  useEffect(() => { const t = tick.current, s = it.current; return () => { rest(t); clearTimeout(s.owed); }; }, []);

  const pull = (to = 26) => { const s = it.current; s.down = true; s.away = false; s.fly = 2; s.pull.w = 30; s.pull.z = 0.8; s.pull.to = to; if (ref.current) ref.current.dataset.down = ""; wake(); };
  /** `shot`: the string sings. Otherwise it is only laid back. */
  const loose = (shot: boolean) => {
    const s = it.current; s.down = false; s.pull.to = 0; if (shot) { s.pull.w = 62; s.pull.z = 0.07; s.fly = 0; s.pull.x = Math.max(16, s.pull.x); play("twang", 0.8); buzz(12); } else { s.pull.w = 20; s.pull.z = 0.8; }
    const el = ref.current; if (el) { delete el.dataset.down; if (shot) { el.dataset.shot = ""; setTimeout(() => { delete el.dataset.shot; }, 440); } } wake();
  };
  // Words that change under a finger or a held key are not what it said yes to, however long it then stays down.
  const read = useRef(words); useLayoutEffect(() => { if (read.current === words) return; read.current = words; const s = it.current; if (s.from === 1 || s.key) { s.from = -1; s.key = ""; loose(false); } });
  const ready = () => { const q = now.current; return !q.off && !q.busy && !q.deaf && !it.current.locked; };
  const fire = () => {
    const s = it.current; clearTimeout(s.owed); s.owed = 0; if (!ready()) return; s.locked = true; const t = Date.now(), open = () => { setTimeout(() => { s.locked = false; }, Math.max(0, 700 - (Date.now() - t))); };
    let back: void | Promise<void>; try { back = now.current.onDraw(); } catch (e) { open(); throw e; }
    if (back && typeof back.then === "function") void back.then(open, (e: unknown) => { open(); throw e; }); else open();
  };

  // On a phone a pull down is also how a page is moved. A finger that lay still for a moment first, or one under which nothing else would move, draws the string; one that was already on its way goes on moving the page, and fires nothing.
  useEffect(() => {
    const b = ref.current; if (!b) return; let x0 = 0, y0 = 0, at = 0, mine: boolean | null = null;
    const down = (e: TouchEvent) => { const t = e.touches[0]; if (!t) return; x0 = t.clientX; y0 = t.clientY; at = e.timeStamp; mine = e.touches.length === 1 ? null : false; };
    const go = (e: TouchEvent) => {
      const t = e.touches[0]; if (!t) return; const dx = Math.abs(t.clientX - x0), dy = t.clientY - y0;
      if (mine === null && Math.hypot(dx, dy) > 3) mine = it.current.from === 1 && dy > dx && (e.timeStamp - at > RESTED_MS || !moves(b)); if (!mine) return; e.stopPropagation(); if (e.cancelable) e.preventDefault();
    };
    b.addEventListener("touchstart", down, { passive: true }); b.addEventListener("touchmove", go, { passive: false }); return () => { b.removeEventListener("touchstart", down); b.removeEventListener("touchmove", go); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button) return; const s = it.current; clearTimeout(s.owed); s.owed = 0; if (!ready()) { s.from = 0; play("dull"); return; }
    s.from = 1; s.x0 = e.clientX; s.y0 = e.clientY; s.far = false; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* gone already */ }
    const b = e.currentTarget.getBoundingClientRect(); s.at.jump(b.width ? clamp((e.clientX - b.left) / b.width, 0.3, 0.7) : 0.5); s.at.to = s.at.x; pull(); play("creak", 0.6); buzz(8);
  };
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const s = it.current; if (!s.from) return; const b = e.currentTarget.getBoundingClientRect(), dy = e.clientY - s.y0; if (Math.hypot(e.clientX - s.x0, dy) > 10) s.far = true;
    const out = e.clientX < b.left - 26 || e.clientX > b.right + 26 || e.clientY < b.top - 22 || e.clientY > b.bottom + 58; s.at.to = b.width ? clamp((e.clientX - b.left) / b.width, 0.3, 0.7) : 0.5;
    if (out !== s.away) { s.away = out; if (out) { s.pull.w = 20; if (ref.current) delete ref.current.dataset.down; } else { s.pull.w = 30; if (ref.current) ref.current.dataset.down = ""; play("creak", 0.4); } }
    s.pull.to = out ? 0 : clamp(26 + dy * 0.75, 16, 60); wake();
  };
  const onPointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    const s = it.current; if (!s.from) return; s.from = 0; const ok = s.down && !s.away && ready(); loose(ok); if (!ok) { s.from = -1; return; }
    // The ordinary click is the press a browser trusts most, so it does the work when it comes. After a long hold or a real pull a phone sends none.
    if (e.pointerType !== "mouse" && s.far) { fire(); s.from = -1; } else { s.from = 2; s.owed = setTimeout(() => { if (it.current.from === 2) { it.current.from = -1; fire(); } }, 140); }
  };
  const onPointerCancel = () => { const s = it.current; if (s.from === 1) { s.from = -1; loose(false); } };
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    const s = it.current, from = s.from; s.from = 0; if (from === 2) { fire(); return; } if (e.detail !== 0) return;
    // No finger and no key behind it: a screen reader, a switch, a voice. It is as good a yes as any.
    if (!ready()) { play("dull"); return; } if (!now.current.calm) { it.current.pull.x = 22; it.current.at.jump(0.5); } loose(true); fire();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const s = it.current; if (e.key === "Escape" && s.key) { s.key = ""; loose(false); e.stopPropagation(); return; } if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault();
    if (e.repeat || s.key) return; if (!ready()) { play("dull"); return; } s.key = e.key; s.at.jump(0.5); pull(30); play("creak", 0.6);
  };
  const onKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => { const s = it.current; if (e.key === " " || e.key === "Enter") e.preventDefault(); if (!s.key || e.key !== s.key) return; s.key = ""; const ok = ready(); loose(ok); if (ok) fire(); };

  const wood = (d: string) => <><path d={d} {...INKED} stroke="#120f12" strokeWidth={15 * fat} /><path d={d} {...INKED} stroke="#a8703c" strokeWidth={8 * fat} /><path d={d} {...INKED} stroke="#c98f55" strokeWidth={2.6 * fat} /></>;
  // One limb, seen from the grip to the nock. The other is the same limb in a mirror.
  const limb = (k: 1 | -1) => { const X = (v: number) => f1(k > 0 ? l + v : r - v), s = small ? 13 : 20; return { end: `M${X(-5)} ${y - 15 * fat}C${X(-9)} ${y - 4} ${X(-2)} ${y + 3} ${X(5)} ${y - 9}`, arch: `C${X(s)} ${small ? 14 : 21} ${X(w * (small ? 0.2 : 0.23))} ${small ? 5 : 6} ${f1(m)} ${g}`, down: `C${X(w * (small ? 0.2 : 0.23))} ${small ? 5 : 6} ${X(s)} ${small ? 14 : 21} ${X(5)} ${y - 9}` }; }, A = limb(1), B = limb(-1), left = A.end + A.arch, right = B.end + B.arch;
  const cord = (d: string, c?: string) => <><path className={c} d={d} {...INKED} vectorEffect="non-scaling-stroke" stroke="#120f12" strokeWidth={7} /><path className={c} d={d} {...INKED} vectorEffect="non-scaling-stroke" stroke="#ffc93c" strokeWidth={3.4} /></>;
  const part = (k: keyof Parts) => (el: SVGGElement | null) => { parts.current[k] = el; };
  return <div className={cx("mw-bow-box", small && "mw-bow-small")} data-tone={tone}>
    <button ref={ref} type="button" className="mw-bow" aria-disabled={disabled || busy || undefined} aria-busy={busy || undefined} aria-describedby={id} data-deaf={deaf && !disabled && !busy ? "" : undefined} data-off={disabled ? "" : undefined} data-busy={busy ? "" : undefined}
      style={{ ...wideStyle(text, 1), "--deaf": `${deafMs}ms` } as CSSProperties} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} onClick={onClick} onKeyDown={onKeyDown} onKeyUp={onKeyUp}
      onBlur={() => { const s = it.current; if (s.key) { s.key = ""; loose(false); } }} onContextMenu={(e) => { if (it.current.from === 1) { it.current.far = true; e.preventDefault(); } }}>
      <svg className="mw-bow-art" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" focusable="false">
        <path className="mw-bow-fill" d={`M${l} ${y}L${l + 5} ${y - 9}${A.arch}${B.down}L${r} ${y}Z`} fill="#ffc93c" />
        <g ref={part("limbL")}>{wood(left)}</g><g ref={part("limbR")}>{wood(right)}</g>
        <g ref={part("arrow")} style={{ opacity: 0 }}><path d="M0 -2V-82" stroke="#120f12" strokeWidth={8.5} strokeLinecap="round" /><path d="M0 -2V-82" stroke="#c98f55" strokeWidth={3.6} strokeLinecap="round" /><path d="M-1.5 -5L-8 -1V-14L-1.5 -22Z" fill="#e8394a" stroke="#120f12" strokeWidth={2.6} strokeLinejoin="round" /><path d="M1.5 -5L8 -1V-14L1.5 -22Z" fill="#fff6e6" stroke="#120f12" strokeWidth={2.6} strokeLinejoin="round" /><path d="M0 -102L8 -79L0 -84L-8 -79Z" fill="#dfe6ee" stroke="#120f12" strokeWidth={3} strokeLinejoin="round" /></g>
        <g ref={part("arc")} className="mw-cord">{cord("M0 0Q50 20 100 0")}</g><g ref={part("halfL")} className="mw-cord">{cord("M0 0H100", "mw-half")}</g><g ref={part("halfR")} className="mw-cord">{cord("M0 0H-100", "mw-half")}</g>
        <path d={`M${f1(m - 15)} ${g - 0.6}Q${f1(m)} ${g + 0.6} ${f1(m + 15)} ${g - 0.6}`} {...INKED} stroke="#120f12" strokeWidth={22 * fat} /><path d={`M${f1(m - 15)} ${g - 0.6}Q${f1(m)} ${g + 0.6} ${f1(m + 15)} ${g - 0.6}`} {...INKED} className="mw-grip" stroke="#e8394a" strokeWidth={15 * fat} /><path d={[-9, 0, 9].map((x) => `M${f1(m + x - 3)} ${f1(g - 7 * fat)}L${f1(m + x + 3)} ${f1(g + 7 * fat)}`).join("")} fill="none" stroke="#120f12" strokeWidth={2.4} />
        <g ref={part("nockL")}><circle cx={l} cy={y} r={4.5} fill="#ffc93c" stroke="#120f12" strokeWidth={3} /></g><g ref={part("nockR")}><circle cx={r} cy={y} r={4.5} fill="#ffc93c" stroke="#120f12" strokeWidth={3} /></g>
      </svg>
      <span className="mw-bow-lab">{children}</span>
    </button>{reason}
  </div>;
}
