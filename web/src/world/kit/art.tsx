"use client";
/** ONE DRAWN THING ALONE, at any size. It is a picture: say what it is with `label`, or let the words beside it do that. */
import type { CSSProperties } from "react";
import { DRAWN, MARK, type Bit } from "./art-drawn";
import { INK, widthOf } from "./hand";
import { cx } from "./touch";

export type ArtName = keyof typeof DRAWN | "mark";
export const ART_NAMES = [...Object.keys(DRAWN), "mark"] as ArtName[];

function Stroke({ bit: [how, d, paint, width, cls] }: { bit: Bit }) {
  const c = cls && `mw-${cls}`, line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
  if (how === "p") return <path className={c} d={d} fill={paint} stroke={INK} strokeWidth={width || 3} strokeLinejoin="round" />;
  if (how === "f") return <path className={c} d={d} fill={paint} />;
  // Signs take the colour of the words beside them. Among ink words the edge goes, or they would be blots.
  if (how === "l") return <><path className={cx(c, paint === "currentColor" && "mw-thing-o")} d={d} {...line} stroke={INK} strokeWidth={(width || 3) + 5} /><path className={c} d={d} {...line} stroke={paint} strokeWidth={width || 3} /></>;
  return <path className={c} d={d} {...line} stroke={how === "k" ? INK : paint} strokeWidth={width || (how === "k" ? 3 : 2.2)} />;
}

/** `text` is written on a coin or a disc: a ticker, a sign, two or three letters. */
export function Art({ name, size = 44, text, label, className, style }: { name: ArtName; size?: number; text?: string; label?: string; className?: string; style?: CSSProperties }) {
  const a11y = label ? ({ role: "img", "aria-label": label } as const) : ({ "aria-hidden": true } as const), mine = cx("mw-thing", className);
  if (name === "mark") return <svg {...a11y} className={mine} style={style} width={Math.round(size * (940 / 630))} height={size} viewBox="0 0 940 630" fill="currentColor" focusable="false">{MARK.map(([x, y, w, h, r]) => <rect key={`${x} ${y}`} x={x} y={y} width={w} height={h} rx={r} />)}</svg>;
  const t = text?.trim().slice(0, 6);
  return <svg {...a11y} className={mine} style={style} width={size} height={size} viewBox="0 0 48 48" focusable="false">{(DRAWN[name] as readonly Bit[]).map((b, i) => <Stroke key={i} bit={b} />)}
    {t && <text x={24} y={24} dy=".34em" textAnchor="middle" className="mw-thing-t" fontSize={Math.round(Math.min(19, 26.5 / Math.max(0.8, widthOf(t))) * 10) / 10}>{t}</text>}</svg>;
}
