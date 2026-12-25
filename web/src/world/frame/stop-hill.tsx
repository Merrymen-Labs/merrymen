"use client";
/**
 * WHAT RISES WHEN THE ROPE IS TOUCHED. It says what stopping means while there is still time to take it back, then what
 * the service answered, in its own words. It lies above everything, so that it can be read from any page and any act; the
 * stop itself is counted and sent by the shell (`useStop`), not by this drawing.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Aside, Gold, Say, Why } from "../kit";
import { cx, Touch } from "../kit/touch";
import { clock } from "../logic/at";
import { STOP } from "../logic/stop-words";
import { useWords } from "../words";
import { useFrame, useOwner } from "./frame";
import { Turf } from "./hill";
import { useNow } from "./now";

/** Red, and nothing else on the page is. It hears the first touch, and only one. */
function StopNow({ children, onPress }: { children: string; onPress: () => void }) { return <Touch onPress={onPress} sound="thud" className="mw-stopnow"><svg viewBox="0 0 300 92" preserveAspectRatio="none" aria-hidden="true"><path d="M9 15C70 6 214 5 288 11C295 34 294 58 291 76C214 86 92 85 13 81C6 60 4 36 9 15Z" fill="#120f12" transform="translate(0 6)" /><path d="M9 12C70 3 214 2 288 8C295 31 294 55 291 71C214 80 92 79 13 75C6 55 4 33 9 12Z" fill="#e8394a" stroke="#120f12" strokeWidth="4" vectorEffect="non-scaling-stroke" /></svg><span>{children}</span></Touch>; }

export function StopHill() {
  const { stop } = useNow(), { mine, stoppedAgent, perpsWallet } = useOwner(), { here, back, go, calm, tell, wide, h, ground, edge } = useFrame(), say = useWords("stop", STOP);
  const name = mine?.name ?? stoppedAgent?.name ?? say("me"), asked = here.place === "home" && here.page === "stop", [closed, setClosed] = useState<string | null>(null), box = useRef<HTMLDivElement>(null), from = useRef<Element | null>(null);
  // Each answer is read once; what was put away stays away until something else happens.
  const { phase } = stop, key = `${phase}:${stop.askedAt ?? ""}`, up = phase === "idle" ? asked && stop.offered : closed !== key, moving = phase === "counting" || phase === "sending";
  const away = () => { setClosed(key); if (asked) back(); };
  useEffect(() => { if (up) from.current ??= document.activeElement; else { (from.current as HTMLElement | null)?.focus?.({ preventScroll: true }); from.current = null; } }, [up]);
  // It covers the words it rises over, also when they move: half a sentence of something else must not stand behind it.
  useLayoutEffect(() => { const el = box.current; if (!up || !el) return; const cover = (y: number) => { el.style.minHeight = `${Math.round(Math.min(h - 150, wide ? ground : h - (y || h * 0.597)) + 12)}px`; }; cover(edge.y); return edge.hear(cover); }, [up, h, wide, ground, edge]);
  // Accepted needs no answer: Home says it from here on.
  useEffect(() => { if (phase !== "accepted" || !up) return; const t = setTimeout(() => setClosed(key), 7000); return () => clearTimeout(t); }, [phase, up, key]);
  useEffect(() => { if (!up) return; const on = (e: KeyboardEvent) => { if (e.key !== "Escape") return; e.preventDefault(); e.stopPropagation(); if (moving) stop.keepGoing(); else away(); }; window.addEventListener("keydown", on, true); return () => window.removeEventListener("keydown", on, true); });
  const line = phase === "counting" ? say("what") : phase === "accepted" ? say("acceptedMore") : phase === "stopped" ? say("stoppedMore") : "";
  useEffect(() => { if (up && phase !== "idle") tell(phase === "counting" ? `${say("ask", { name })} ${line}` : phase === "accepted" ? `${say("accepted", { time: clock(stop.acceptedAt ?? Date.now()) })} ${line}` : phase === "stopped" ? `${say("stopped")} ${line}` : phase === "unknown" ? say("unknown") : phase === "failed" ? stop.error ?? say("unknown") : say("sending")); }, [up, phase]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!up) return null;
  const go2 = (href: string) => { setClosed(key); go(href); };
  const again = phase === "unknown" || phase === "failed", choosing = phase === "idle" || phase === "counting";
  return (
    <div className="fstop" data-phase={phase} role="dialog" aria-label={say("ask", { name })} ref={box}>
      <Turf />
      <div className="fstop-in">
        {phase === "counting" ? <h2 className="mw-say mw-say-l">{say.with("counting", { name, left: <b key={stop.left} className={cx("fstop-n", calm && "is-calm")}>{stop.left}</b> })}</h2>
          : <Say as="h2">{phase === "idle" ? say("ask", { name }) : phase === "sending" ? say("sending") : phase === "accepted" ? say("accepted", { time: clock(stop.acceptedAt ?? Date.now()) }) : phase === "stopped" ? say("stopped") : phase === "unknown" ? say("unknown") : stop.error ?? say("unknown")}</Say>}
        {choosing && <Why>{say("what")}</Why>}
        {phase === "accepted" && <Why>{say("acceptedMore")}</Why>}
        {phase === "stopped" && <><Why>{say("stoppedMore")}</Why><Why quiet>{say("oldKey")} <Gold small onPress={() => go2("/grant#permission-security")}>{say("oldKeyEnd")}</Gold></Why></>}
        {stop.note && <Why quiet>{stop.note}</Why>}
        {(choosing || again) && <div className="fstop-do"><StopNow onPress={stop.now}>{say(again ? "again" : "now")}</StopNow></div>}
        <div className="fstop-more">
          {(choosing || again) && <Aside onPress={() => { stop.keepGoing(); if (asked) back(); }}>{say("keepGoing")}</Aside>}
          {choosing && <Aside onPress={() => { stop.keepGoing(); go("/home#holdings", { replace: asked }); }}>{say("sellFirst")}</Aside>}
          {(phase === "accepted" || phase === "stopped") && <Aside onPress={away}>{say("allRight")}</Aside>}
        </div>
        {choosing && perpsWallet === "held" && <p className="fstop-only">{say("onlyThis", { name })} <Gold small onPress={() => { stop.keepGoing(); go2("/grant#permission-security"); }}>{say("stopAll")}</Gold></p>}
      </div>
    </div>
  );
}
