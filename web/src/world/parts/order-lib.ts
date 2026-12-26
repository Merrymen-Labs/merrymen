"use client";
/** What every card and receipt needs: its age, a clock, and the way it comes onto the page. */
import { useEffect, useRef, useState, type RefObject } from "react";
import { displayLocale } from "@/lib/format";
import type { Proposal } from "@/terminal/chat-controller";
import { useFrame } from "../frame/frame";
import { useQuiet } from "../frame/show";

/** When each question was first seen. Held by the question itself, so it is forgotten with it. */
const born = new WeakMap<Proposal, number>();
/** Starts a question's two minutes. Called by whatever is always on the page, so that a question put where no card is drawn ages too. */
export function noteQuestion(p: Proposal | null): void { if (p && !born.has(p)) born.set(p, Date.now()); }
export const ageOf = (p: Proposal) => born.get(p) ?? Date.now();

export function useClock(everyMs: number): number {
  const [now, set] = useState(() => Date.now()); useEffect(() => { const id = setInterval(() => set(Date.now()), everyMs); return () => clearInterval(id); }, [everyMs]); return now;
}
/** How long ago, in the reader's own language: "now", "40s ago", "3min ago". In steps, so that it does not run while somebody reads. */
export function agoOf(atMs: number, nowMs: number): string {
  const s = Math.max(0, Math.floor((nowMs - atMs) / 1000)), [n, unit] = s < 10 ? [0, "second"] as const : s < 60 ? [Math.floor(s / 10) * 10, "second"] as const : s < 3600 ? [Math.floor(s / 60), "minute"] as const : s < 86_400 ? [Math.floor(s / 3600), "hour"] as const : [Math.floor(s / 86_400), "day"] as const;
  return new Intl.RelativeTimeFormat(displayLocale(), { numeric: "auto", style: "narrow" }).format(-n, unit);
}
export const shortOf = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;

/** While a card is still finding out what it says, it grows. For so long it is kept in view, and then never moved again under a hand. */
const GROWS_MS = 1800;
/** A card is said aloud and brought into view, and while it is there nothing is acted out over it. */
export function useCardComes(words: string, quiet: boolean): RefObject<HTMLDivElement | null> {
  const box = useRef<HTMLDivElement>(null), { tell, calm } = useFrame(); useQuiet(true, "yes card");
  useEffect(() => {
    tell(words); const el = box.current; if (quiet || !el) return; const see = () => el.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" }); see();
    if (typeof ResizeObserver === "undefined") return; const eye = new ResizeObserver(see); eye.observe(el); const rest = () => { clearTimeout(stop); eye.disconnect(); removeEventListener("wheel", rest); removeEventListener("pointerdown", rest, true); }, stop = setTimeout(rest, GROWS_MS); addEventListener("wheel", rest, { passive: true }); addEventListener("pointerdown", rest, true); return rest;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return box;
}
