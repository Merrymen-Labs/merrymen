/** WHAT EACH WAY AND EACH RECORD FLIES: its two colours are the same on the field, beside its name and on its land. None of them is the gold of what can be touched, the red of the Stop, or the green and rose of a gain and a loss. And how its money is written. */
import { usd, usdFixed } from "@/lib/format";
import { lookOf, type Look } from "../../look";
import type { RecordKey } from "./record-read";
import type { WayKey } from "./yard-read";
import type { YARD } from "./words";

export const DYES: Record<WayKey | RecordKey, { cloth: string; accent: string }> = {
  trencher: { cloth: "#ff9d5c", accent: "#fff1d6" }, "trencher-thrift": { cloth: "#ffc7a3", accent: "#d9632f" }, "sharp-fall": { cloth: "#74b4ff", accent: "#e8f3ff" }, learner: { cloth: "#5fd0c5", accent: "#1f6f7d" }, "coin-flip": { cloth: "#cbb0ff", accent: "#7a55c7" },
  patient: { cloth: "#fff1d6", accent: "#8b5a2b" }, results: { cloth: "#8fa2ff", accent: "#2f3d9e" }, day: { cloth: "#b9b3c7", accent: "#5d5670" },
};
const LOOKS = new Map<string, Look>((Object.keys(DYES) as (keyof typeof DYES)[]).map((k) => { const l = lookOf(`yard.${k}`), { cloth, accent } = DYES[k]; return [`yard.${k}`, { ...l, face: { ...l.face, iris: cloth }, dyes: { ...l.dyes, cloth, accent, tips: cloth, light: cloth } }]; }));
export const flagId = (k: keyof typeof DYES): string => `yard.${k}`;
export const wayLook = (id: string): Look => LOOKS.get(id) ?? lookOf(id);

/** The words of each way: what it is called, and how it buys. */
export const NAMES: Record<WayKey, { name: keyof typeof YARD; is: keyof typeof YARD }> = { trencher: { name: "trencher", is: "trencherIs" }, "trencher-thrift": { name: "thrift", is: "thriftIs" }, "sharp-fall": { name: "fall", is: "fallIs" }, learner: { name: "learner", is: "learnerIs" }, "coin-flip": { name: "flip", is: "flipIs" } };

/** A round sum without its cents, and a large one too: $100, $2.50, $138.02, $12,346. */
export const plainUsd = (n: number): string => (Number.isInteger(n) || Math.abs(n) >= 10_000 ? usdFixed(n, 0) : usd(n));
/** On a small tag: whole dollars, and cents only where there is little else. */
export const tagUsd = (n: number): string => usdFixed(n, n < 10 && !Number.isInteger(n) ? 2 : 0);
/** "+$27.96", "−$1.16": both are written with their sign, and equally large. */
export const signedUsd = (n: number): string => `${n > 0 ? "+" : n < 0 ? "−" : ""}${usd(Math.abs(n))}`;
