/** ONE DRAWN THING, at any size. It is a picture: say what it is with `label`, or let the words beside it do that. */
import { DRAWN, MARK, type Bit } from "./drawn";
import { INK } from "./hand";

export type ArtName = keyof typeof DRAWN | "mark";

function Stroke({ bit: [how, d, paint, width, cls] }: { bit: Bit }) {
  const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
  if (how === "p") return <path className={cls} d={d} fill={paint} stroke={INK} strokeWidth={width || 3} strokeLinejoin="round" />;
  if (how === "f") return <path className={cls} d={d} fill={paint} />;
  if (how === "l") return <><path d={d} {...line} stroke={INK} strokeWidth={(width || 3) + 5} /><path d={d} {...line} stroke={paint} strokeWidth={width || 3} /></>;
  return <path className={cls} d={d} {...line} stroke={how === "k" ? INK : paint} strokeWidth={width || (how === "k" ? 3 : 2.2)} />;
}

export function Art({ name, size = 44, label, className }: { name: ArtName; size?: number; label?: string; className?: string }) {
  const a11y = label ? ({ role: "img", "aria-label": label } as const) : ({ "aria-hidden": true } as const);
  if (name === "mark") return <svg {...a11y} className={className} width={Math.round(size * (940 / 630))} height={size} viewBox="0 0 940 630" fill="currentColor" focusable="false">{MARK.map(([x, y, w, h, r]) => <rect key={`${x} ${y}`} x={x} y={y} width={w} height={h} rx={r} />)}</svg>;
  return <svg {...a11y} className={className} width={size} height={size} viewBox="0 0 48 48" focusable="false">{(DRAWN[name] as readonly Bit[]).map((b, i) => <Stroke key={i} bit={b} />)}</svg>;
}
