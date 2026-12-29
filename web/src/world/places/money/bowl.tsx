"use client";
/** THE BOWL his thinking is fed from. How full it is says only this much: there is some, there is none, or nobody can see it. */
import { INK } from "../../kit/hand";

export function Bowl({ level }: { level: "low" | "spent" | "unread" }) {
  return <svg className="mny-bowl" viewBox="0 0 220 158" width={220} height={158} aria-hidden="true" focusable="false">
    <ellipse cx={110} cy={146} rx={74} ry={9} fill={INK} opacity={0.3} />
    <path d="M20 58C22 108 58 142 110 142C162 142 198 108 200 58Z" fill="#a56a3a" stroke={INK} strokeWidth={4} strokeLinejoin="round" /><path d="M36 92C58 104 82 109 110 109C138 109 162 104 184 92M58 120C74 127 92 130 110 130" fill="none" stroke="#7d4a2b" strokeWidth={3.4} strokeLinecap="round" />
    <ellipse cx={110} cy={58} rx={90} ry={26} fill="#c98a4b" stroke={INK} strokeWidth={4} /><clipPath id="mny-in"><ellipse cx={110} cy={59} rx={77} ry={19} /></clipPath><ellipse cx={110} cy={59} rx={77} ry={19} fill="#5b3420" />
    <g clipPath="url(#mny-in)">{level === "low" && <><ellipse cx={110} cy={72} rx={56} ry={12} fill="#ffc93c" stroke={INK} strokeWidth={3} /><path d="M84 70Q96 66 108 69M120 74Q130 72 138 74" fill="none" stroke="#fff1c2" strokeWidth={3} strokeLinecap="round" /></>}{level === "spent" && <path d="M78 70Q110 80 142 69" fill="none" stroke="#7d4a2b" strokeWidth={3} strokeLinecap="round" />}</g><ellipse cx={110} cy={59} rx={77} ry={19} fill="none" stroke={INK} strokeWidth={3.4} />
    {level === "low" && <g className="mny-steam" fill="none" stroke="#d8cbe8" strokeWidth={4.4} strokeLinecap="round"><path d="M92 44C84 35 100 28 91 15" /><path d="M126 42C118 33 134 26 125 11" /></g>}
    {level === "spent" && <g strokeLinecap="round" strokeLinejoin="round"><path d="M118 66L186 16" stroke={INK} strokeWidth={12} /><path d="M118 66L186 16" stroke="#e0a868" strokeWidth={6} /><path d="M96 70C96 60 110 54 122 60C124 70 110 80 96 70Z" fill="#e0a868" stroke={INK} strokeWidth={3.4} /></g>}
    {level === "unread" && <g strokeLinejoin="round" strokeLinecap="round"><path d="M12 62C40 34 82 26 112 27C146 28 184 38 208 62C204 74 200 82 194 88C186 78 180 84 172 92C160 82 150 88 140 98C126 86 112 92 100 99C90 88 78 86 68 94C58 84 48 82 38 90C28 82 18 74 12 62Z" fill="#b9a3d8" stroke={INK} strokeWidth={4} /><path d="M60 46C72 58 74 72 70 82M112 40C110 56 104 74 101 84M158 48C150 60 146 74 142 84" fill="none" stroke="#8f7bb0" strokeWidth={3.4} /></g>}
  </svg>;
}
