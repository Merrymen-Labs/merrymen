"use client";
/** WHAT MAY STILL BE SPENT: the belt our software lets out, and the wall no order gets over. Each is one sentence, and each opens the page where it is changed. */
import type { ReactNode } from "react";
import { Touch } from "../../kit/touch";
import { useWords } from "../../words";
import { Stonework, Strap } from "./drawn";
import { amount, day, toTheCent, when } from "./figures";
import type { Belt, Wall } from "./pockets";
import { MONEY } from "./words";

type Say = ReturnType<typeof useWords<typeof MONEY>>;
/** `quietAt`: the agent has not been heard from since, so the sum is from then. */
export function beltWords(b: Belt, say: Say, quietAt: number | null, nowMs: number): string {
  const limit = toTheCent(b.limit), used = amount(b.used);
  if (b.limit === null) return say("beltNoLimit"); if (b.used === null) return say("beltOnly", { limit });
  if (quietAt !== null) return say("beltThen", { used, limit, when: when(quietAt, nowMs) });
  if (b.end) return b.easesMs === null ? say("beltEnd") : say("beltEases", { time: when(b.easesMs, nowMs) });
  return `${say(b.atLeast ? "beltLeast" : "belt", { used, limit })}${b.coming > 0 ? ` ${say("beltComing", { more: amount(b.coming) })}` : ""}`;
}
export function wallWords(w: Wall, say: Say): string {
  if (w.each === null) return say("wallUnread"); return w.untilMs === null ? say("wallNoDay", { each: toTheCent(w.each) }) : say("wall", { each: toTheCent(w.each), day: day(w.untilMs, w.untilMs) });
}

export function Limits({ belt, wall, quietAt, nowMs }: { belt: Belt; wall: Wall; quietAt: number | null; nowMs: number }) {
  const say = useWords("money", MONEY);
  return <div className="mny-says">
    <Line art={belt.share === null ? null : <Strap share={belt.share} />}>{beltWords(belt, say, quietAt, nowMs)}</Line>
    <Line art={wall.each === null ? null : <Stonework />}>{wallWords(wall, say)}</Line>
  </div>;
}
const Line = ({ art, children }: { art: ReactNode; children: string }) => <Touch href="/limits" className="mny-line">{art}<span className="mny-line-w">{children}</span></Touch>;
