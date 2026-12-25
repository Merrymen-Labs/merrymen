"use client";
/**
 * THE LINE WITH THE SIX SLIPS. On each hangs how he is now. One is taken in the hand; the peg above it holds it fast, and
 * then the die leaves that part of him alone: when it is thrown the others flutter and this one hangs still.
 */
import { useEffect, useRef } from "react";
import { Face } from "../../../kit";
import { dice, f1, INK, useSize } from "../../../kit/hand";
import { cx, Touch } from "../../../kit/touch";
import { useFrame } from "../../../frame/frame";
import type { Look } from "../../../look";
import type { Speak } from "../figures";
import { SlipArt } from "./gear";
import { SLIPS, type Pins, type Slip } from "./parts";

const SAG = 9;
/** A clothes peg. Held fast it is gilded and stands straight; loose it sits askew. */
const Peg = ({ held }: { held: boolean }) => <svg className="s-peg-a" viewBox="0 0 26 40" width={22} height={34} aria-hidden="true" focusable="false"><path d="M6 3C9 1.6 11 1.8 12.4 3L12 37C9.4 38.4 7 38 5 36.6Z" fill={held ? "#ffc93c" : "#c98f55"} stroke={INK} strokeWidth={2.8} strokeLinejoin="round" /><path d="M20 3C17 1.6 15 1.8 13.6 3L14 37C16.6 38.4 19 38 21 36.6Z" fill={held ? "#ffdf86" : "#dfae76"} stroke={INK} strokeWidth={2.8} strokeLinejoin="round" /><path d="M4.4 17.5C10 15.6 16 15.6 21.6 17.5" fill="none" stroke={INK} strokeWidth={5.6} strokeLinecap="round" /><path d="M4.8 17.4C10 15.7 16 15.7 21.2 17.4" fill="none" stroke={held ? "#fff6e6" : "#8b93a5"} strokeWidth={2.2} strokeLinecap="round" /></svg>;

export function Slips({ look, slip, pins, thrown, onSlip, onPin, say }: { look: Look; slip: Slip; pins: Pins; /** Counted up with every throw of the die. */ thrown: number; onSlip: (s: Slip) => void; onPin: (s: Slip) => void; say: Speak }) {
  const [ref, { w }] = useSize<HTMLDivElement>(), { calm, wide } = useFrame(), art = wide ? 64 : 46, seen = useRef(thrown);
  useEffect(() => {
    if (thrown === seen.current) return; seen.current = thrown; if (calm) return;
    ref.current?.querySelectorAll<HTMLElement>("[data-slip]").forEach((e, i) => { if (e.dataset.held) return; const a = e.querySelector<HTMLElement>(".s-slip-t"), k = i % 2 ? 1 : -1; a?.animate?.([{ transform: "none" }, { transform: `rotate(${17 * k}deg) translateY(-3px)`, offset: 0.16 }, { transform: `rotate(${-13 * k}deg)`, offset: 0.38 }, { transform: `rotate(${8 * k}deg)`, offset: 0.6 }, { transform: `rotate(${-4 * k}deg)`, offset: 0.8 }, { transform: "none" }], { duration: 900 + dice(i, 3) * 260, delay: i * 26, easing: "ease-in-out" }); });
  }, [thrown, calm, ref]);
  const y = (i: number) => SAG * (1 - ((i + 0.5) / SLIPS.length * 2 - 1) ** 2), cord = w ? `M-24 6C${f1(w * 0.3)} ${SAG * 1.36 + 6} ${f1(w * 0.7)} ${SAG * 1.36 + 6} ${w + 24} 6` : "";
  return <div className="s-slips" ref={ref} role="group" aria-label={say("mir_parts")}>
    <svg className="s-slips-cord" width={w} height={26} aria-hidden="true"><path d={cord} className="s-rope-ink" /><path d={cord} className="s-rope-in" /><path d={cord} className="s-rope-tw" /></svg>
    {SLIPS.map((id, i) => { const held = pins.has(id), name = say(`mir_${id}`); return <div key={id} data-slip={id} data-held={held || undefined} className={cx("s-slip", id === slip && "is-on")} style={{ paddingTop: f1(y(i)) + "px" }}>
      <Touch role="switch" checked={held} label={say("mir_keep", { part: name })} sound="clack" className="s-peg" onPress={() => onPin(id)}><Peg held={held} /></Touch>
      <Touch pressed={id === slip} sound="cloth" className="s-slip-t" onPress={() => onSlip(id)}><span className="s-slip-a">{id === "body" ? <Face slug={null} look={look} size={art + 4} /> : <SlipArt slip={id} look={look} size={art} />}</span><span className="s-slip-n">{name}</span></Touch>
    </div>; })}
  </div>;
}
