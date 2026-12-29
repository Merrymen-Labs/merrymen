"use client";
/**
 * BETWEEN THE FOUR PLACES, AT HOME: the horn, with a small quill leaning on it. Where nobody can be heard, the quill
 * alone, and big.
 *
 * And the same from anywhere else: his face in the row is held, or the T key, and he comes and listens. W is the quill.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { feel } from "@/lib/shell";
import { useFrame, useOwner } from "../../../frame/frame";
import { usePose } from "../../../frame/him";
import { QuillArt } from "../../../frame/row";
import { useQuiet } from "../../../frame/show";
import { Aside } from "../../../kit";
import { cx, Touch } from "../../../kit/touch";
import { ear, useVoice } from "../../../logic/useVoice";
import { useWords } from "../../../words";
import { noteQuestion } from "../../../parts/order";
import { askHref } from "../../first/ask/address";
import { readyToWrite } from "./arrive";
import { Hold, HornButton, isOpen, noTap, type Ended } from "./horn";
import { useNet } from "./way";
import { HOMETALK } from "./words";

export const TALK = "/agent";
/** Who listens: the owner's own agent, and before there is one, whoever is about to be theirs (first/ask). While the books are read, or closed, it is the talk itself that says so. */
export const talkAt = (o: { mine: unknown; owner: { kind: string } }): string => (!o.mine && (o.owner.kind === "none" || o.owner.kind === "perps-only") ? askHref() : TALK);
/** In a field a letter is a letter. */
const writing = (t: EventTarget | null) => t instanceof Element && !!t.closest("input,textarea,select,[contenteditable]");

export function Middle() {
  const { go, w, wide } = useFrame(), o = useOwner(), { mine } = o, to = talkAt(o), say = useWords("talk", HOMETALK), voice = useVoice(), [going, setGoing] = useState(false), [over, setOver] = useState(false), narrow = w <= 340, name = mine?.name ?? say("me"), open = isOpen(voice.state);
  // The talk is fetched while the first page rests, so that it is there when the finger lets go.
  useEffect(() => { const t = setTimeout(() => void import("./index").catch(() => {}), 1200); return () => clearTimeout(t); }, []);
  usePose(open ? "listen" : null); useQuiet(open || voice.state.kind === "getting", "horn");
  const write = () => { readyToWrite(); go(to); };
  const end = (how: Ended) => { if (how === "sent" || how === "ask") go(TALK); else if (how === "tap") { feel("tap"); if (mine && voice.tapTalks) { ear.start("tap"); if (ear.now().kind === "consent") go(TALK); } else write(); } };
  return <span className="t-mid" data-horn={voice.canHear || undefined} data-narrow={narrow || undefined}>
    {voice.canHear ? <Swell going={going} /> : null}
    {voice.canHear ? <HornButton size={narrow ? 78 : wide ? 104 : 92} label={say("hornLabel", { name })} endLabel={say("hornEnd")} off={!mine} onGoing={setGoing} onEnd={end}><span className="fspot-n t-mid-n">{say("talk")}</span></HornButton> : null}
    <span className="t-mid-w" onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)}><Touch onPress={() => { feel("tap"); write(); }} label={say("writeLabel", { name })} className={cx("t-write", !voice.canHear && "is-big")} sound="scratch"><QuillArt size={voice.canHear ? 46 : 78} over={over} /><span className="fspot-n t-mid-n">{say("write")}</span></Touch></span>
  </span>;
}

/** While it listens, the ground behind the horn swells up and says so. It breathes with the voice. */
const SHAPE = { wide: "M-6 202C40 192 70 134 108 80C142 28 190 8 243 8C300 8 344 32 376 82C410 136 436 194 486 202Z", phone: "M-20 206V18C30 17 74 11 128 10C180 8 214 4 262 6C318 8 350 13 404 14C444 15 470 17 500 20V206Z" };
function Swell({ going }: { going: boolean }) {
  const { wide } = useFrame(), { state, maxSeconds } = useVoice(), say = useWords("talk", HOMETALK), hill = useRef<SVGSVGElement>(null), open = isOpen(state), left = useSecondsLeft(maxSeconds), tapped = state.kind === "listening" && state.how === "tap";
  // It rises as far as the sentence that stands there, and never over it.
  const [high, setHigh] = useState<number | null>(null);
  useLayoutEffect(() => { if (!open || wide) { setHigh(null); return; } const foot = hill.current?.getBoundingClientRect().bottom, said = document.querySelector(".fhill .mw-say")?.getBoundingClientRect().bottom; if (foot && said) setHigh(Math.round(Math.max(196, Math.min(300, foot - said + 5)))); }, [open, wide]);
  useEffect(() => ear.onLevel((l) => { const el = hill.current; if (el) el.style.transform = `scaleY(${(1 + l * 0.09).toFixed(3)})`; }), []);
  if (!open) return null;
  return <span className="t-swell" data-going={going || undefined} style={high ? { height: high } : undefined}>
    <svg ref={hill} viewBox="0 0 480 200" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d={wide ? SHAPE.wide : SHAPE.phone} /></svg>
    <span className="t-swell-in" role="status"><b>{going ? say("throwing") : state.kind === "asking" ? say("oneMoment") : say("listening")}</b>
      {going || state.kind === "asking" ? null : left !== null ? <span>{say("secondsLeft", { n: left })}</span> : <span>{say(tapped ? "tapEnd" : "letGo")}</span>}
      {tapped && !going ? <Aside onPress={() => ear.drop()}>{say("throwAway")}</Aside> : null}</span>
  </span>;
}

