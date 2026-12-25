"use client";
/** THE THINGS THAT HANG IN THE SKY, SMALL AND ON PAPER: a coin's lantern, a stock's kite. On a row, and in the sky where the country cannot be drawn. */
import { memo, type CSSProperties } from "react";
import { coloursOf, lanternOf } from "./lantern-paper";

const INK = { stroke: "#120f12", strokeLinejoin: "round", strokeLinecap: "round", vectorEffect: "non-scaling-stroke" } as const, WOOD = "#4a2740";
/** How brightly each of the four steps burns; the first does not. */
const BURN = [0, 0.45, 0.75, 1] as const;
export type Light = 0 | 1 | 2 | 3;

/** `size` is how wide its paper is. What hangs above and below it adds to its height. */
export const Lantern = memo(function Lantern({ seed, kind = "coin", size, light = 2, ink = 2.2, className, style }: { seed: string; kind?: "coin" | "stock"; size: number; light?: Light; ink?: number; className?: string; style?: CSSProperties }) {
  const burn = BURN[light];
  if (kind === "stock") {
    // On a row its tail has fewer and larger bows, or they run into one dark spot.
    const [a, b, dark] = coloursOf(seed), small = size < 44, k = small ? 1.45 : 1, bow = (x: number, y: number, fill: string) => <path d={`M${x} ${y}L${x - 13 * k} ${y - 8 * k}L${x - 11 * k} ${y + 7 * k}ZM${x} ${y}L${x + 13 * k} ${y - 7 * k}L${x + 12 * k} ${y + 8 * k}Z`} fill={fill} {...INK} strokeWidth={ink * (small ? 0.5 : 0.7)} />;
    return <svg className={className} style={style} viewBox="-58 -58 116 182" width={size * 1.16} height={size * 1.82} aria-hidden="true" focusable="false">
      <path d="M0 62C10 74-8 84 3 97C8 104 2 112 4 118" fill="none" {...INK} strokeWidth={ink * 0.8} />{small ? <>{bow(1, 82, a)}{bow(3, 108, b)}</> : <>{bow(2, 76, b)}{bow(-1, 92, a)}{bow(4, 110, b)}</>}
      <path d="M0-50L0-12L-50-12Z" fill={a} /><path d="M0-50L50-12L0-12Z" fill={b} /><path d="M-50-12L0-12L0 62Z" fill={b} /><path d="M0-12L50-12L0 62Z" fill={a} />
      <path d="M50-12L0 62L20-12Z" fill={dark} opacity={0.5} /><path d="M0-12L-50-12L0 62Z" fill={dark} opacity={0.16} />{burn > 0 && <path d="M0-50L50-12L0 62L-50-12Z" fill="#ffe9a8" opacity={burn * 0.24} />}
      <path d="M0-50L0 62M-50-12L50-12" fill="none" {...INK} stroke={WOOD} strokeWidth={ink * 0.7} /><path d="M0-50L50-12L0 62L-50-12Z" fill="none" {...INK} strokeWidth={ink} />
    </svg>;
  }
  const { shape, colours: [face, cut, edge], body, holes, ribs, top, foot } = lanternOf(seed), T = -top * 100, F = -foot * 100, cap = shape === 2 ? 0 : shape === 3 ? 24 : shape === 1 ? 21 : 27;
  return <svg className={className} style={style} viewBox="-60 -72 120 158" width={size * 1.2} height={size * 1.58} aria-hidden="true" focusable="false">
    <path d={`M-7 ${T - 5}C-6 ${T - 15} 6 ${T - 15} 7 ${T - 5}`} fill="none" {...INK} strokeWidth={ink * 0.9} />
    {shape !== 2 && <><path d={`M0 ${F + 8}V${F + 14}`} {...INK} strokeWidth={ink} /><path d={`M-4 ${F + 14}L-6 ${F + 30}L0 ${F + 27}L6 ${F + 30}L4 ${F + 14}Z`} fill={cut} {...INK} strokeWidth={ink * 0.75} /><circle cx={0} cy={F + 12} r={4.4} fill="#ffd27a" {...INK} strokeWidth={ink * 0.75} /></>}
    <path d={body} fill={face} /><path d={holes} fill={cut} fillRule="evenodd" opacity={0.92} /><path d={ribs} fill="none" stroke={edge} strokeWidth={1.8} opacity={0.75} />
    {burn > 0 ? <><path d={body} fill="#ffa63c" opacity={0.2 * burn} /><ellipse cx={0} cy={9} rx={31} ry={27} fill="#ffc84f" opacity={0.44 * burn} /><ellipse cx={0} cy={12} rx={18} ry={16} fill="#fff0a0" opacity={0.86 * burn} /></> : <path d={body} fill="#25143c" opacity={0.42} />}
    <path d={body} fill="none" {...INK} strokeWidth={ink} />
    {shape === 2 ? <><path d={`M-27 ${F}H27V${F + 5}H-27Z`} fill={WOOD} {...INK} strokeWidth={ink * 0.8} />{burn > 0 && <path d={`M0 ${F - 15}C6 ${F - 6} 6 ${F} 0 ${F + 1}C-6 ${F} -6 ${F - 6} 0 ${F - 15}Z`} fill="#ffe27a" {...INK} strokeWidth={ink * 0.6} />}</>
      : <><path d={`M${-cap} ${T + 1}L${-cap + 4} ${T - 6}H${cap - 4}L${cap} ${T + 1}Z`} fill={WOOD} {...INK} strokeWidth={ink * 0.8} /><path d={`M${-cap} ${F - 1}L${-cap + 4} ${F + 6}H${cap - 4}L${cap} ${F - 1}Z`} fill={WOOD} {...INK} strokeWidth={ink * 0.8} /></>}
  </svg>;
});
