"use client";
/**
 * WHAT STANDS ABOVE THE HILL: the thing's name in letters as big as the sky lets them be, behind him, and a layer that
 * feels a finger pull sideways. Words and hill move together because both hang on the same number.
 */
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { play } from "../../kit";
import { wideOf } from "../../kit/hand";
import { useFrame } from "../../frame/frame";
import type { Reel } from "./reel";

/** Letters of these scripts may stand apart from each other; those of others belong together and come as one word. */
const APART = /^[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{N}\p{P}\p{Z}\p{S}ー]+$/u;
const em = (text: string) => { const { n, m } = wideOf(text); return { n: n - [...text].length * 0.012 + 0.1, m }; };

/** One name in the sky, in one line or two, all lines equally big. The reader's own word for it stands in the hill, so this one is only for the eye. */
export const SkyWord = memo(function SkyWord({ text, land }: { text: string; land: boolean }) {
  const lines = text.split("|"), wide = lines.map(em).reduce((a, b) => (a.n + a.m > b.n + b.m ? a : b)); let k = 0;
  return <div className="s-word mw-big mw-name" data-land={land || undefined} data-lines={lines.length} style={{ "--n": wide.n.toFixed(3), "--m": wide.m.toFixed(2) } as CSSProperties}>
    {lines.map((line, j) => <p key={j} className="mw-big-tap"><span className="mw-big-in">{APART.test(line) ? [...line].map((c, i) => <span key={i} className="s-ltr" style={{ "--i": k++, "--r": `${(((i * 37 + j * 11) % 9) - 4) * 1.6}deg` } as CSSProperties}>{c === " " ? " " : c}</span>) : <span className="s-ltr" style={{ "--i": k++ } as CSSProperties}>{line}</span>}</span></p>)}
  </div>;
});

/** The present one, the one before and the one after. They slide with the finger and lean into it. */
export function SkyWords({ reel, names }: { reel: Reel; names: readonly string[] }) {
  const box = useRef<HTMLDivElement>(null), { w, wall } = useFrame(), [near, setNear] = useState(() => reel.round(reel.x)), [landed, setLanded] = useState(() => reel.round(reel.x)), gap = Math.max(300, (w - wall) * 0.92), all = names.length;
  useEffect(() => reel.hear((x, v) => {
    const i = reel.round(x); setNear(i); if (!reel.isHeld && i === reel.to && Math.abs(reel.off(i, x)) < 0.12 && Math.abs(v) < 5) setLanded(i);
    for (const el of box.current?.children ?? []) { const d = reel.off(Number((el as HTMLElement).dataset.i), x), a = Math.abs(d), s = (el as HTMLElement).style; s.transform = `translate3d(${(d * gap).toFixed(1)}px,${(a * a * 26).toFixed(1)}px,0) rotate(${(d * 7).toFixed(2)}deg)`; s.opacity = String(Math.max(0, 1 - a * 1.25)); s.visibility = a > 0.85 ? "hidden" : "visible"; }
  }), [reel, gap, names, near]);
  // The present one stands last: it is the one that says how far down the words reach.
  const shown = useMemo(() => [...new Set([(near - 1 + all) % all, (near + 1) % all, near])], [near, all]);
  return <div className="s-sky" ref={box} aria-hidden="true">{shown.map((i) => <div key={i} data-i={i} data-near={near === i || undefined} className="s-skyw"><SkyWord text={names[i]!} land={landed === i} /></div>)}</div>;
}

/** What lies in the sky and can be touched, under this point. */
const inSky = (x: number, y: number): HTMLElement | null => { for (const el of document.elementsFromPoint(x, y)) { const b = el.closest<HTMLElement>(".finsky :is(a,button,input)"); if (b) return b; } return null; };

/**
 * THE FINGER ON THE PICTURE. Sideways it pulls; a short touch goes on to whatever lies there, as if nothing were in
 * between. It is never the only way: the rope below does the same, and so do the arrow keys.
 */
export function Pull({ onGrab, onDrag, onDrop, onTap }: { onGrab(): void; onDrag(dx: number, t: number): void; onDrop(): void; /** Nothing lay under the finger: how far across the picture it was, 0 to 1. */ onTap?(at: number): void }) {
  const { world, touched, w, wall } = useFrame(), from = useRef<{ x: number; y: number; t: number; pulls: boolean } | null>(null), now = useRef({ onGrab, onDrag, onDrop, onTap }); now.current = { onGrab, onDrag, onDrop, onTap };
  const end = (e: PointerEvent<HTMLDivElement>, off: boolean) => {
    const a = from.current; from.current = null; world.poke("up", e.clientX, e.clientY); if (!a) return; if (a.pulls) { now.current.onDrop(); delete e.currentTarget.dataset.pulls; return; } if (off || e.timeStamp - a.t > 600 || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 12) return;
    const word = inSky(e.clientX, e.clientY); if (word) { word.focus(); word.click(); return; } const id = world.poke("tap", e.clientX, e.clientY); if (!touched(id, e.clientX, e.clientY)) now.current.onTap?.(e.clientX / Math.max(1, w - wall));
  };
  return <div className="s-pull" aria-hidden="true"
    onPointerDown={(e) => { if (e.button) return; from.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, pulls: false }; world.poke("down", e.clientX, e.clientY); }}
    onPointerMove={(e) => {
      const a = from.current; if (!a) { const id = world.poke("move", e.clientX, e.clientY); if (e.pointerType === "mouse") e.currentTarget.style.cursor = id || inSky(e.clientX, e.clientY) ? "pointer" : ""; return; }
      const dx = e.clientX - a.x, dy = e.clientY - a.y; if (!a.pulls) { if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy)) { world.poke("move", e.clientX, e.clientY); return; } a.pulls = true; a.x = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.dataset.pulls = ""; now.current.onGrab(); play("rustle", 0.5); }
      now.current.onDrag(e.clientX - a.x, e.timeStamp);
    }}
    onPointerUp={(e) => end(e, false)} onPointerCancel={(e) => end(e, true)} />;
}
