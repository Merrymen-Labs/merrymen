"use client";
/**
 * WHAT RISES WHEN THE ROPE IS TOUCHED. It says what stopping means while there is still time to take it back, then what
 * the service answered, in its own words. It lies above everything, so that it can be read from any page and any act; the
 * stop itself is counted and sent by the shell (`useStop`), not by this drawing.
 *
 * While a permission is being changed there is nothing to press for this one agent, and it says so. Everything a login
 * runs can be stopped all the while: that is a question of its own (stop-all.tsx), and never one touch.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Aside, Gold, Plate, Say, Why } from "../kit";
import { cx } from "../kit/touch";
import { clock } from "../logic/at";
import { STOP } from "../logic/stop-words";
import { useStopAll } from "../logic/useStopAll";
import { useWords } from "../words";
import { useFrame, useOwner } from "./frame";
import { Turf } from "./hill";
import { useNow } from "./now";
import { AllOfMine } from "./stop-all";
import { StopNow } from "./stop-board";

/** How long a red board hears nothing where a finger may be on its way to something else. */
const DEAF_MS = 1500;

export function StopHill() {
  const { stop } = useNow(), { here } = useFrame(), asked = here.place === "home" && here.page === "stop", [used, setUsed] = useState(false);
  // Put together at its first use, and there from then on: whoever sends a stop has to hear its answer.
  if (!used && (asked || stop.wanted || stop.phase !== "idle")) setUsed(true);
  return used ? <Risen asked={asked} /> : null;
}