/** The last seconds are counted, so that nobody is cut off in the middle of a word. */
export function useSecondsLeft(maxSeconds: number): number | null {
  const { state } = useVoice(), since = state.kind === "listening" ? state.sinceMs : null, [left, setLeft] = useState<number | null>(null);
  useEffect(() => { setLeft(null); if (since === null) return; const look = () => { const n = Math.ceil(maxSeconds - (Date.now() - since) / 1000); setLeft(n <= 5 ? Math.max(0, n) : null); }; const t = setInterval(look, 250); return () => clearInterval(t); }, [since, maxSeconds]);
  return left;
}

/**
 * For the one place that is always on the page. What it gives back is called when his face in the row has been held long
 * enough: he comes, and listens until the finger leaves. It also hears T held down (talk) and W (write).
 */
export function useHoldToTalk(): () => void {
  const { here, go } = useFrame(), o = useOwner(), { mine, chat } = o, to = talkAt(o), front = here.place === "home" && here.page === "", now = useRef({ front, go, mine, to }); now.current = { front, go, mine, to };
  const finger = useRef<{ id: number; x: number; y: number } | null>(null), hold = useRef<{ by: number | "key"; it: Hold } | null>(null);
  // How old a question is counts from when it was put, also while the page with its card is not open.
  useNet(chat); useEffect(() => { noteQuestion(chat.proposal); }, [chat.proposal]);

  const end = useCallback((how: Ended) => { if (typeof hold.current?.by === "number") noTap(finger.current === null); hold.current = null; const { front, go, to } = now.current; if (how === "tap") { readyToWrite(); go(to); } else if ((how === "sent" || how === "ask") && front) go(to); }, []);
  const begin = useCallback((by: number | "key", at?: { x: number; y: number }) => { const it = new Hold({ kind: by === "key" ? "new" : "held", ...at, onEnd: end }); hold.current = it.over ? null : { by, it }; }, [end]);
  useEffect(() => {
    const down = (e: PointerEvent) => { if (e.isPrimary) finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; };
    const mine = (e: PointerEvent) => (hold.current?.by === e.pointerId ? hold.current.it : null), move = (e: PointerEvent) => mine(e)?.move(e.clientX, e.clientY), up = (e: PointerEvent) => { if (finger.current?.id === e.pointerId) finger.current = null; mine(e)?.up(); }, lost = (e: PointerEvent) => { if (finger.current?.id === e.pointerId) finger.current = null; mine(e)?.cancel(); };
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || writing(e.target)) return; const k = e.key.toLowerCase();
      if (k === "w" && !e.repeat) { e.preventDefault(); readyToWrite(); now.current.go(now.current.to); return; }
      if (k !== "t") return; e.preventDefault(); if (e.repeat || hold.current) return;
      if (!now.current.mine) { now.current.go(now.current.to); return; } if (!now.current.front) now.current.go(now.current.to); if (isOpen(ear.now())) { ear.finish(); return; } begin("key");
    };
    const keyUp = (e: KeyboardEvent) => { if (e.key.toLowerCase() === "t" && hold.current?.by === "key") hold.current.it.up(); }, blur = () => { if (hold.current?.by === "key") hold.current.it.cancel(); };
    window.addEventListener("pointerdown", down, true); window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", lost); window.addEventListener("keydown", key); window.addEventListener("keyup", keyUp); window.addEventListener("blur", blur);
    return () => { hold.current?.it.cancel(); window.removeEventListener("pointerdown", down, true); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", lost); window.removeEventListener("keydown", key); window.removeEventListener("keyup", keyUp); window.removeEventListener("blur", blur); };
  }, [begin]);
  return useCallback(() => { const f = finger.current, { go, mine, to } = now.current; go(to); if (mine && f && !hold.current) begin(f.id, f); }, [begin]);
}
