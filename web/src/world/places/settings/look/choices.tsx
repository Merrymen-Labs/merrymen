"use client";
/**
 * WHAT ONE CAN CHOOSE FROM on the slip that is held: paints on a wooden palette with a brush lying in the one he wears,
 * and things one can take in the hand. A choice is a row of drawn things; the arrow keys walk along it.
 */
import { useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Face, Gold } from "../../../kit";
import { stepIn } from "../../../kit/edge-words";
import { blob, INK, useSize } from "../../../kit/hand";
import { cx, Touch } from "../../../kit/touch";
import { useFrame } from "../../../frame/frame";
import type { BodyWord, BrowsWord, Look, MarkWord, Place, ShapeWord, WornWord } from "../../../look";
import type { Speak } from "../figures";
import { colour } from "../tell";
import type { Word } from "../words";
import { EyeArt, MarkArt, NothingArt, WornArt } from "./gear";
import { BODIES, BROW_WORDS, CLOTHS, GARMENTS, hairsOffered, IRISES, MARKS, offered, PLACES, SHAPE_WORDS, SKINS, TIPS, withBody, withBrows, withDye, withHair, withIris, withMark, withShape, withWorn, WORN, wornAt, type Garment, type Slip } from "./parts";

export type Choose = (from: Element, change: (l: Look) => Look, paint: string, at: "head" | "chest") => void;
type Item<T> = { id: T; name: string; art: ReactNode };

/** A row of things of which he has one. `shown`: their names stand under them. */
function Pick<T extends string>({ label, items, value, onPick, kind, shown }: { label: string; items: readonly Item<T>[]; value: T | null; onPick: (id: T, el: Element) => void; kind: "paint" | "thing" | "who"; shown?: boolean }) {
  const box = useRef<HTMLDivElement>(null), { wide } = useFrame(), at = items.findIndex((i) => i.id === value);
  const pick = (k: number, focus: boolean) => { const i = items[k], el = box.current?.querySelectorAll<HTMLElement>('[role="radio"]')[k]; if (!i || !el) return; if (focus) el.focus(); if (i.id !== value) onPick(i.id, el); };
  const n = items.length, cols = kind === "paint" ? (n <= 9 ? n : Math.ceil(n / 2)) : wide ? (n <= 4 ? n : Math.ceil(n / 2)) : n <= 7 ? n : 5;
  return <div ref={box} className="s-pickrow" data-kind={kind} data-many={!wide && kind === "thing" && cols > 5 ? "" : undefined} style={{ "--cols": cols } as CSSProperties} role="radiogroup" aria-label={label} onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => { const k = [...e.currentTarget.querySelectorAll('[role="radio"]')].indexOf((e.target as Element).closest('[role="radio"]')!), to = k < 0 ? null : stepIn(e.key, k, items.length); if (to === null) return; e.preventDefault(); e.stopPropagation(); pick(to, true); }}>
    {items.map((i, k) => <Touch key={i.id} role="radio" checked={i.id === value} tab={k === Math.max(0, at) ? 0 : -1} label={i.name} sound="tick" className={cx("s-one", i.id === value && "is-his")} onPress={() => pick(k, false)}>{i.art}{shown ? <span className="s-one-n">{i.name}</span> : null}</Touch>)}
  </div>;
}

