/**
 * WHAT HE CAN WEAR, drawn small: twenty-four things, nine marks, his eyes and his clothes, in the hand of the kit. A
 * drawing takes its paint from the look it belongs to wherever the real thing does, so the coat on the line is his coat.
 */
import { useId, type ReactNode } from "react";
import { Art } from "../../../kit";
import { f1, INK } from "../../../kit/hand";
import { BROWS, SHAPES, type BrowsWord, type Look, type MarkWord, type ShapeWord, type WornWord } from "../../../look";

/** As in the kit: `p` paint with an ink edge, `l` a line with an ink edge, `f` paint alone, `h` a line alone, `k` ink. */
type Bit = readonly [how: "p" | "l" | "f" | "h" | "k", d: string, paint?: string, width?: number];
const GOLD = "#ffc93c", STEEL = "#dfe6ee", IRON = "#8b93a5", WOOD = "#c98f55", DARK = "#8a5a2c", CREAM = "#fff6e6", GLASS = "#cfe9f3", PIT = "#3b2314", ORANGE = "#ff9f5e", MOSS = "#8edb5c", GRAPE = "#9b6bd0", NIGHT = "#2c2340";
const round = (x: number, y: number, r: number) => `M${f1(x - r)} ${y}a${r} ${r} 0 1 0 ${f1(r * 2)} 0a${r} ${r} 0 1 0 ${f1(-r * 2)} 0Z`;

function Bits({ bits, size }: { bits: readonly Bit[]; size: number }) {
  const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return <svg className="s-gear" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">{bits.map(([how, d, paint, w], i) =>
    how === "p" ? <path key={i} d={d} fill={paint} stroke={INK} strokeWidth={w ?? 3} strokeLinejoin="round" /> : how === "f" ? <path key={i} d={d} fill={paint} />
      : how === "l" ? <g key={i}><path d={d} {...line} stroke={INK} strokeWidth={(w ?? 3) + 5} /><path d={d} {...line} stroke={paint} strokeWidth={w ?? 3} /></g> : <path key={i} d={d} {...line} stroke={how === "k" ? INK : paint} strokeWidth={w ?? (how === "k" ? 3 : 2.2)} />)}</svg>;
}

