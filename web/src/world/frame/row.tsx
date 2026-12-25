"use client";
/** THE ROW: four places and, between them, him. At Home you talk to him there; everywhere else he brings you home. */
import { useEffect, useRef, type ReactNode } from "react";
import { Art, Face, type ArtName } from "../kit";
import { cx, Touch } from "../kit/touch";
import { useFrame } from "./frame";
import { Feather, Horn, HORN, HORN_BOX, onBeat, QUILL, QUILL_BOX, type HornState } from "./tools";

function Spot({ href, art, name, here, tour }: { href: string; art: ArtName; name: string; here: boolean; tour: string }) {
  return <span data-tour={tour}><Touch href={href} className={cx("fspot", here && "is-here")} current={here ? "page" : undefined} sound="wood"><Art name={art} size={38} /><span className="fspot-n">{name}</span></Touch></span>;
}

export type RowWords = { market: string; agents: string; money: string; settings: string; home: string; row: string };
export function Row({ words, middle, face, agentsHref = "/groupchat" }: { words: RowWords; /** The horn and the quill, at Home. */ middle: ReactNode; /** Whose face brings you home. */ face: { slug: string | null; look?: unknown; onHold?: () => void }; agentsHref?: string }) {
  const { here } = useFrame(), front = here.place === "home" && here.page === "";
  return (
    <nav className="frow" aria-label={words.row}>
      <Spot href="/markets" art="paperLantern" name={words.market} here={here.place === "market"} tour="market" />
      <Spot href={agentsHref} art="fire" name={words.agents} here={here.place === "agents"} tour="agents" />
      <span className="frow-mid" data-front={front || undefined}>{front ? middle : <HomeFace name={words.home} {...face} />}</span>
      <Spot href="/money" art="chest" name={words.money} here={here.place === "money"} tour="money" />
      <Spot href="/settings" art="tent" name={words.settings} here={here.place === "settings"} tour="settings" />
    </nav>
  );
}

/** A tap brings you home; held, it listens. */
function HomeFace({ name, slug, look, onHold }: { name: string; slug: string | null; look?: unknown; onHold?: () => void }) {
  const t = useRef<ReturnType<typeof setTimeout> | null>(null), held = useRef(false), end = () => { if (t.current) clearTimeout(t.current); t.current = null; };
  useEffect(() => end, []);
  return <span className="fhome" onPointerDown={() => { held.current = false; if (onHold) t.current = setTimeout(() => { held.current = true; onHold(); }, 420); }} onPointerUp={end} onPointerCancel={end} onPointerLeave={end} onClickCapture={(e) => { if (held.current) { e.preventDefault(); e.stopPropagation(); held.current = false; } }} onContextMenu={(e) => { if (held.current) e.preventDefault(); }}>
    <Touch href="/home" className="fspot fspot-home" sound="wood"><Face slug={slug} look={look} size={62} /><span className="fspot-n">{name}</span></Touch>
  </span>;
}

/** The horn as a drawing with a life of its own; `horn` lets whoever listens push its loudness in. */
export function HornArt({ state, size = 92, horn }: { state: HornState; size?: number; horn?: { current: Horn | null } }) {
  const svg = useRef<SVGSVGElement>(null), { calm } = useFrame(), it = useRef<Horn | null>(null);
  useEffect(() => { const h = (it.current = new Horn(svg.current!)); if (horn) horn.current = h; const off = onBeat((dt) => h.tick(dt, calm)); return () => { off(); if (horn) horn.current = null; }; }, [calm, horn]);
  useEffect(() => { if (it.current) it.current.state = state; }, [state, calm]);
  return <svg ref={svg} className="fhorn-art" viewBox={HORN_BOX} width={size} height={Math.round(size * 0.8375)} aria-hidden="true" dangerouslySetInnerHTML={{ __html: HORN }} />;
}
export function QuillArt({ size = 60, over }: { size?: number; over?: boolean }) {
  const svg = useRef<SVGSVGElement>(null), { calm } = useFrame(), it = useRef<Feather | null>(null);
  useEffect(() => { const q = (it.current = new Feather(svg.current!)); if (calm) return; return onBeat((dt) => q.tick(dt)); }, [calm]);
  useEffect(() => { const q = it.current; if (!q) return; q.over = !!over; if (over) q.flick(); }, [over]);
  return <svg ref={svg} className="fquill-art" viewBox={QUILL_BOX} width={Math.round(size * 0.685)} height={size} aria-hidden="true" dangerouslySetInnerHTML={{ __html: QUILL }} />;
}
