"use client";
/** THE RIBBON over the foot of the tent: how much waits, keep it or undo it, why it can't be kept just now, and what became of it. It stays while one walks from thing to thing. */
import { Gold, Ribbon } from "../../kit";
import { useTent } from "./form";

export function Keeper() {
  const { state, changes, form, notes, keep, undo, putBack, lookAgain, found, say } = useTent(); if (state === "none") return null; const bad = Object.keys(form.numError).length > 0;
  return <div className="s-keeper" data-state={state}><Ribbon count={Math.max(1, changes.length)} state={state} onKeep={keep} onUndo={undo} note={state === "open" ? (bad ? Object.values(form.numError)[0] : form.telegramCreating ? say("finishBot") : found ? say(found === 1 ? "left1" : "left", { n: found }) : undefined) : state === "saving" || (!notes.length && !(state === "kept" && putBack)) ? undefined : <>{notes.map((n, i) => <span key={i} className="s-keeper-n">{n} </span>)}{state === "failed" && lookAgain ? <Gold small onPress={lookAgain}>{say("lookAgain")}</Gold> : null}{state === "kept" && putBack ? <Gold small onPress={putBack}>{say("putBack")}</Gold> : null}</>} /></div>;
}
