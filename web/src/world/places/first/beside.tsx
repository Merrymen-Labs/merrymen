"use client";
/** WHAT THEY SAY, beside their head: on its right, or on its left in a low window, where they stand to the right themselves. */
import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { useFrame } from "../../frame/frame";
import { Pin } from "../../frame/hill";
import { Big, Bubble } from "../../kit";
import { LYING } from "./front";
import { short } from "./short";

const useIt = typeof window === "undefined" ? useEffect : useLayoutEffect;
/** Words in even lines leave half of a paper empty: it is cut as wide as its longest line, and once more when the letters have come. */
function useCut(words: string): RefObject<HTMLDivElement | null> {
  const box = useRef<HTMLDivElement>(null), { w } = useFrame();
  useIt(() => {
    const p = box.current?.querySelector<HTMLElement>(".mw-bubble-p"); if (!p) return; let gone = false;
    const cut = () => { if (gone) return; p.style.width = ""; let end = 0; for (const x of p.querySelectorAll<HTMLElement>(".mw-bubble-w")) end = Math.max(end, x.offsetLeft + x.offsetWidth); if (end) p.style.width = `${Math.ceil(end + parseFloat(getComputedStyle(p).paddingRight)) + 1}px`; };
    cut(); void document.fonts?.ready.then(cut); return () => { gone = true; };
  }, [words, w]);
  return box;
}

type Paper = { /** Another one, or other words: a new piece of paper. */ id: string; seed: string | number; /** What hangs under it. It takes no room from the paper. */ more?: ReactNode; children: string };
/** `tight`: hardly any sky over the hill, so it hangs a little lower and its letters are smaller. `answer`: all of it stands there at once, the page itself has it read out, and this is what happens when it has been said. */
export function Beside({ id, seed, tight, answer, more, children }: Paper & { tight?: boolean; answer?: () => void }): ReactNode {
  const { wide, low, h } = useFrame(), box = useCut(children), left = !wide && low > 0, small = tight || low === 2;
  const dx = wide ? (/* they are small there, and the board to connect hangs near */ h < 560 ? 44 : 74) : left ? -42 : small ? 30 : 44;
  return <Pin at="me" up={left ? (h < LYING ? -0.16 : low === 2 ? -0.28 : -0.12) : small ? -0.36 : -0.19} dx={dx} else={{ x: 0.6, y: 0.45 }}>
    <div ref={box} className={["fi-say", left && "fi-say-left", small && "fi-say-low"].filter(Boolean).join(" ")} key={id}><Bubble tail={left ? "right" : "left"} at={low === 2 && left ? 22 : undefined} seed={seed} small={!wide} whole={!!answer} silent={!!answer} onEnd={answer}>{children}</Bubble>{more}</div>
  </Pin>;
}

/** Their name in the sky. Beside them there is half a window: a name that would shrink to small print on one line stands on two. */
export function Called({ name, size, label = name }: { name: string; size: number; label?: string }): ReactNode {
  const { wide, low } = useFrame(); if (wide || low !== 1 || [...name].length <= 13) return <Big tone="name" size={size} label={label}>{name}</Big>;
  return <p className="fi-called"><span className="mw-sr">{label}</span><span aria-hidden="true">{short(name, 30)}</span></p>;
}

/** The same piece of paper under their name, where that stands beside them. */
export function Under({ id, seed, more, children }: Paper): ReactNode { const box = useCut(children); return <div ref={box} className="fi-say fi-say-under" key={id}><Bubble tail="right" at={20} seed={seed} small>{children}</Bubble>{more}</div>; }

