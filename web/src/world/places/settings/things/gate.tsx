"use client";
/**
 * REAL MONEY: one gate with two locks. The left one is the owner's, the right one Merrymen's. What opening it means
 * stands there whole before the bow, in the same words as ever, and before it is shut again it says what that leaves behind.
 */
import { Spoken } from "../../../words";
import { useState } from "react";
import { liveTradingWords } from "@/lib/live-trading-words";
import { Bow, Gold, YesCard } from "../../../kit";
import { cx } from "../../../kit/touch";
import { useFrame } from "../../../frame/frame";
import { useTent } from "../form";
import { lookUp } from "../glide";
import { Alone } from "./alone";

export function Gate() {
  const { f, say, alone, waits, busy } = useTent(), [asks, setAsks] = useState(false), [works, setWorks] = useState(false), on = f.saved.liveTradingEnabled === true, w = liveTradingWords(on, f.hold, f.saved.paperTradingEnabled !== false);
  const { wide, calm } = useFrame(), turn = async (to: boolean) => { if (works) return; setWorks(true); const kept = await alone("liveTradingEnabled", to); setWorks(false); setAsks(false); if (kept && !wide) lookUp(calm); };
  return <div className="s-step">
    <div className="s-locks"><Lock open={on} name={say("real_yours")} state={say(on ? "real_open" : "real_shut")} /><Lock open={f.theirs} name={say("real_theirs")} state={say(f.theirs === null ? "real_unread" : f.theirs ? "real_open" : "real_shut")} /></div>
    <p className="s-gate-s"><Spoken>{w.state}</Spoken></p><p className="s-means"><Spoken>{w.hint}</Spoken></p>
    {!on ? <><p className="s-oath"><strong><Spoken>{w.beforeSave.lead}</Spoken></strong> <Spoken>{w.beforeSave.rest}</Spoken></p><Bow busy={works} disabled={busy || !!waits} why={waits ?? undefined} onDraw={() => void turn(true)}>{works ? say("real_working") : say("real_on")}</Bow></>
      : asks ? <YesCard title={say("real_offQ")} lines={[say("real_leave")]} yes={works ? say("real_working") : say("real_offYes")} no={say("real_keep")} onYes={() => void turn(false)} onNo={() => setAsks(false)} busy={works} disabled={busy || !!waits} why={waits ?? undefined} />
      : <><p className="s-more"><Gold onPress={() => setAsks(true)} busy={busy}>{say("real_offAsk")}</Gold></p><p className="s-means">{say("real_pause")}</p></>}
    <Alone />
  </div>;
}

/** A padlock. Open, its bow springs up and swings aside; shut, it falls back in; not read, a cloth hangs over it. */
function Lock({ open, name, state }: { open: boolean | null; name: string; state: string }) {
  return <div className={cx("s-lock", open === null ? "is-hid" : open && "is-open")}><svg viewBox="0 0 96 120" width="96" height="120" aria-hidden="true">
    <g className="s-lock-u"><path d="M27 62V38C27 10 69 10 69 38V62" fill="none" stroke="#120f12" strokeWidth={17} strokeLinecap="round" /><path d="M27 62V38C27 10 69 10 69 38V62" fill="none" stroke="#c7ccd6" strokeWidth={9} strokeLinecap="round" /></g>
    <g className="s-lock-b"><path d="M13 58C12 52 16 50 21 50L75 49C81 49 84 52 84 58L85 98C85 105 81 108 75 108L22 109C15 109 12 106 12 99Z" fill="var(--s-lock)" stroke="#120f12" strokeWidth={4.6} strokeLinejoin="round" /><path d="M20 60L20 98" stroke="#fff6e6" strokeOpacity={0.5} strokeWidth={5} strokeLinecap="round" /><path d="M48 70C56 70 57 80 51 83L54 96H42L45 83C39 80 40 70 48 70Z" fill="#120f12" /></g>
    {open === null && <path className="s-lock-c" d="M4 44C14 30 34 26 50 26C70 26 86 34 92 46C90 66 94 84 90 104C82 112 78 102 70 108C62 114 58 104 48 110C38 116 34 106 24 110C16 112 10 108 6 102C10 84 4 64 4 44Z" fill="#6b4296" stroke="#120f12" strokeWidth={4.4} strokeLinejoin="round" />}
  </svg><p><b>{name}</b> {state}</p></div>;
}
