"use client";
/** WHAT THEY SAY, beside their head: on its right, or on its left in a low window, where they stand to the right themselves. */
import type { ReactNode } from "react";
import { useFrame } from "../../frame/frame";
import { Pin } from "../../frame/hill";
import { Big, Bubble } from "../../kit";
import { LYING } from "./front";
import { short } from "./short";
import type { Drawn } from "./stand";

/** `tight`: hardly any sky over the hill, so it hangs a little lower and its letters are smaller. */
export function Beside({ id, seed, drawn, tight, children }: { /** Another one, or other words: a new piece of paper. */ id: string; seed: string | number; drawn: Drawn; tight?: boolean; children: string }): ReactNode {
  const { wide, low, w, h } = useFrame(), still = drawn === "painted", left = !wide && low > 0, small = tight || low === 2;
  const dx = wide ? (still ? 144 : /* they are small there, and the board to connect hangs near */ h < 560 ? 44 : 74) : left ? (still ? Math.round(w * asideOf(low)) - 70 : -42) : (small ? 30 : 44) - (still ? 6 : 0);
  return <Pin at="me" up={left ? (h < LYING ? -0.16 : low === 2 ? -0.28 : -0.12) : small ? -0.36 : -0.19} dx={dx} else={{ x: 0.6, y: 0.45 }}>
    <div className={["fi-say", left && "fi-say-left", small && "fi-say-low"].filter(Boolean).join(" ")} key={id}><Bubble tail={left ? "right" : "left"} at={low === 2 && left ? 22 : undefined} seed={seed} small={!wide}>{children}</Bubble></div>
  </Pin>;
}

/** Their name in the sky. Beside them there is half a window: a name that would shrink to small print on one line stands on two. */
export function Called({ name, size, label = name }: { name: string; size: number; label?: string }): ReactNode {
  const { wide, low } = useFrame(); if (wide || low !== 1 || [...name].length <= 13) return <Big tone="name" size={size} label={label}>{name}</Big>;
  return <p className="fi-called"><span className="mw-sr">{label}</span><span aria-hidden="true">{short(name, 30)}</span></p>;
}

/** The same piece of paper under their name, where that stands beside them. */
export const Under = ({ id, seed, children }: { id: string; seed: string | number; children: string }): ReactNode => <div className="fi-say fi-say-under" key={id}><Bubble tail="right" at={20} seed={seed} small>{children}</Bubble></div>;

/** How far right of the middle they stand in a low window, as a part of its width. Where nothing can be drawn, a head is looked for in the middle. */
export const asideOf = (low: 0 | 1 | 2): number => (low === 1 ? 0.2 : low === 2 ? 0.14 : 0);
