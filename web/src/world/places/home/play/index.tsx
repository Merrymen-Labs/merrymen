"use client";
/**
 * PLAYING WITH HIM. He stands large and near, and the picture takes every gesture. Each toy is also a word on the hill, so
 * nobody needs the gesture, and whoever cannot see him still hears an answer. Nothing here trades, counts or saves
 * anything; when something serious is on the page, he does not play.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { ToyName, ToyNews } from "../../../engine/api";
import { useGuest } from "../../../frame/him";
import { useFrame } from "../../../frame/frame";
import { OnHill } from "../../../frame/hill";
import { useNow } from "../../../frame/now";
import { useActing } from "../../../frame/show";
import { babble, Gold, Say } from "../../../kit";
import { draftLook } from "../../../logic/looks";
import { lookOf } from "../../../look";
import { useWords } from "../../../words";
import { comesFirst, mayPlay, WORDS, type Moment } from "./rules";
import { PLAY } from "./words";

type Key = keyof typeof PLAY;
export default function Play() {
  const { world, locked, h, tell } = useFrame(), { s, stop } = useNow(), acting = useActing(), say = useWords("play", PLAY), now: Moment = { s, locked: locked !== null, stopping: stop.phase !== "idle", acting: acting !== null }, may = mayPlay(now), first = comesFirst(now);
  const [line, setLine] = useState<Key | null>(null), later = useRef<ReturnType<typeof setTimeout>>(undefined), guest = useMemo(() => (s.kind === "visitor" ? draftLook() ?? lookOf("") : null), [s.kind]); useGuest(guest);
  useEffect(() => { world.go("home", "play"); }, [world]);
  useEffect(() => { world.toys(may ? "all" : null); return () => world.toys(null); }, [world, may]);

  // What he says stands on the page; his mouth and the little noise only go with it.
  const speak = (key: Key) => { clearTimeout(later.current); setLine(key); const words = say(key); world.say("me", words); babble(words); tell(words); later.current = setTimeout(() => setLine(null), 4200); }, spoken = useRef(speak); spoken.current = speak;
  useEffect(() => () => clearTimeout(later.current), []);
  useEffect(() => world.onToy((n: ToyNews) => { const key = lineOf(n); if (key) spoken.current(key); }), [world]);
  const ask = (t: ToyName) => { if (!world.toy(t) && !world.live) speak("unseen"); };

  const hand = { onPointerDown: (e: PointerEvent) => { if (!e.isPrimary) return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ } world.poke("down", e.clientX, e.clientY); }, onPointerMove: (e: PointerEvent) => { if (e.isPrimary) world.poke("move", e.clientX, e.clientY); }, onPointerUp: (e: PointerEvent) => { if (e.isPrimary) world.poke("up", e.clientX, e.clientY); }, onPointerCancel: (e: PointerEvent) => { if (e.isPrimary) world.poke("off", e.clientX, e.clientY); } };
  return <>
    {may && <div className="play-hand" aria-hidden="true" {...hand} />}
    <OnHill label={say("label")} top={h < 640 ? 520 : 592} className="home play">
      <div className="play-said"><Say as="h1" key={first ? "later" : line ?? "play"}>{say(first ? "later" : line ?? "play")}</Say></div>
      {first ? <div className="home-do"><Gold href="/home">{say("show")}</Gold></div> : <div className="play-words" role="group" aria-label={say("with")}>{WORDS.map((t) => <Gold key={t} onPress={() => ask(t)}>{say(t)}</Gold>)}</div>}
    </OnHill>
  </>;
}

/** What he says to it. The big one is not lifted, he lifts. */
export function lineOf(n: ToyNews): Key | null {
  if (n.is === "tired" || n.is === "no") return n.is; const is = { on: "On", over: "Over", caught: "Caught" }[n.is], big = `${n.toy}Big${is}`, key = n.big && big in PLAY ? big : `${n.toy}${is}`; return key in PLAY ? (key as Key) : null;
}
