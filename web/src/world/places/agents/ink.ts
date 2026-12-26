/** THE COLOUR A NAME IS WRITTEN IN: something its owner really wears, made light enough to be read on the hill. Pure. */
import { apart, lightness, type Look } from "../../look";

const HILL = "#3a2450", CREAM = "#fff6e6", GOLD = "#ffc93c";
const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a: string, b: string, k: number) => { const x = parts(a), y = parts(b); return "#" + x.map((v, i) => Math.round(v + (y[i]! - v) * k).toString(16).padStart(2, "0")).join(""); };
const colourful = (hex: string) => { const p = parts(hex); return Math.max(...p) - Math.min(...p); };

/** Gold means "can be touched", so nobody's name is written in it. */
export function inkOf(look: Look): string {
  const { accent, tips, cloth, light } = look.dyes, all = [accent, tips, look.face.iris, cloth, light].map((c) => { let ink = c; for (let k = 0.15; lightness(ink) < 0.68 && k < 0.8; k += 0.1) ink = mix(c, CREAM, k); return ink; });
  const fit = all.filter((c) => apart(c, HILL) > 260 && apart(c, GOLD) > 170); return (fit.length ? fit : all).reduce((a, b) => (colourful(b) > colourful(a) + 24 ? b : a));
}