/** A lump of paint. The brush lies in the one he has. */
function Dab({ paint, seed, his, size }: { paint: string; seed: number; his: boolean; size: number }) {
  return <svg className="s-dab" viewBox="-3 -3 50 50" width={size} height={size} aria-hidden="true" focusable="false"><path d={blob(40, 38, seed + 3, { n: 9, rough: 0.075, square: 2.1 })} transform="translate(1 3)" fill={paint} stroke={INK} strokeWidth={3} strokeLinejoin="round" /><path d="M9 17C10 12.5 13.5 9.6 18 8.8" fill="none" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" />
    {his && <g className="s-brush"><path d="M20 24L40 -1" stroke={INK} strokeWidth={8.4} strokeLinecap="round" /><path d="M27 15.4L40 -1" stroke="#ffc93c" strokeWidth={4} strokeLinecap="round" /><path d="M16 29C15.5 24.5 18 20.5 22 18L27 22C25 26.5 21 29.5 16 29Z" fill="#fff1d6" stroke={INK} strokeWidth={2.6} strokeLinejoin="round" /></g>}</svg>;
}
/** The palette lies on the hill: wood, a hole for the thumb, and as many rows of paint as it takes. */
function Palette({ children }: { children: ReactNode }) {
  const [ref, { w, h }] = useSize<HTMLDivElement>(); return <div className="s-palette" ref={ref}>{w > 0 && <svg width={w} height={h + 6} viewBox={`0 0 ${w} ${h + 6}`} aria-hidden="true" focusable="false"><path d={blob(w - 6, h - 6, 5, { n: 14, rough: 0.012, square: 5.5 })} transform="translate(3 8)" fill="#8a5a2c" stroke={INK} strokeWidth={3.4} /><path d={blob(w - 6, h - 6, 5, { n: 14, rough: 0.012, square: 5.5 })} transform="translate(3 3)" fill="#d9a868" stroke={INK} strokeWidth={3.4} /><path d={`M24 ${h * 0.2}C${w * 0.3} ${h * 0.14} ${w * 0.5} ${h * 0.24} ${w * 0.78} ${h * 0.16}M30 ${h * 0.86}C${w * 0.24} ${h * 0.9} ${w * 0.5} ${h * 0.82} ${w * 0.86} ${h * 0.88}`} fill="none" stroke="#c18e4f" strokeWidth={2.6} strokeLinecap="round" /></svg>}{children}</div>;
}
function Paints({ label, list, value, onPick, say }: { label: string; list: readonly string[]; value: string; onPick: (paint: string, el: Element) => void; say: Speak }) {
  const { wide } = useFrame(), words = list.map((p) => say(colour(p))), items = list.map((p, i) => { const same = words.slice(0, i).filter((w) => w === words[i]).length; return { id: p, name: same ? say("mir_nth", { name: words[i]!, n: same + 1 }) : words[i]!, art: <Dab paint={p} seed={i} his={p === value} size={wide ? 58 : 44} /> }; });
  return <Palette><Pick kind="paint" label={label} items={items} value={value} onPick={onPick} /></Palette>;
}
/** The parts of a slip that have several, as golden words. */
function Pieces<T extends string>({ items, value, onPick, label, prefix, say }: { items: readonly T[]; value: T; onPick: (id: T) => void; label: string; prefix: string; say: Speak }) {
  return <p className="s-pieces" role="group" aria-label={label}>{items.map((i) => <Gold key={i} small current={i === value} onPress={() => onPick(i)}>{say(`${prefix}${i}` as Word)}</Gold>)}</p>;
}

const HAIR_PARTS = ["hair", "tips", "skin"] as const, EYE_PARTS = ["shape", "iris", "brows"] as const;
/** What each slip lies open at. */
export type Parts = { hair: (typeof HAIR_PARTS)[number]; eyes: (typeof EYE_PARTS)[number]; clothes: Garment; worn: Place };
/** Whoever comes back to the scarf finds the scarf. */
let last: Parts = { hair: "hair", eyes: "shape", clothes: "cloth", worn: "head" };
export const lastParts = (): Parts => last;
export const keepPart = <S extends keyof Parts>(slip: S, part: Parts[S]): Parts => (last = { ...last, [slip]: part });

