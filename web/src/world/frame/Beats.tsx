"use client";
/**
 * WHAT THE PAGE DRAWS WHILE HE PERFORMS: flat colours and speed lines behind him, the coin's letters slamming in, a shout
 * in front, and torn paper round his eyes. None of it says anything the sentence does not say, so none of it is read out.
 */
import { useEffect, useRef, useState } from "react";
import type { Beat } from "../engine/acts";

/** Wedges running out from a point, uneven as a pen makes them. The same every time. */
const RAYS = (seed: number) => {
  let a = 0, d = "", s = seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  while (a < 360) { const w = 0.5 + r() * 2.4, from = 24 + r() * 26, m = ((a + w / 2) * Math.PI) / 180, p = (q: number, l: number) => `${(100 + Math.cos((q * Math.PI) / 180) * l).toFixed(1)} ${(100 + Math.sin((q * Math.PI) / 180) * l).toFixed(1)}`; d += `M${(100 + Math.cos(m) * from).toFixed(1)} ${(100 + Math.sin(m) * from).toFixed(1)}L${p(a, 190)}L${p(a + w, 190)}Z`; a += w + 1.2 + r() * 5.2; }
  return d;
};
const RAY = [RAYS(11), RAYS(29)];
const TORN = "M0 14L22 9L41 13L70 7L96 12L128 6L151 11L186 8L210 13L243 7L270 11L301 6L330 12L352 8L380 13L400 9V26H0Z";

export type Shown = { flash?: { a: string; b: string; id: number }; lines?: { colour: string; id: number }; slam?: { text: string; colour: string; id: number }; shout?: { text: string; id: number }; eyes?: { top: number; tall: number; id: number } };
/** Remembers what is up and takes it down again when its time is over. */
export function useBeats(words: { got: string; sold: string; sent: string }) {
  const [up, setUp] = useState<Shown>({}), n = useRef(0), clocks = useRef<ReturnType<typeof setTimeout>[]>([]), say = useRef(words); say.current = words;
  useEffect(() => () => { for (const c of clocks.current) clearTimeout(c); }, []);
  const beat = useRef((b: Beat) => {
    if (b.kind === "sound" || b.kind === "voice" || b.kind === "line") return; if (b.kind === "clear") { for (const c of clocks.current) clearTimeout(c); clocks.current = []; setUp({}); return; }
    const id = ++n.current, key = b.kind, one: Shown = b.kind === "flash" ? { flash: { a: b.colours[0], b: b.colours[1], id } } : b.kind === "lines" ? { lines: { colour: b.colour, id } } : b.kind === "slam" ? { slam: { text: b.text, colour: b.colour, id } } : b.kind === "shout" ? { shout: { text: say.current[b.text], id } } : { eyes: { top: b.top, tall: b.tall, id } };
    setUp((u) => ({ ...u, ...one })); clocks.current.push(setTimeout(() => setUp((u) => (u[key]?.id === id ? { ...u, [key]: undefined } : u)), b.secs * 1000));
  });
  return [up, beat.current] as const;
}
/** Between the sky and the country. */
export function BeatsBehind({ up }: { up: Shown }) {
  return <div className="fbeat" aria-hidden="true">
    {up.flash ? <i key={up.flash.id} className="fbeat-flash" style={{ "--a": up.flash.a, "--b": up.flash.b } as React.CSSProperties} /> : null}
    {up.lines ? <svg key={up.lines.id} className="fbeat-rays" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" style={{ color: up.lines.colour }}>{RAY.map((d, i) => <path key={i} d={d} />)}</svg> : null}
    {up.slam ? <b key={up.slam.id} className="fbeat-slam" style={{ color: up.slam.colour, "--n": Math.max(3, up.slam.text.length) } as React.CSSProperties}>{up.slam.text}</b> : null}
  </div>;
}
/** In front of the country. */
export function BeatsFront({ up }: { up: Shown }) {
  return <div className="fbeat front" aria-hidden="true">
    {up.eyes ? <div key={up.eyes.id} className="fbeat-eyes" style={{ top: up.eyes.top, height: up.eyes.tall }}><svg viewBox="0 0 400 26" preserveAspectRatio="none"><path d={TORN} /></svg><i /><svg viewBox="0 0 400 26" preserveAspectRatio="none"><path d={TORN} /></svg></div> : null}
    {up.shout ? <b key={up.shout.id} className="fbeat-shout">{up.shout.text}</b> : null}
  </div>;
}
