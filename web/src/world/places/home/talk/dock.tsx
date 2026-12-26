"use client";
/**
 * ONE LINE AND ONE HORN. Written words go off with the arrow, spoken ones with the finger; where something is written the
 * arrow lies in the horn's place. It stands still at the foot of the hill, whatever the hill does.
 */
import { useEffect, useRef, type CSSProperties, type HTMLAttributes, type RefObject } from "react";
import { useFrame } from "../../../frame/frame";
import { Quill, useCalm } from "../../../kit";
import { ear, useVoice } from "../../../logic/useVoice";
import { useWords } from "../../../words";
import { LINE } from "./arrive";
import { HornButton, isOpen, type Ended } from "./horn";
import { HOMETALK } from "./words";

export const LONGEST = 2000;

export function Dock({ box, name, value, onChange, onSend, onEnd, onGoing, going, busy, onTyping, lifted, keep, beside }: {
  box: RefObject<HTMLDivElement | null>; name: string; value: string; onChange: (v: string) => void; onSend: () => void; onEnd: (how: Ended) => void; onGoing: (going: boolean) => void; going: boolean; busy: boolean;
  onTyping: (on: boolean) => void; /** So much of the window is covered by a keyboard. Null: none is up. */ lifted: number | null; /** What keeps that keyboard up while something else is pressed. */ keep?: HTMLAttributes<HTMLDivElement>; /** It stands beside the words, not under them. */ beside?: boolean;
}) {
  const { w, wide, wall } = useFrame(), { state, canHear } = useVoice(), say = useWords("talk", HOMETALK), open = isOpen(state), empty = value.trim() === "", horn = canHear && (empty || open);
  /** The longer hint needs room for itself and for the pen, which stands before it or behind it. */
  const roomy = !beside && (wide ? wall - 178 : w - 122) >= 250;
  return <div ref={box} {...keep} className="t-dock" data-beside={beside || undefined} data-open={open || undefined} data-horn={horn || undefined} style={lifted === null ? undefined : ({ bottom: `${lifted}px` } as CSSProperties)}
    // Esc leaves the line first, and only then the page. Enter where nothing is written sends nothing, and starts no second line either.
    onKeyDown={(e) => { const line = e.target as HTMLElement; if (line.id !== LINE) return; if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); line.blur(); } else if (e.key === "Enter" && empty && !e.nativeEvent.isComposing) e.preventDefault(); }}>
    <div className="t-dock-line" inert={open}>
      <Quill id={LINE} value={value} onChange={onChange} label={say("writeLabel", { name })} quiet placeholder={say(canHear && roomy ? "hint" : "hintWrite")} lines={4} max={LONGEST} onSend={empty ? undefined : onSend} busy={busy} sendLabel={say("sendIt")} onFocus={() => onTyping(true)} onBlur={() => onTyping(false)} />
    </div>
    {open ? <div className="t-dock-hears" aria-hidden="true">{going ? null : <p>{say(state.kind === "listening" && state.how === "tap" ? "tapEnd" : "letGo")}</p>}<VoiceLine /></div> : null}
    {horn ? <HornButton className="t-dock-horn" size={wide ? 92 : w <= 340 ? 68 : 80} label={say("hornLabel", { name })} endLabel={say("hornEnd")} onEnd={onEnd} onGoing={onGoing} /> : null}
  </div>;
}

const N = 46;
/** The line one writes on, while somebody talks: what is loud runs along it, away from the horn. Kept still, it only gets heavier. */
function VoiceLine() {
  const path = useRef<SVGPathElement>(null), calm = useCalm();
  useEffect(() => {
    const past = new Array<number>(N).fill(0); let t = 0;
    const draw = () => {
      const p = path.current; if (!p) return; if (calm) { p.setAttribute("d", "M3 34H297"); p.style.strokeWidth = String(3.6 + past[0]! * 7); return; }
      const at = (i: number): [number, number] => [297 - (i * 294) / (N - 1), 34 + Math.sin(i * 1.05 - t * 0.42) * past[i]! * 30 * Math.sin((Math.PI * (i + 1.5)) / (N + 2)) ** 0.6 + Math.sin(i * 0.4) * 0.9]; let d = `M${at(0).map((x) => x.toFixed(1)).join(" ")}`;
      for (let i = 1; i < N - 1; i++) { const [x, y] = at(i), [a, b] = at(i + 1); d += `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + a) / 2).toFixed(1)} ${((y + b) / 2).toFixed(1)}`; } p.setAttribute("d", d);
    };
    draw(); return ear.onLevel((l) => { past.pop(); past.unshift(Math.min(1, l)); t++; draw(); });
  }, [calm]);
  return <svg viewBox="0 0 300 68" preserveAspectRatio="none" focusable="false"><path ref={path} /></svg>;
}