/** `accent` is the scarf's cloth, `light` the trim: feathers, bands and tails are cut from them. */
const things = ({ accent, light, cloth }: { accent: string; light: string; cloth: string }): Record<Exclude<WornWord, "bow" | "lantern">, readonly Bit[]> => ({
  feather: [["k", "M9 45C14 32 22 19 35 7", "", 5.4], ["p", "M13.5 36.5C6.5 25 13 10.5 38 2.5C43.5 15 36.5 30.5 22 37.5L22.5 31.5L17.5 38Z", accent], ["h", "M9.6 44C14.4 32 22 19.5 34 8", light, 2.4], ["k", "M17 21L22.5 23M34 24L28.5 22", "", 2]],
  bandana: [["p", "M37.5 23.5L46.5 29L41 32L44.5 42L35 30Z", accent], ["p", "M4 17.5C15 8.5 31 8.5 42 16.5L40.5 28C30 20.5 16 20.5 5.5 28.5Z", accent], ["f", `${round(13, 19.5, 1.9)}${round(22, 16.8, 1.9)}${round(31, 18.2, 1.9)}`, light]],
  beanie: [["p", round(24, 8.5, 5.4), light], ["p", "M8 32C7 17 14 11 24 11C34 11 41 17 40 32Z", cloth], ["h", "M16 16.5C14 20 13.5 24 13.6 28M24 13.5V28M32 16.5C34 20 34.5 24 34.4 28", accent, 3], ["p", "M4.5 30.5C17 27 31 27 43.5 30.5V40C31 36.8 17 36.8 4.5 40Z", light]],
  wizard: [["p", "M12 34C16 22 19 9 29 3C35 2.5 40 7 41.5 13C37 10.8 33 12 32.5 16C33 22 34.5 28 36.5 34Z", cloth], ["p", "M2.5 37C11 30.5 37 30.5 45.5 37C40 45 8 45 2.5 37Z", cloth], ["h", "M13.5 32.5C20 35 29 35 35.5 32.5", accent, 3.4], ["f", "M24.5 15L26 19.5L30.5 20L27 23L28 27.5L24.3 25L20.4 27.4L21.7 23L18.4 20L22.8 19.6Z", GOLD]],
  tophat: [["p", "M12.5 7C19 4.8 29 4.8 35.5 7L33 35H15Z", NIGHT], ["f", "M14 24.5C20 26.3 28 26.3 34 24.5L33.4 32.5C28 34.3 20 34.3 14.6 32.5Z", accent], ["p", "M3 36C10 31.5 13 33.5 15 34.5C21 36.5 27 36.5 33 34.5C35 33.5 38 31.5 45 36C40 43.5 8 43.5 3 36Z", NIGHT], ["h", "M17.5 9.5L18.5 20", "#6a5c8c", 2.6]],
  helm: [["p", "M24 8C21 1.5 31 -0.5 39 5C35.5 5.5 32 7.5 30 11Z", accent], ["p", "M7.5 30C6 14.5 15 7 24 7C33 7 42 14.5 40.5 30L36 43L29.5 41L31 28.5H17L18.5 41L12 43Z", STEEL], ["k", "M24 7.5V28", "", 2.2], ["h", "M13.5 18C14.5 15 16.5 12.8 19 11.8", "#ffffff", 2.6], ["k", "M12.5 34H12.6M35.4 34H35.5", "", 3.4]],
  glasses: [["l", "M21.5 23.5C23 21.5 25 21.5 26.5 23.5M5 22L2.8 17.5M43 22L45.2 17.5", GOLD, 1.8], ["p", round(13, 26, 8.4), GLASS, 7], ["h", round(13, 26, 8.4), GOLD, 2.4], ["p", round(35, 26, 8.4), GLASS, 7], ["h", round(35, 26, 8.4), GOLD, 2.4], ["h", "M9.5 26C9.8 24 11 22.6 12.6 22.2M31.5 26C31.8 24 33 22.6 34.6 22.2", "#ffffff", 2.4]],
  shades: [["l", "M20 19.5H28M4 19L2.6 15.5M44 19L45.4 15.5", IRON, 1.8], ["p", "M3 17.5C9 16 17 16 22 17.7C22.5 27.5 19 33 12.6 33C6.5 33 3 27.5 3 17.5Z", NIGHT], ["p", "M45 17.5C39 16 31 16 26 17.7C25.5 27.5 29 33 35.4 33C41.5 33 45 27.5 45 17.5Z", NIGHT], ["h", "M8 22L13 20.5M8.8 26L11 25.3M31 22L36 20.5M31.8 26L34 25.3", "#8f7fb8", 2.4]],
  monocle: [["l", "M31 29C37 33 33 38 37.5 41C40 42.6 41 44 41 46", GOLD, 1.8], ["p", round(21, 20, 13), GLASS, 7.4], ["h", round(21, 20, 13), GOLD, 2.8], ["h", "M13.5 19.5C14 15.5 16.7 13 20 12.6", "#ffffff", 2.8]],
  visor: [["p", "M3 16.5C15 11 33 11 45 16.5L43.5 29.5C38 34.5 31 33.5 27.5 28.5H20.5C17 33.5 10 34.5 4.5 29.5Z", "#5ad6cf"], ["h", "M9 20.5C14 18.5 19 17.6 24 17.6M9.6 25L12.5 24", "#e3fffb", 2.6], ["l", "M2.6 19L1 17M45.4 19L47 17", IRON, 2]],
  quiver: [["l", "M17 21L9 5.5M23 19L18.5 2.5M29 17L28.5 2.5", WOOD, 2], ["p", "M6 3L13 4.4L12.4 11L7 9.4Z", CREAM, 2.4], ["p", "M15 1.5L22 0.8L22.6 8L16.8 8.6Z", GOLD, 2.4], ["p", "M25.5 1H32L32 8H25.8Z", CREAM, 2.4], ["p", "M11.5 21L33.5 13.5L41 39C38 44.5 28.5 47.5 22.5 45Z", DARK], ["h", "M14 25L34.5 18", light, 3.6], ["h", "M24 31L36 27M26 38L38 34", "#b97f48", 2.2]],
  backpack: [["p", "M10 9.5C16 5 32 5 38 9.5C39.5 13 38.5 16 36 17.5H12C9.5 16 8.5 13 10 9.5Z", accent], ["p", "M9.5 18C10 14.5 38 14.5 38.5 18L41 40C41 45.5 7 45.5 7 40Z", WOOD], ["p", "M9.5 18C10 14.5 38 14.5 38.5 18L39 27.5C33 32.5 15 32.5 9 27.5Z", DARK], ["p", "M20.5 25.5H27.5V34H20.5Z", GOLD, 2.6], ["h", "M12 38C16 40 20 40.6 24 40.6", "#e8bf8a", 2.4]],
  wings: [["p", "M22 33C18 18 11 8 1.5 6C1.5 14 3 19 6.5 22.5C5.5 22.8 4.6 22.8 3.6 22.6C5 28 8 31.5 12 33C11 33.6 10 33.8 9 33.8C12.5 39.5 18 41.5 23 40.5Z", CREAM], ["p", "M26 33C30 18 37 8 46.5 6C46.5 14 45 19 41.5 22.5C42.5 22.8 43.4 22.8 44.4 22.6C43 28 40 31.5 36 33C37 33.6 38 33.8 39 33.8C35.5 39.5 30 41.5 25 40.5Z", CREAM], ["k", "M7 11.5C12 17 16 25 18 32.5M41 11.5C36 17 32 25 30 32.5", "", 2]],
  staff: [["l", "M13 46L27 15", WOOD, 3.4], ["p", "M23 17.5C17 11 23.5 1 34 3C43.5 5 43 17 34.5 19C30 20 27.5 17.5 28.5 14", DARK], ["p", "M32.5 6L37.5 11L32 16.5L27.5 11Z", GRAPE, 2.6], ["h", "M31 10.5L33 8.6", "#e6d3ff", 2.2]],
  mug: [["l", "M34 21C45 18.5 45 36 34 34.5", WOOD, 3], ["p", "M8 15H35V40C35 45 8 45 8 40Z", WOOD], ["k", "M8.5 22.5C17 24 26 24 34.5 22.5M8.5 37C17 38.5 26 38.5 34.5 37", "", 2.2], ["p", "M5.5 15C5 8.5 11.5 7.5 14.5 10C16.5 4.5 25 4.5 27.5 9.5C32 7 38.5 10 37 16.5C33.5 20 29.5 17.5 28 17.5C26.5 23.5 21 23.5 19.5 18C14 20.5 7 20 5.5 15Z", CREAM]],
  sword: [["p", "M38.5 2.5L45.5 2.5L45 9.5L22 33.5L14.5 26Z", STEEL], ["h", "M41.5 6.5L20 28.5", "#ffffff", 2.2], ["p", "M9 22L26 39L22.5 42.5L5.5 25.5Z", GOLD], ["l", "M13.5 34.5L6.5 41.5", DARK, 3.4], ["p", round(5, 43, 3.2), GOLD, 2.6]],
  shield: [["p", "M24 3C30 7 37 8.5 43.5 8.5C44 25 37 38 24 45.5C11 38 4 25 4.5 8.5C11 8.5 18 7 24 3Z", cloth], ["f", "M24 5C30 8.8 36.5 10.2 42 10.3C42 17 41 22 38.5 27H24Z", accent], ["f", "M24 27H9.5C12.6 34 17.5 39.5 24 43.7Z", accent], ["k", "M24 4V45M7 27H41", "", 2.2], ["p", round(24, 25, 5.4), GOLD, 2.8]],
  fox: [["p", "M5.5 3.5L21 13.5L8 26Z", ORANGE], ["p", "M42.5 3.5L27 13.5L40 26Z", ORANGE], ["f", "M9 9L16 14L10 19.5ZM39 9L32 14L38 19.5Z", PIT], ["p", "M6.5 21C13 11 35 11 41.5 21C40.5 33 32 41 24 45.5C16 41 7.5 33 6.5 21Z", ORANGE], ["f", "M8.2 24.5C15 25.5 21 31 24 43.4C16 38.8 9.5 32.8 8.2 24.5ZM39.8 24.5C33 25.5 27 31 24 43.4C32 38.8 38.5 32.8 39.8 24.5Z", CREAM], ["k", "M17 24.5V25.5M31 24.5V25.5", "", 4.2], ["k", "M22.6 41H25.4", "", 4.6]],
  owl: [["p", "M5 3.5C9 8 16 5.5 24 5.5C32 5.5 39 8 43 3.5C45.5 15 45 30 39 38.5C33.5 46 14.5 46 9 38.5C3 30 2.5 15 5 3.5Z", "#94638a"], ["f", "M14 30C16.5 27.5 31.5 27.5 34 30C34.5 38 30 43.5 24 43.5C18 43.5 13.5 38 14 30Z", "#fbe3c9"], ["p", round(15.5, 19, 7.6), CREAM, 2.6], ["p", round(32.5, 19, 7.6), CREAM, 2.6], ["k", "M16.4 19V19.1M31.6 19V19.1", "", 6.4], ["p", "M20.8 24.5H27.2L24 31Z", GOLD, 2.4], ["h", "M20 35L22 37M26 35L28 37", "#c99fb4", 2]],
  frog: [["p", "M4 27C4 20 8.5 17.5 11 16.8C8.5 6.5 20.5 4 22 13.2C23.3 13 24.7 13 26 13.2C27.5 4 39.5 6.5 37 16.8C39.5 17.5 44 20 44 27C44 38 35 42.5 24 42.5C13 42.5 4 38 4 27Z", MOSS], ["p", round(16, 12.6, 4.2), CREAM, 2.4], ["p", round(32, 12.6, 4.2), CREAM, 2.4], ["k", "M16.4 12.6V12.7M31.6 12.6V12.7", "", 3.4], ["k", "M11.5 27C18 33.5 30 33.5 36.5 27", "", 2.8], ["f", `${round(10.5, 31, 2.3)}${round(37.5, 31, 2.3)}`, "#ff9aa6"]],
  fireflies: [["h", "M6 38C12 36 12 29 18 28M41 12C37 13 38 19 33 20", "#b9a3d8", 2], ["f", round(21, 24, 8.4), "#ffd76f55"], ["f", round(36, 33, 7), "#ffd76f55"], ["f", round(12, 11.5, 6.4), "#ffd76f55"], ["p", round(21, 24, 3.9), GOLD, 2.6], ["p", round(36, 33, 3.3), GOLD, 2.6], ["p", round(12, 11.5, 3), GOLD, 2.6], ["f", round(20, 23, 1.4), "#fff6e6"]],
  leaves: [["p", "M5 20C4 9 13 3 25 5C25 16 17 23 7 21.5Z", MOSS], ["k", "M4.5 24.5L17 12.5", "", 2.2], ["p", "M24 33C25 23 34 18.5 44.5 22C42.5 32 34.5 37.5 26 34.5Z", ORANGE], ["k", "M23 37L35 27", "", 2.2], ["p", "M8 44C7.5 37 12.5 32.5 20 33C20 40 15.5 44.5 9.5 44.2Z", GOLD, 2.8]],
  embers: [["f", round(24, 28, 15), "#ff8a3c44"], ["p", "M23 14C29 19 32 24 31.5 30C31 36 27.5 39 23 39C18 39 14.5 35.5 14.5 30.5C14.5 26 17 24.5 18.5 21C20 23.5 20.5 24.5 21.5 25C23 21.5 23.3 18 23 14Z", "#ff8a3c"], ["f", "M23.4 26C26 29.5 27.5 31 26.8 33.8C26.2 36.4 20 36.4 19.4 33.6C19 31 21.8 29.5 23.4 26Z", GOLD], ["p", "M37 9L40 13L37 17L34 13Z", GOLD, 2.4], ["p", "M9 12L11.6 15.5L9 19L6.4 15.5Z", ORANGE, 2.4], ["p", "M40.5 29L43 32.5L40.5 36L38 32.5Z", ORANGE, 2.4]],
});

