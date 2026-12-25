"use client";
/** WHOM MINE LISTENS TO wears a thin cord with a knot in it, wherever their face stands in a list: a piece of the string between the two cups. */
import type { ReactNode } from "react";
import { useWired } from "@/components/WiredProvider";
import { INK } from "../../kit/hand";
import { useWords } from "../../words";
import { AGENTS } from "./words";

const CORD = "M9 41C14 55 25 62.5 36 62C46 61.5 56 54 60 41", KNOT = "M36 57.5C40 57 42 60 40.5 63.5C38.5 67 33 66.5 32 63C31 60 33 57.8 36 57.5Z", ENDS = "M34 65C32 69 28 71 25.5 74M39 65C41.5 68.5 42.5 71 45.5 73.5";
/** Who wears it, and never `mine` itself. `said` puts it into the label of a row whose words stand in place of everything drawn in it. */
export function useTied(mine: string | null | undefined) {
  const say = useWords("agents", AGENTS), { wired } = useWired(), on = (slug: string | null | undefined) => !!slug && slug !== mine && wired.includes(slug);
  return { on, said: (slug: string | null | undefined, words: string) => (on(slug) ? `${words}${/\p{P}$/u.test(words) ? "" : "."} ${say("tiedSaid")}` : words) };
}
export function Tied({ on, children }: { on: boolean; children: ReactNode }) {
  const say = useWords("agents", AGENTS); if (!on) return <>{children}</>;
  return <span className="ag-tied" title={say("tied")}>{children}<svg viewBox="0 0 70 78" aria-hidden="true" focusable="false" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={`${CORD}${ENDS}`} stroke={INK} strokeWidth={7.4} /><path d={`${CORD}${ENDS}`} stroke="#fff6e6" strokeWidth={3.2} /><path d={KNOT} fill="#fff6e6" stroke={INK} strokeWidth={2.6} />
  </svg><span className="mw-sr">{say("tied")}</span></span>;
}
