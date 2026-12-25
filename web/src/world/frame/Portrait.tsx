"use client";
/**
 * SOMEBODY'S PORTRAIT, for every row of the app: the drawn head of the same person who stands at the fire. It is plugged
 * into the kit's `FaceWith`. Until it is drawn, and wherever nothing can be drawn, the paper cut-out stands in its box,
 * so no row ever waits or moves. Where the owner hung up a picture instead, that one stands in the same box as soon as it
 * is here whole; until then, and when it does not come, the face does.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { album, keyOf, moodOf, pixels } from "../engine/portraits";
import { Photo, Shape, type FaceProps } from "../kit/face";
import { useLooks } from "../logic/looks";
import { lostPicture, useHung } from "../logic/pictures";
import { keptLook, type Look } from "../look";

export type Brush = (look: Look, size: number, mood?: string, o?: { shut?: boolean }) => Promise<string>;
const AGAIN_MS = 30_000;
let brush: Promise<Brush> | null = null, not = 0;
/** For tests, and for a page that paints its people another way. */
export function drawWith(b: Brush | null) { brush = b ? Promise.resolve(b) : null; not = 0; }

/** The first portrait waits until the page has said what it has to say. A phone that saves data is not asked to fetch bodies. */
const rested = () => new Promise<void>((ok) => { const idle = window.requestIdleCallback; if (idle) idle(() => ok(), { timeout: 1500 }); else setTimeout(ok, 300); });
function theBrush(): Promise<Brush> {
  if (brush) return brush; const saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  if (saves) return Promise.reject(new Error("saving data")); return (brush = rested().then(() => import("../engine/faces")).then((m) => m.portrait).catch((e) => { brush = null; throw e; }));
}
/** One picture, or null where none can be had just now. After a failure nobody asks again for half a minute. */
async function drawnOf(look: Look, size: number, mood: string | undefined, shut = false): Promise<string | null> {
  const had = album.get(keyOf(look, size, pixels(size), mood, shut)); if (had) return had; if (Date.now() < not) return null;
  try { return await (await theBrush())(look, size, mood, { shut }); } catch { not = Date.now() + AGAIN_MS - 500; return null; }
}

/** Whether a row is on the page or nearly so: a list of sixty draws only the ones somebody can see. */
const seen = new Map<Element, Set<() => void>>(); let eye: IntersectionObserver | null = null;
function whenNear(el: Element | null, f: () => void): () => void {
  if (!el || typeof IntersectionObserver === "undefined") { f(); return () => {}; }
  eye ??= new IntersectionObserver((list) => { for (const x of list) if (x.isIntersecting) { const all = seen.get(x.target); seen.delete(x.target); eye!.unobserve(x.target); for (const g of all ?? []) g(); } }, { rootMargin: "260px 120px" });
  const all = seen.get(el) ?? new Set(); all.add(f); seen.set(el, all); eye.observe(el); return () => { const a = seen.get(el); a?.delete(f); if (a && !a.size) { seen.delete(el); eye?.unobserve(el); } };
}

/** Small lives: a blink every few seconds, a mouth that moves while they talk. On nobody's screen who asked for stillness. */
const calm = () => document.documentElement.hasAttribute("data-calm"), held = (at: [number, number][]) => at.map(([offset, opacity]) => ({ offset, opacity, easing: "step-end" }));
const BLINK = held([[0, 0], [0.93, 1], [0.955, 0], [0.972, 1], [0.99, 0], [1, 0]]), TALK = held([[0, 0], [0.14, 1], [0.27, 0], [0.43, 1], [0.52, 0], [0.66, 1], [0.84, 0], [1, 0]]);
const FULL = { display: "block", width: "100%", height: "100%" } as const, OVER = { ...FULL, position: "absolute", inset: 0, opacity: 0 } as const;

type Shown = { who: string; url: string; more: string | null; new: boolean };
const NOBODY: readonly string[] = [];

export function Portrait({ slug, look, size, mood, drawn }: FaceProps) {
  const other = useLooks(slug && (look === undefined || look === null) ? [slug] : NOBODY), raw = look === undefined || look === null ? (slug ? other(slug) : null) : look, said = raw ? JSON.stringify(raw) : null;
  // The same look written the same way is the same person, however often a list hands it over anew.
  const person = useMemo(() => (said === null ? null : keptLook(JSON.parse(said), slug ?? "")), [said, slug]), who = slug ?? "·", talks = moodOf(mood).say !== undefined, alive = talks || (size >= 54 && moodOf(mood).mood !== "sleep");
  const { src: photo, ask } = useHung(drawn ? null : slug), hangs = photo !== null, box = useRef<HTMLSpanElement>(null), [shown, show] = useState<Shown | null>(() => { const url = person && typeof window !== "undefined" ? album.get(keyOf(person, size, pixels(size), mood)) : null; return url ? { who, url, more: null, new: false } : null; });
  useEffect(() => whenNear(box.current, ask), [ask]);
  useEffect(() => {
    if (!person || hangs) return; let off = false, again: ReturnType<typeof setTimeout> | null = null;
    const draw = async (left: number): Promise<void> => {
      const url = await drawnOf(person, size, mood); if (off) return; if (!url) { if (left) again = setTimeout(() => void draw(left - 1), AGAIN_MS); return; } show((s) => ({ who, url, more: null, new: !s || s.who !== who }));
      // The second picture is a luxury and stands at the end of the line.
      if (!alive) return; const more = talks ? await drawnOf(person, size, "glad") : await drawnOf(person, size, mood, true); if (!off && more) show((s) => (s && s.url === url ? { ...s, more } : s));
    }, stop = whenNear(box.current, () => void draw(3));
    return () => { off = true; stop(); if (again) clearTimeout(again); };
  }, [person, who, size, mood, alive, talks, hangs]);
  // Somebody else's face is never shown while this one is being drawn.
  const now = person && shown?.who === who ? shown : null, more = now?.more ?? null, first = useRef<HTMLImageElement>(null), second = useRef<HTMLImageElement>(null);
  useEffect(() => { if (now?.new && !calm()) first.current?.animate?.([{ opacity: 0, transform: "scale(.86)" }, { opacity: 1, offset: 0.45 }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(.3,1.5,.5,1)" }); }, [now?.who, now?.new]);
  useEffect(() => { if (!more || calm()) return; const a = second.current?.animate?.(talks ? TALK : BLINK, { duration: talks ? 1100 : 5300, iterations: Infinity, delay: -(seedOf(who) % 53) * 100 }); return () => a?.cancel(); }, [more, talks, who]);
  return <span ref={box} style={{ position: "relative" }} data-face>{photo ? <Photo slug={who} src={photo} dim={moodOf(mood).mood === "sleep"} onGone={() => lostPicture(photo)} /> : now ? <><img ref={first} src={now.url} alt="" draggable={false} decoding="sync" style={FULL} onError={() => show(null)} />{more ? <img ref={second} src={more} alt="" draggable={false} style={OVER} /> : null}</> : <Shape slug={slug} />}</span>;
}
const seedOf = (s: string) => { let n = 7; for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0; return n; };