/** Something he can wear, in his own colours. */
export function WornArt({ word, look, size = 48 }: { word: WornWord; look: Look; size?: number }) {
  if (word === "bow" || word === "lantern") return <Art name={word} size={size} />;
  return <Bits size={size} bits={things({ accent: look.dyes.accent, light: look.dyes.light, cloth: look.dyes.cloth })[word]} />;
}
/** A nail with nothing on it. */
export const NothingArt = ({ size = 48 }: { size?: number }) => <Bits size={size} bits={[["k", "M24 10V17", "", 6], ["h", "M24 11.5V16", IRON, 2.4], ["h", "M15 26C17 21.5 31 21.5 33 26C35.5 32.5 31.5 38.5 24 38.5C16.5 38.5 12.5 32.5 15 26Z", "#8f7bb0", 2.4]]} />;

const FACE = "M8.5 20C7 35 15 45.5 24 45.5C33 45.5 41 35 39.5 20C38 6.5 10 6.5 8.5 20Z";
/** A mark on a small face in his own skin. */
export function MarkArt({ mark, look, size = 48 }: { mark: MarkWord; look: Look; size?: number }) {
  const a = look.dyes.accent, ink: Bit[] = [["k", "M14.5 23.5C16 21.5 19 21.5 20.5 23.5M27.5 23.5C29 21.5 32 21.5 33.5 23.5", "", 2.6]], mouth: Bit = ["k", "M21 36C23 37.7 25 37.7 27 36", "", 2.4];
  const on: Record<MarkWord, readonly Bit[]> = {
    none: [], freckles: [["h", "M12.6 29.4H12.7M16 31.6H16.1M19 29H19.1M29 29H29.1M32 31.6H32.1M35.4 29.4H35.5M24 28H24.1", "#a5563a", 2.7]], beauty: [["k", "M32.4 30.4H32.5", "", 4]],
    scar: [["h", "M12.5 13.5L20.5 33", "#fff0e6", 3], ["k", "M12.5 13.5L20.5 33M12.3 21L18.4 18.6M15 28L21 25.6", "", 1.7]], plaster: [["p", "M15.5 27.5L31 24L32.4 30L17 33.6Z", CREAM, 2.4], ["f", "M21.6 26.2L26.6 25L27.9 31L22.9 32.2Z", "#e3cfae"]],
    stripes: [["h", "M9.6 28.5L16.4 27.4M10.4 33L16.8 31.4M38.4 28.5L31.6 27.4M37.6 33L31.2 31.4", a, 3]], leaf: [["p", "M27.5 33.5C28 27.5 32.5 25.4 38.6 26C38 32 33.6 35.6 27.5 33.5Z", MOSS, 2.2], ["k", "M28.4 33L34.4 29", "", 1.5]],
    dots: [["h", "M13.4 29H13.5M17.5 30.2H17.6M21.4 29H21.5M26.6 29H26.7M30.5 30.2H30.6M34.6 29H34.7", a, 3.5]], beard: [["p", "M8.8 25.5C9.5 38 16 47.3 24 47.3C32 47.3 38.5 38 39.2 25.5C36 32.5 30.5 32.8 24 32.4C17.5 32.8 12 32.5 8.8 25.5Z", look.face.brow, 2.6], ["h", "M21 38.3C23 39.8 25 39.8 27 38.3", "#fff0e6", 2.4]],
  };
  return <Bits size={size} bits={[["p", FACE, look.dyes.skin], ...on[mark], ...ink, ...(mark === "beard" ? [] : [mouth])]} />;
}