function Risen({ asked }: { asked: boolean }) {
  const { stop } = useNow(), { account, accountFailed, autonomy, mine, refreshAccount, stoppedAgent } = useOwner(), { back, go, calm, offered, tell, wide, h, ground, edge } = useFrame(), say = useWords("stop", STOP);
  const name = mine?.name ?? stoppedAgent?.name ?? say("me"), [closed, setClosed] = useState<string | null>(null), box = useRef<HTMLDivElement>(null), from = useRef<Element | null>(null);
  const [second, setSecond] = useState(false), [taken, setTaken] = useState(false), all = useStopAll({ session: account?.session ?? null, onDone: () => { setTaken(true); refreshAccount(); } });
  // Each answer is read once; what was put away stays away until something else happens.
  const { phase } = stop, key = `${phase}:${stop.askedAt ?? ""}`, moving = phase === "counting" || phase === "sending", again = phase === "unknown" || phase === "failed";
  // The permission is being changed, or was a moment ago and nobody has read the new one yet.
  // Nobody could read the account: this one agent cannot be named to the server, everything of the login can.
  const blind = phase === "idle" && !account && !!accountFailed && !stop.offered;
  const waits = !blind && (phase === "idle" || again) && (stop.renewing || (stop.wanted && !stop.offered)), choosing = (phase === "idle" && !waits && !blind) || phase === "counting";
  const up = second || (phase === "idle" ? (asked || stop.wanted) && (stop.offered || waits || blind) : closed !== key || stop.wanted);
  // When the waiting is over the red board comes by itself.
  const waited = useRef(false); if (!up) waited.current = false; else if (waits) waited.current = true;
  const away = () => { stop.later(); setClosed(key); if (asked) back(); };
  const openAll = () => { if (phase === "counting") stop.keepGoing(); setTaken(false); setSecond(true); if (!all.reviewBlocked) all.openReview(); };
  // An earlier stop that nobody answered for stands there again; any other hill has had its answer.
  const closeAll = () => { all.closeReview(); setSecond(false); if (!again) away(); };
  // The rope was touched again: that is what the hill is about now, unless the other one is on its way.
  useEffect(() => { if (phase === "counting" && !all.sending) setSecond(false); }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (up) from.current ??= document.activeElement; else { (from.current as HTMLElement | null)?.focus?.({ preventScroll: true }); from.current = null; } }, [up]);
  // It covers the words it rises over, also when they move: half a sentence of something else must not stand behind it.
  useLayoutEffect(() => { const el = box.current; if (!up || !el) return; const cover = (y: number) => { el.style.minHeight = `${Math.round(Math.min(h - 150, wide ? ground : h - (y || h * 0.597)) + 12)}px`; }; cover(edge.y); return edge.hear(cover); }, [up, h, wide, ground, edge]);
  // Accepted needs no answer: Home says it from here on.
  useEffect(() => { if (phase !== "accepted" || !up) return; const t = setTimeout(() => setClosed(key), 7000); return () => clearTimeout(t); }, [phase, up, key]);
  useEffect(() => { if (!up) return; const on = (e: KeyboardEvent) => { if (e.key !== "Escape") return; e.preventDefault(); e.stopPropagation(); if (second) { if (!all.sending) closeAll(); } else if (moving) stop.keepGoing(); else away(); }; window.addEventListener("keydown", on, true); return () => window.removeEventListener("keydown", on, true); });
  const head = blind ? say("blind") : waits && !again ? say("renewing") : phase === "idle" ? say("ask", { name }) : phase === "sending" ? say("sending") : phase === "accepted" ? say("accepted", { time: clock(stop.acceptedAt ?? Date.now()) }) : phase === "stopped" ? say("stopped") : phase === "unknown" ? say("unknown") : stop.error ?? say("unknown");
  const more = blind ? say("blindMore") : choosing ? say("what") : phase === "accepted" ? say("acceptedMore") : phase === "stopped" ? say("stoppedMore") : waits && again ? say("renewing") : "";
  const aloud = second ? (all.sending ? say("sending") : all.shown) : `${phase === "counting" ? say("ask", { name }) : head} ${more}`.trim();
  useEffect(() => { if (up && aloud) tell(aloud); }, [up, phase, second, waits, all.sending, all.shown]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!up) return null;
  const go2 = (href: string) => { setClosed(key); go(href); };
  return (
    <div className="fstop" data-phase={second ? "all" : waits ? "waits" : phase} role="dialog" aria-label={second ? say("allAsk") : blind || (waits && !again) ? head : say("ask", { name })} ref={box}>
      <Turf />
      <div className="fstop-in" key={second ? "all" : "one"}>
        {second ? <AllOfMine all={all} taken={taken} deafMs={DEAF_MS} onClose={closeAll} /> : <>
          {phase === "counting" ? <h2 className="mw-say mw-say-l">{say.with("counting", { name, left: <b key={stop.left} className={cx("fstop-n", calm && "is-calm")}>{stop.left}</b> })}</h2> : <Say as="h2">{head}</Say>}
          {more && <Why>{more}</Why>}
          {phase === "stopped" && <Why quiet>{say("oldKey")} <Gold small onPress={() => go2("/grant#permission-security")}>{say("oldKeyEnd")}</Gold></Why>}
          {stop.note && <Why quiet>{stop.note}</Why>}
          {(choosing || again) && !waits && <div className="fstop-do"><StopNow onPress={stop.now} deafMs={waited.current ? DEAF_MS : 0}>{say(again ? "again" : "now")}</StopNow></div>}
          {(waits || blind) && <Plate small onPress={openAll}>{say("stopAll")}</Plate>}
          <div className="fstop-more">
            {(choosing || again) && !waits && <Aside onPress={() => { stop.keepGoing(); if (asked) back(); }}>{say("keepGoing")}</Aside>}
            {/* Only where a sale on a word is taken: an agent that is silent, out of its permission or held takes none. */}
            {choosing && (autonomy?.state === "live" || autonomy?.state === "paper") && <Aside onPress={() => { stop.keepGoing(); go("/home#holdings", { replace: asked }); }}>{say("sellFirst")}</Aside>}
            {blind && <Aside onPress={refreshAccount}>{say("again")}</Aside>}
            {(waits || blind || phase === "accepted" || phase === "stopped") && <Aside onPress={away}>{say("allRight")}</Aside>}
          </div>
          {/* Whether this login has one of the two is not read for it: a read that fails must never take the button away. */}
          {choosing && (offered.perps || offered.solana) && <p className="fstop-only">{say("onlyThis", { name })} <Gold small onPress={openAll}>{say("stopAll")}</Gold></p>}
        </>}
      </div>
    </div>
  );
}
