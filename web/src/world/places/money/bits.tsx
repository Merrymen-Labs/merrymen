"use client";
/** WHAT EVERY PAGE OF THIS PLACE IS MADE OF: boards beside each other, gold words under them, and one small thing with its picture. */
import { useEffect, useRef, type ReactNode } from "react";
import { useFrame, useOwner } from "../../frame/frame";
import { Art, Gold, type ArtName } from "../../kit";
import { cx } from "../../kit/touch";
import { useWords } from "../../words";
import { MONEY } from "./words";

export const Boards = ({ children }: { children: ReactNode }) => <div className="mny-two">{children}</div>;
export const Golds = ({ children }: { children: ReactNode }) => <p className="mny-golds">{children}</p>;
/** One step back: to the coin, the note or the page this was opened from. Whoever came straight here lands at the front of the place. */
export function Back() { const say = useWords("money", MONEY), f = useFrame(); return <Gold onPress={f.back}>{say("back")}</Gold>; }
/** Something small that wants an eye, with its own picture beside it. `sways`: it is still going on. */
export function Line({ art, children, sways, live }: { art: ArtName; children: ReactNode; sways?: boolean; live?: boolean }) {
  return <div className={cx("mny-note", sways && "mny-sways")} role={live ? "status" : undefined}><Art name={art} size={34} /><p>{children}</p></div>;
}
/** What the agent is called here. One that nobody has named yet is still somebody's. */
export function useAgentName(): string { const o = useOwner(), say = useWords("money", MONEY); return o.mine?.name ?? o.stoppedAgent?.name ?? say("yours"); }
/** Another piece of the same page is read from its beginning. */
export function useFromTop(what: string) { useEffect(() => { document.querySelector(".fhill")?.scrollTo({ top: 0 }); }, [what]); }
/** Asked again and again while `on`, and never for a page nobody looks at. What it asks with may be another function every time: the beat goes on. */
export function useEvery(ms: number, on: boolean, ask: () => void) { const now = useRef(ask); now.current = ask; useEffect(() => { if (!on) return; const id = setInterval(() => { if (!document.hidden) now.current(); }, ms); return () => clearInterval(id); }, [ms, on]); }
export { useStay } from "../../frame/frame";
