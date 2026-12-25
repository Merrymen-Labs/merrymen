"use client";
/**
 * SEVEN DAYS AS ARROWS. Every trade that went through stands in the ground of its day, every order that did not lies there,
 * and what was practice is plain wood. They come flying in one after the other. The list under it says the same in words, so
 * this is only looked at.
 */
import { useMemo, type CSSProperties, type RefObject } from "react";
import { dice, ruled, useSize } from "../../../kit/hand";
import { displayLocale } from "@/lib/format";
import type { OwnerTrade } from "../../../logic/owner-feed";
import { nights } from "../../../logic/at";
import { didNot, wentThrough, type Show } from "./days";
import { useWords } from "../../../words";
import { HILLS } from "./words";

const DAYS = 7, H = 80, GROUND = 54, STAND = 6, LIE = 3;
interface Arrow { x: number; lean: number; wood: boolean; side: OwnerTrade["side"]; at: number }
interface Column { x: number; stand: Arrow[]; lie: Arrow[]; more: number; name: string; today: boolean }

export function Week({ all, nowMs, show }: { all: readonly OwnerTrade[]; nowMs: number; show: Show }) {
  const say = useWords("hills", HILLS), [box, { w }] = useSize<HTMLDivElement>(), today = say("today");
  const cols = useMemo(() => {
    const names = new Intl.DateTimeFormat(displayLocale() === "en" ? "en-GB" : displayLocale(), { weekday: "short" }), wide = w / DAYS; let n = 0;
    // From noon to noon, so that the night the clocks change does not name a day twice.
    const noon = (ago: number) => { const d = new Date(nowMs); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ago); return d; };
    return Array.from({ length: DAYS }, (_, i): Column => {
      const ago = DAYS - 1 - i, mine = all.filter((t) => t.atMs !== null && nights(t.atMs, nowMs) === ago), up = mine.filter(wentThrough).reverse(), down = mine.filter(didNot), x = wide * (i + 0.5), seen = up.slice(-STAND), r = (k: number) => dice(i + 3, k), room = Math.min(9.5, (wide - 12) / Math.max(1, seen.length));
      return { x, name: ago ? names.format(noon(ago)) : today, today: ago === 0, more: up.length - seen.length,
        stand: seen.map((t, j) => ({ x: x + (j - (seen.length - 1) / 2) * room, lean: (r(j + 1) - 0.5) * 34, wood: t.outcome === "paper", side: t.side, at: n++ })), lie: down.slice(0, LIE).map((t, j) => ({ x: x + (i < 4 ? -1 : 1) * (6 + r(j + 21) * 6), lean: (i < 4 ? 1 : -1) * (77 + j * 8 + r(j + 31) * 6), wood: t.outcome === "paper", side: t.side, at: n++ })) };
    });
  }, [all, nowMs, w, today]);
  return <div className="hl-week" ref={box as RefObject<HTMLDivElement>} data-show={show} aria-hidden="true">
    {w > 0 && <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} focusable="false">
      <path className="hl-week-g" d={ruled(w, 41)} transform={`translate(0 ${GROUND - 3})`} />
      {cols.map((c, i) => <g key={i}>
        {c.lie.map((a) => <One key={`l${a.at}`} a={a} y={GROUND - 3} lies />)}{c.stand.map((a) => <One key={`s${a.at}`} a={a} y={GROUND + 3} />)}
        {c.more > 0 && <text className="hl-week-m" x={c.x} y={4} textAnchor="middle">+{c.more}</text>}
        <text className="hl-week-d" data-today={c.today || undefined} x={c.x} y={H - 5} textAnchor="middle">{c.name}</text></g>)}
    </svg>}
  </div>;
}

/** Its head is in the ground, or the whole of it lies there. */
function One({ a, y, lies }: { a: Arrow; y: number; lies?: boolean }) {
  const long = lies ? 27 : 36;
  return <g transform={`translate(${a.x.toFixed(1)} ${y}) rotate(${a.lean.toFixed(1)})`}><g className={lies ? "hl-arrow hl-arrow-l" : "hl-arrow"} data-wood={a.wood || undefined} data-side={a.side ?? undefined} style={{ "--i": Math.min(a.at, 24) } as CSSProperties}>
    <path d={`M0 0V${-long}`} stroke="#120f12" strokeWidth={6} strokeLinecap="round" /><path className="hl-arrow-s" d={`M0 0V${-long}`} strokeWidth={2.6} strokeLinecap="round" />
    <path className="hl-arrow-f" d={`M0 ${-long + 12}L-6 ${-long + 6}V${-long - 6}L0 ${-long - 1}L6 ${-long - 6}V${-long + 6}Z`} stroke="#120f12" strokeWidth={2.2} strokeLinejoin="round" /><path d={`M0 ${-long + 10}V${-long - 1}`} stroke="#120f12" strokeWidth={1.4} />
  </g></g>;
}
