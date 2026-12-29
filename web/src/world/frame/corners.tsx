"use client";
/** WHAT HANGS FROM THE TOP: on the left the iron lantern that burns as long as the permission does, on the right the rope that stops everything. */
import { useEffect, useRef, type ReactNode } from "react";
import { feel } from "@/lib/shell";
import { Art, Plate, play } from "../kit";
import { buzz } from "../kit/touch";
import { useWords } from "../words";
import { WORLD } from "../words-world";
import { useFrame } from "./frame";
import { clamp, Cord, HTML, Lamp, LANTERN_BOX, onBeat, ROPE_BOX } from "./tools";

/** The name of the house, until there is a lantern to hang in its place. */
export function Mark() { const say = useWords("world", WORLD); return <a className="fmark mw-touch" href="/home" aria-label={`merrymen, ${say("home").toLocaleLowerCase()}`}><Art name="mark" size={21} /><b>merrymen</b></a>; }

export function Lantern({ left, whole, state, word, until, href }: { /** Days, or null when it was not read. */ left: number | null; whole: number; state: "lit" | "low" | "dark" | "unknown"; /** "12 days" */ word: string; /** "to 23 Jan" */ until?: string; href: string }) {
  const svg = useRef<SVGSVGElement>(null), lamp = useRef<Lamp | null>(null), { calm, go } = useFrame();
  useEffect(() => { const l = (lamp.current = new Lamp(svg.current!)); return onBeat((dt) => l.tick(dt, calm)); }, [calm]);
  useEffect(() => { const l = lamp.current; if (!l) return; l.out = state === "dark" || state === "unknown"; l.life = left === null ? 0.6 : clamp(left / Math.max(1, whole)); }, [left, whole, state, calm]);
  return (
    <a className="flamp mw-touch" data-tour="lantern" data-state={state} href={href} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); lamp.current?.push(); play("tick", 0.6); go(href); }} onPointerEnter={() => lamp.current?.push(0.9)}>
      <svg ref={svg} viewBox={LANTERN_BOX} aria-hidden="true" dangerouslySetInnerHTML={HTML.lantern} />
      <span className="flamp-w"><b>{word}</b>{until && <i>{until}</i>}</span>
    </a>
  );
}

/** One touch rings it. Not when it is let go: a second finger on the glass, or a slip, must never swallow a stop. */
export function Rope({ word, label, dead, pale = dead, deafMs = 1500, onRing }: { word: string; label: string; /** It hangs there and says how it is, and does nothing. */ dead?: boolean; /** Not red: it answers, but it does not stop anything right now. */ pale?: boolean; deafMs?: number; onRing: () => void }) {
  const svg = useRef<SVGSVGElement>(null), cord = useRef<Cord | null>(null), { calm, wide } = useFrame(), born = useRef(-1e9), grab = useRef<{ x: number; y: number } | null>(null), rang = useRef(-1e9);
  useEffect(() => { const c = (cord.current = new Cord(svg.current!, wide ? 12.5 : 7.6, calm)); return onBeat((dt) => c.tick(dt, calm)); }, [calm, wide]);
  useEffect(() => { const t = svg.current?.querySelector("text"); if (t) { t.textContent = word; t.setAttribute("font-size", String(Math.min(25, Math.round(136 / Math.max(4, word.length))))); } svg.current?.querySelector(".fcord-sign")?.setAttribute("fill", pale ? "#6a5f7c" : "#e8394a"); }, [word, pale, calm, wide]);
  // What changes its meaning takes no touch that was meant for what it said before.
  // The first touch of all is always heard: somebody may open the app for nothing but this.
  const said = useRef(word + dead); useEffect(() => { if (said.current === word + dead) return; said.current = word + dead; born.current = performance.now(); }, [dead, word]);
  const ring = () => { if (dead || performance.now() - born.current < deafMs || performance.now() - rang.current < 700) return; rang.current = performance.now(); cord.current?.ring(); play("creak"); buzz(40); feel("tap"); onRing(); };
  return (
    <button type="button" className="fcord mw-rope" data-tour="stop" aria-label={label} aria-disabled={dead || undefined}
      onPointerDown={(e) => { if (e.button) return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* gone already */ } grab.current = { x: e.clientX, y: e.clientY }; ring(); }}
      onPointerMove={(e) => { const g = grab.current, c = cord.current; if (g && c) c.pull = { x: clamp(e.clientX - g.x, -46, 40), y: clamp(e.clientY - g.y, -14, 92) }; }}
      onPointerUp={() => { grab.current = null; if (cord.current) cord.current.pull = null; }} onPointerCancel={() => { grab.current = null; if (cord.current) cord.current.pull = null; }}
      onClick={(e) => { if (e.detail === 0) ring(); }}>
      <svg ref={svg} viewBox={ROPE_BOX} aria-hidden="true" dangerouslySetInnerHTML={HTML.rope} />
    </button>
  );
}

/** For a visitor: the way in hangs where the rope will be. It opens the way in itself, and not the meeting before it: most who press it have one already. */
export function ConnectPlate({ children, href = "/create#connect" }: { children: ReactNode; href?: string }) { return <div className="fconnect"><Plate small href={href}>{children}</Plate></div>; }
