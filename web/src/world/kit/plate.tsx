"use client";
/** A BOARD you knock on to go somewhere or to try again, and the quiet second choice on a line that will not lie still. */
import type { ReactNode } from "react";
import { cut, seedOf, useSize, wave } from "./hand";
import type { SoundName } from "./sound";
import { Touch, cx, plain, useReason } from "./touch";

/** A sawn board seen a little from above: its face, the thickness under it, two nails and the grain. */
export function Board({ w, h, seed = 1, face = "#fff1d6", side = "#c98f55", grain = "#e4c999", nails = true }: { w: number; h: number; seed?: number; face?: string; side?: string; grain?: string; nails?: boolean }) {
  if (!w || !h) return null; const d = 6, H = h - d, top = cut(w, H, seed, 7), line = (y: number, a: number, b: number, k: number) => `M${a} ${y}C${a + (b - a) * 0.3} ${y - 2 - k} ${a + (b - a) * 0.6} ${y + 2 + k} ${b} ${y - 0.5}`;
  return <svg className="mw-art" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" focusable="false">
    <path d={cut(w, H, seed, 7)} transform={`translate(0 ${d})`} fill={side} stroke="#120f12" strokeWidth={3.4} strokeLinejoin="round" /><path className="mw-face" d={top} fill={face} stroke="#120f12" strokeWidth={3.4} strokeLinejoin="round" />
    <path d={`${line(H * 0.26, 9, w * 0.34, 0)}${line(H * 0.3, w * 0.62, w - 12, 0.6)}${line(H * 0.77, 14, w * 0.22, 0.4)}${line(H * 0.8, w * 0.7, w - 8, 0)}`} fill="none" stroke={grain} strokeWidth={2.4} strokeLinecap="round" />
    {nails && <><circle cx={13} cy={H / 2} r={3} fill="#5b4a3a" stroke="#120f12" strokeWidth={1.8} /><circle cx={w - 13} cy={H / 2} r={3} fill="#5b4a3a" stroke="#120f12" strokeWidth={1.8} /></>}
  </svg>;
}

export function Plate({ children, onPress, href, busy, disabled, why, small, label, sound = "knock" }: { children: ReactNode; onPress?: () => void; href?: string; busy?: boolean; disabled?: boolean; why?: ReactNode; small?: boolean; label?: string; sound?: SoundName }) {
  const [ref, { w, h }] = useSize<HTMLSpanElement>(), { id, reason } = useReason(disabled, why);
  return <span className="mw-plate-box"><Touch href={href} onPress={onPress} busy={busy} disabled={disabled} label={label} describedBy={id} sound={sound} className={cx("mw-plate", small && "mw-plate-s", !w && "mw-undrawn")}>
    <span ref={ref} className="mw-plate-in"><Board w={w} h={h} seed={seedOf(plain(children)) % 9} nails={!small} /><span className="mw-plate-lab">{children}</span></span>
  </Touch>{reason}</span>;
}

const CURL = wave(960, 37, 4, 8);
export function Aside({ children, onPress, href, busy, disabled, why, label, title }: { children: ReactNode; onPress?: () => void; href?: string; busy?: boolean; disabled?: boolean; why?: ReactNode; label?: string; title?: string }) {
  const { id, reason } = useReason(disabled, why);
  return <span className="mw-aside-box"><Touch href={href} onPress={onPress} busy={busy} disabled={disabled} label={label} title={title} describedBy={id} className="mw-aside"><span>{children}</span>
    <svg className="mw-curl" aria-hidden="true" focusable="false" viewBox="0 0 960 16" preserveAspectRatio="xMinYMid slice"><path d={CURL} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>
  </Touch>{reason}</span>;
}