/** One of his eyes, cut by the same numbers as the real one: how far the lid comes down, which way it leans, how long the lashes are. */
export function EyeArt({ shape, brows, look, size = 56 }: { shape: ShapeWord; brows: BrowsWord; look: Look; size?: number }) {
  const id = useId().replace(/\W/g, ""), { cut, slant, size: big, lashes } = SHAPES[shape], { iris, line, brow } = look.face, w = 21 * big, h = 16.5 * big * (1 - cut * 0.36), lean = slant * 7, x = 30, y = 30;
  const L = [x - w, y + lean * 0.5] as const, R = [x + w, y - lean * 0.75] as const, top = `C${f1(x - w * 0.72)} ${f1(y - h * 1.25 + cut * 4)} ${f1(x + w * 0.42)} ${f1(y - h * 1.42 + cut * 2 - lean * 0.4)} ${f1(R[0])} ${f1(R[1])}`, foot = `C${f1(x + w * 0.66)} ${f1(y + h * 0.98)} ${f1(x - w * 0.6)} ${f1(y + h * 1.08)} ${f1(L[0])} ${f1(L[1])}Z`, d = `M${f1(L[0])} ${f1(L[1])}${top}${foot}`, lid = `M${f1(L[0])} ${f1(L[1])}${top}`;
  const tick = (k: number): string => { const px = R[0] - k * 7, py = R[1] - k * 6.4 + (k ? -1 : 0); return `M${f1(px)} ${f1(py)}L${f1(px + 5.6)} ${f1(py - 5.2 - k)}`; };
  return <svg className="s-gear" width={size} height={Math.round(size * 0.86)} viewBox="0 0 60 52" aria-hidden="true" focusable="false"><clipPath id={id}><path d={d} /></clipPath>
    <path d={d} fill="#fffaf4" /><g clipPath={`url(#${id})`}><ellipse cx={31} cy={30.5} rx={11.4} ry={14} fill={INK} /><ellipse cx={31} cy={30.5} rx={9.8} ry={12.4} fill={iris} /><path d="M21 33C24 40 38 40 41 33L41 46H21Z" fill="#ffffff" opacity={0.34} /><ellipse cx={31} cy={29.5} rx={4.6} ry={6.6} fill={INK} /><path d="M18 14H46V23C38 20 26 20 18 23Z" fill={INK} opacity={0.2} /><ellipse cx={27} cy={24.6} rx={3.4} ry={3.9} fill="#fff" /><circle cx={35.4} cy={36} r={1.9} fill="#fff" /></g>
    <path d={d} fill="none" stroke={line} strokeWidth={2.2} strokeLinejoin="round" /><path d={lid} fill="none" stroke={line} strokeWidth={5} strokeLinecap="round" />
    <path d={Array.from({ length: Math.round(lashes * 3) }, (_, k) => tick(k)).join("")} fill="none" stroke={line} strokeWidth={2.8} strokeLinecap="round" />
    <path d={`M${f1(x - w * 0.8)} ${f1(11 + lean * 0.5)}C${f1(x - w * 0.3)} ${f1(5.6)} ${f1(x + w * 0.5)} ${f1(4 - lean * 0.4)} ${f1(x + w * 0.95)} ${f1(9 - lean * 0.5)}`} fill="none" stroke={brow} strokeWidth={3.2 * BROWS[brows]} strokeLinecap="round" /></svg>;
}

