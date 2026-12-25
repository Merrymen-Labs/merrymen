"use client";
/**
 * WHERE THE COUNTRY IS DRAWN. The sky is ordinary page; the country arrives after the first words are read, and until
 * then, or for ever where nothing can be drawn, the painted one stands there. Touches fall through the empty part of the
 * page onto this layer, which asks the world what lies under the finger and tells the page. What stands there in the very
 * first moments is a picture of the same place that came with the page (before.tsx).
 */
import { useEffect, useRef, useState } from "react";
import type { Beat } from "../engine/acts";
import type { SkyNow } from "../engine/world";
import { mouth, play, rest, shout, utter } from "../kit";
import { BeatsBehind, BeatsFront, useBeats, type Shown } from "./Beats";
import { Before } from "./before";
import type { Door } from "./door";
import { useFrame } from "./frame";
import { moveSky, Sky } from "./Sky";

/** Before anything else, whether it is worth trying: no country on a phone that saves data, or where the owner wants things to stand still, or where it was lost a moment ago. */
export type Paint = "drawn" | "painted" | "waiting";
const LOST = "merrymen.world.lost";
function canDraw(): boolean {
  try { const at = Number(sessionStorage.getItem(LOST)); if (at && Date.now() - at < 10 * 60_000) return false; } catch { /* no memory, no matter */ }
  const net = (navigator as { connection?: { saveData?: boolean } }).connection; if (net?.saveData) return false;
  const c = document.createElement("canvas"), gl = c.getContext("webgl2", { failIfMajorPerformanceCaveat: true }); if (!gl) return false; gl.getExtension("WEBGL_lose_context")?.loseContext(); return true;
}

export function Stage({ grey, words, onPaint }: { grey?: boolean; words: { got: string; sold: string; sent: string }; onPaint?: (p: Paint) => void }) {
  const f = useFrame(), door = f.world as Door, canvas = useRef<HTMLCanvasElement>(null), still = useRef<HTMLCanvasElement>(null), sky = useRef<HTMLDivElement>(null), [paint, setPaint] = useState<Paint>("waiting"), [shown, beat] = useBeats(words), [ready, setReady] = useState(false), [settled, setSettled] = useState(false);
  // Until the country is there the stylesheet says where the sun stands. The engine knows better: it may slide there, once.
  useEffect(() => { if (!ready) return; const t = setTimeout(() => setSettled(true), 900); return () => clearTimeout(t); }, [ready]);
  const calm = useRef(f.calm); calm.current = f.calm; const tall = useRef(f.h); tall.current = f.h; /* asking the window for it, for every picture, makes a phone lay the whole page out each time */ const tell = useRef(onPaint); tell.current = onPaint; const loud = useRef(words); loud.current = words;
  useEffect(() => {
    let off = false, quit: (() => void) | null = null; const set = (p: Paint) => { if (off) return; setPaint(p); tell.current?.(p); };
    const onSky = (s: SkyNow) => { if (sky.current) moveSky(sky.current, s, tall.current); }, onBeat = (b: Beat) => {
      if (b.kind === "sound") { play(b.name as never); return; } if (b.kind === "voice") { if (b.name) utter(b.name, b); else rest(); return; }
      if (b.kind === "shout") shout(loud.current[b.text], b.text === "got" ? "aha" : undefined); beat(b);
    };
    const painted = async () => { const m = await import("../engine/still"); if (off || !still.current) return; door.let(new m.Painted(still.current, { calm: () => calm.current, onSky, onBeat, onReady: () => { if (!off) setReady(true); } })); set("painted"); };
    const drawn = async () => {
      const m = await import("../engine/world"); if (off || !canvas.current) return; let gone = false;
      const lost = (why: string) => { if (gone || off) return; gone = true; console.warn("[merrymen] the drawn world stopped:", why); try { sessionStorage.setItem(LOST, String(Date.now())); } catch { /* as above */ } setReady(false); door.close(); void painted(); };
      try { door.let(new m.Drawn(canvas.current, { calm: () => calm.current, onSky, onBeat, mouth, onReady: () => { if (!off && !gone) setReady(true); }, onLost: lost })); set("drawn"); } catch (e) { lost(e instanceof Error ? e.message : "start"); }
    };
    // The words come first: the country is fetched when the page has been drawn once and has a moment.
    const go = () => { if (!off) void (canDraw() ? drawn() : painted()).catch(() => { if (!off) void painted().catch(() => {}); }); }, idle = window.requestIdleCallback; if (idle) { const id = idle(go, { timeout: 900 }); quit = () => window.cancelIdleCallback(id); } else { const id = setTimeout(go, 180); quit = () => clearTimeout(id); }
    return () => { off = true; quit?.(); door.close(); };
  }, [door, beat]);
  return <>
    <div className="fsky-hold" data-first={!settled || undefined}><Sky box={sky} grey={grey} /></div>
    <BeatsBehind up={shown} />
    <Hush up={shown} />
    <Before there={ready} />
    <canvas ref={canvas} className="fworld" hidden={paint === "painted"} data-ready={(ready && paint === "drawn") || undefined} aria-hidden="true" />
    <canvas ref={still} className="fworld" hidden={paint !== "painted"} data-ready={(ready && paint === "painted") || undefined} aria-hidden="true" />
    <Glass door={door} />
    <BeatsFront up={shown} />
  </>;
}

/** While letters slam in or the sky flashes, the number behind him is not there. */
function Hush({ up }: { up: Shown }) { const on = !!(up.slam || up.flash); useEffect(() => { document.documentElement.toggleAttribute("data-beat", on); return () => document.documentElement.removeAttribute("data-beat"); }, [on]); return null; }

/** What is written in the sky stands behind him, and so behind the glass too: a touch on it is handed through. */
const inSky = (x: number, y: number): HTMLElement | null => { for (const el of document.elementsFromPoint(x, y)) { const b = el.closest<HTMLElement>(".finsky :is(a,button)"); if (b) return b; } return null; };

/** The page's touch on the picture. Nothing here is needed to use the app: whatever a thing in the picture does is also a word or a button on the page. */
function Glass({ door }: { door: Door }) {
  const { touched } = useFrame(), from = useRef<{ x: number; y: number; t: number } | null>(null);
  return <div className="fglass" aria-hidden="true"
    onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }; door.poke("down", e.clientX, e.clientY); }}
    onPointerMove={(e) => { const id = door.poke("move", e.clientX, e.clientY); if (e.pointerType === "mouse") e.currentTarget.style.cursor = id || inSky(e.clientX, e.clientY) ? "pointer" : ""; }}
    onPointerUp={(e) => { const a = from.current; from.current = null; door.poke("up", e.clientX, e.clientY); if (!a || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 12 || e.timeStamp - a.t > 600) return; const word = inSky(e.clientX, e.clientY); if (word) { word.click(); return; } const id = door.poke("tap", e.clientX, e.clientY); touched(id, e.clientX, e.clientY); }}
    onPointerCancel={() => { from.current = null; door.poke("off", 0, 0); }} />;
}