export function Choices({ slip, look, parts, onPart, choose, say }: { slip: Slip; look: Look; parts: Parts; onPart: <S extends keyof Parts>(slip: S, part: Parts[S]) => void; choose: Choose; say: Speak }) {
  const { wide } = useFrame(), { hair, eyes: eye, clothes: cloth, worn: place } = parts, big = wide ? 142 : 88, mid = wide ? 92 : 52;
  if (slip === "body") return <><Pick<BodyWord> kind="who" shown label={say("mir_body")} value={look.body} onPick={(b, el) => choose(el, (l) => withBody(l, b), look.dyes.cloth, "chest")} items={BODIES.map((b) => ({ id: b, name: say(`mir_b_${b}`), art: <Face slug={null} look={withBody(look, b)} size={big} mood={b === look.body ? "glad" : undefined} /> }))} /><p className="s-means">{say("mir_body_m")}</p></>;
  if (slip === "hair") { const hairs = hairsOffered(look); return <><Pieces say={say} prefix="mir_h_" label={say("mir_hair")} items={HAIR_PARTS} value={hair} onPick={(h) => onPart("hair", h)} />
    {hair === "hair" ? <Paints key="hair" say={say} label={say("mir_h_hair")} list={hairs.map((h) => h.hair)} value={look.dyes.hair} onPick={(p, el) => { const h = hairs.find((x) => x.hair === p)!; choose(el, (l) => withHair(l, h), p, "head"); }} />
      : <Paints key={hair} say={say} label={say(`mir_h_${hair}`)} list={offered(hair === "tips" ? TIPS : SKINS, look.dyes[hair])} value={look.dyes[hair]} onPick={(p, el) => choose(el, (l) => withDye(l, hair, p), p, "head")} />}</>; }
  if (slip === "eyes") return <><Pieces say={say} prefix="mir_e_" label={say("mir_eyes")} items={EYE_PARTS} value={eye} onPick={(e) => onPart("eyes", e)} />
    {eye === "iris" ? <Paints say={say} label={say("mir_e_iris")} list={offered(IRISES, look.face.iris)} value={look.face.iris} onPick={(p, el) => choose(el, (l) => withIris(l, p), p, "head")} />
      : eye === "shape" ? <Pick<ShapeWord> kind="thing" shown label={say("mir_e_shape")} value={look.face.shape} onPick={(s, el) => choose(el, (l) => withShape(l, s), look.face.iris, "head")} items={SHAPE_WORDS.map((s) => ({ id: s, name: say(`mir_s_${s}`), art: <EyeArt shape={s} brows={look.face.brows} look={look} size={mid + 6} /> }))} />
        : <Pick<BrowsWord> kind="thing" shown label={say("mir_e_brows")} value={look.face.brows} onPick={(b, el) => choose(el, (l) => withBrows(l, b), look.face.brow, "head")} items={BROW_WORDS.map((b) => ({ id: b, name: say(`mir_w_${b}`), art: <EyeArt shape={look.face.shape} brows={b} look={look} size={mid + 14} /> }))} />}</>;
  if (slip === "marks") return <Pick<MarkWord> kind="thing" shown label={say("mir_marks")} value={look.face.mark} onPick={(m, el) => choose(el, (l) => withMark(l, m), look.dyes.skin, "head")} items={MARKS.map((m) => ({ id: m, name: say(`mir_m_${m}`), art: <MarkArt mark={m} look={look} size={mid} /> }))} />;
  if (slip === "clothes") return <><Pieces say={say} prefix="mir_c_" label={say("mir_clothes")} items={GARMENTS} value={cloth} onPick={(g) => onPart("clothes", g)} /><Paints key={cloth} say={say} label={say(`mir_c_${cloth}`)} list={offered(CLOTHS, look.dyes[cloth])} value={look.dyes[cloth]} onPick={(p, el) => choose(el, (l) => withDye(l, cloth, p), p, "chest")} /></>;
  const his = wornAt(look, place), all = [null, ...(WORN[place] as readonly WornWord[])];
  return <><Pieces say={say} prefix="mir_p_" label={say("mir_worn")} items={PLACES} value={place} onPick={(p) => onPart("worn", p)} />
    <Pick<string> key={place} kind="thing" shown label={say(`mir_p_${place}`)} value={his ?? "-"} onPick={(w, el) => choose(el, (l) => withWorn(l, place, w === "-" ? null : (w as WornWord)), look.dyes.accent, place === "head" || place === "face" ? "head" : "chest")} items={all.map((w) => ({ id: w ?? "-", name: w ? say(`mir_x_${w}`) : say("mir_x_none"), art: w ? <WornArt word={w} look={look} size={mid} /> : <NothingArt size={mid} /> }))} /></>;
}
