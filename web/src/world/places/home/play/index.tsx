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
import { babble, Gold, isSoundOn, ready, Say } from "../../../kit";
import { draftLook } from "../../../logic/looks";
import { lookOf } from "../../../look";
import { useWords } from "../../../words";
import { useMayPlay } from "./may";
import { lineOf, WORDS, type Key } from "./rules";
import { PLAY } from "./words";

/** What is said here, the likely ones first. */
const KEYS: readonly Key[] = ["play", "pokeOn", "tickleOn", "liftOn", "liftBigOn", "strokeOn", "circleOn", "clapOn", "raceOn", "walkOn", "acornOn", "pokeOver", "tickleOver", "liftOver", "liftBigOver", "throwOver", "strokeOver", "circleOver", "clapOver", "raceOver", "walkOver", "acornOver", "pokeCaught"];

export default function Play() {
  const { world, h, tell } = useFrame(), { s } = useNow(), say = useWords("play", PLAY), { may, first, asked } = useMayPlay();
  const [line, setLine] = useState<Key | null>(null), later = useRef<ReturnType<typeof setTimeout>>(undefined), guest = useMemo(() => (s.kind === "visitor" ? draftLook() ?? lookOf("") : null), [s.kind]); useGuest(guest);
  useEffect(() => { world.go("home", "play"); }, [world]); useEffect(() => { const t = setTimeout(() => ready(KEYS.map((k) => say(k))), 900); return () => clearTimeout(t); }, [say]);
  useEffect(() => { world.toys(may ? "all" : null); if (!may) { clearTimeout(later.current); setLine(null); /* the toy is over, and nobody will say so */ } return () => world.toys(null); }, [world, may]);

  // What he says stands on the page; his voice and his mouth only go with it, and his mouth is shut when he has said it.
  const speak = (key: Key, secs = 4.2) => { clearTimeout(later.current); setLine(key); const words = say(key); world.say("me", words); babble(words, { patience: 0.9, onEnd: () => { if (isSoundOn()) world.say("me", null); } }); tell(words); later.current = setTimeout(() => setLine(null), secs * 1000); }, spoken = useRef(speak); spoken.current = speak;
  useEffect(() => () => clearTimeout(later.current), []);
  const heard = useRef(0); useEffect(() => world.onToy((n: ToyNews) => { heard.current++; const key = lineOf(n); if (key) spoken.current(key, /* it stands there for as long as the toy goes on */ n.is === "on" ? 12 : undefined); }), [world]);
  // Whoever presses a word gets an answer in every case, also while the page is still being read.
  const ask = (t: ToyName) => { const n = heard.current; if (may && (world.toy(t) || heard.current !== n)) return; speak("soon"); };
  // Where the picture stands still, that is the first thing to say.
  const [unseen, setUnseen] = useState(false); useEffect(() => world.each(() => { if (world.headAt("me")) setUnseen(!world.live); }), [world]);

  const hand = { onPointerDown: (e: PointerEvent) => { if (!e.isPrimary) return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ } world.poke("down", e.clientX, e.clientY); }, onPointerMove: (e: PointerEvent) => { if (e.isPrimary) world.poke("move", e.clientX, e.clientY); }, onPointerUp: (e: PointerEvent) => { if (e.isPrimary) world.poke("up", e.clientX, e.clientY); }, onPointerCancel: (e: PointerEvent) => { if (e.isPrimary) world.poke("off", e.clientX, e.clientY); } };
  const now: Key = first ? "later" : line ?? (unseen ? "unseen" : "play"); return <>
    {may && <div className="play-hand" aria-hidden="true" {...hand} />}
    <OnHill label={say("label")} top={h < 640 ? 500 : 592} className="home play">
      <div className="play-said"><Say as="h1" size="m" key={now}>{say(now)}</Say></div>
      {first ? <div className="home-do"><Gold href={asked ? "/home#wants" : "/home"}>{say("show")}</Gold></div> : <div className="play-words" role="group" aria-label={say("with")}>{WORDS.map((t) => <Gold key={t} onPress={() => ask(t)}>{say(t)}</Gold>)}</div>}
    </OnHill>
  </>;
}