const HAIR = (l: Look): readonly Bit[] => [["p", "M31 3C14 4.5 5.5 17 7.5 30C9 40 18 45.5 28 44.5C20.5 39.5 18.5 32 23 25.5C28.5 18 40.5 19.5 43.5 9C40 5 35.5 2.8 31 3Z", l.dyes.hair], ["f", "M9.2 31.5C11 39.5 18 43.8 25.6 43.4C20 39 18.2 34 19.6 29.4C16 32 12.6 32.8 9.2 31.5Z", l.dyes.tips], ["h", "M17 13C13.5 17 12 21.5 12.2 26M26 9C22.5 11 20 13.6 18 17", "#ffffff66", 2.2], ["p", round(36, 34, 7.6), l.dyes.skin, 2.8]];
const COAT = (l: Look): readonly Bit[] => [["p", "M16 40H32V46.5H26L24 43.5L22 46.5H16Z", l.dyes.legs, 2.6], ["p", "M14 7L3.5 14L9.5 25L13 22.5L11.5 41C19 43.5 29 43.5 36.5 41L35 22.5L38.5 25L44.5 14L34 7Z", l.dyes.cloth], ["f", "M12.2 35.5C20 38 28 38 35.8 35.5L36.1 39.7C29 42 19 42 11.9 39.7Z", l.dyes.light], ["k", "M24 18V37", "", 2], ["p", "M12.5 6.5C18 3.5 30 3.5 35.5 6.5C35 13 30 17 24 17C18 17 13 13 12.5 6.5Z", l.dyes.accent, 2.8]];

/** What hangs on the line for each of the slips but his body: always how he is now. */
export function SlipArt({ slip, look, size }: { slip: "hair" | "eyes" | "marks" | "clothes" | "worn"; look: Look; size: number }): ReactNode {
  if (slip === "hair") return <Bits size={size} bits={HAIR(look)} />;
  if (slip === "eyes") return <EyeArt shape={look.face.shape} brows={look.face.brows} look={look} size={size * 1.08} />;
  if (slip === "marks") return <MarkArt mark={look.face.mark} look={look} size={size} />;
  if (slip === "clothes") return <Bits size={size} bits={COAT(look)} />;
  const w = look.worn[0]; return w ? <WornArt word={w} look={look} size={size} /> : <NothingArt size={size} />;
}
