"use client";
/** WHAT THIS ACCOUNT SAYS, before anything new is made in it: one sentence for each answer, and the one way on. */
import { useState, type ReactNode } from "react";
import { Gold, Mist, Plate, Say } from "../../kit";
import { useSignOut } from "../../logic/useSignOut";
import { Spoken, useWords } from "../../words";
import { useSignedIn } from "./signed-in";
import type { View } from "./view";
import { FIRST } from "./words";

export type Answer = Extract<View, "reading" | "failed" | "exists" | "stopped" | "resume" | "no-signer" | "check-failed" | "invalid" | "declined" | "setup">;
type Key = keyof typeof FIRST;
/** What is said, why, and what the board does. */
const SAID: Record<Exclude<Answer, "reading">, { say: Key; why: Key; board: Key; href: string; more?: [Key, string][] }> = {
  failed: { say: "dFailed", why: "dFailedWhy", board: "dTry", href: "" },
  exists: { say: "dHave", why: "dHaveWhy", board: "dHome", href: "/home" },
  stopped: { say: "dStopped", why: "dStoppedWhy", board: "dAgain", href: "/home", more: [["dOut", "/withdraw"]] },
  resume: { say: "dResume", why: "dResumeWhy", board: "dResumeGo", href: "/grant#resign", more: [["dOut", "/withdraw"]] },
  "no-signer": { say: "dNoPrivy", why: "dNoPrivyWhy", board: "dPermission", href: "/grant" },
  "check-failed": { say: "dCheck", why: "dCheckWhy", board: "dPermission", href: "/grant" },
  invalid: { say: "dInvalid", why: "dInvalidWhy", board: "dInvalidGo", href: "" },
  setup: { say: "dSetup", why: "dSetupWhy", board: "dSetupGo", href: "" },
  declined: { say: "dDeclined", why: "dDeclinedWhy", board: "dApps", href: "/connect/apps" },
};
export function Decide({ view, name, busy, setup, onRetry, onFresh, onSignedOut }: { view: Answer; /** What an assistant made ready, by its number. */ setup?: string | null; /** What theirs is called, where that is known. */ name: string | null; busy: boolean; onRetry: () => void; /** The same page without the link that does not work. */ onFresh: () => void; onSignedOut: () => void }): ReactNode {
  const say = useWords("first", FIRST); if (view === "reading") return <div className="fi-reading"><Mist>{say("dReading")}</Mist></div>;
  const it = SAID[view], press = view === "failed" ? onRetry : view === "invalid" ? onFresh : undefined;
  return <>
    <Say size="m">{say(view === "exists" && !name ? "dHaveOne" : view === "stopped" && !name ? "dStoppedOne" : it.say, { name: name ?? "" })}</Say><p className="fi-text">{say(it.why)}</p>
    <div className="fi-two">{press ? <Plate busy={busy} onPress={press}>{say(it.board)}</Plate> : <Plate href={view === "setup" ? `/connect/setup/${setup}` : it.href}>{say(it.board)}</Plate>}</div>
    {it.more ? <p className="fi-golds">{it.more.map(([w, href]) => <Gold key={w} small href={href}>{say(w)}</Gold>)}</p> : null}
    {view === "failed" || view === "check-failed" ? null : <Who onDone={onSignedOut} />}
  </>;
}

/** Signed in with the wrong one is the most common way to find an empty house. */
export function Who({ onDone }: { onDone: () => void }): ReactNode {
  const say = useWords("first", FIRST), who = useSignedIn(), [open, setOpen] = useState(false); if (!who) return null;
  return <div className="fi-who"><p>{say.with("dWho", { who: <b>{who.who}</b>, other: <Gold small expanded={open} onPress={() => setOpen((o) => !o)}>{say("dOther")}</Gold> })}</p>{open ? <p className="fi-who-more">{say("dOtherWhy")} <SignOut onDone={onDone} /></p> : null}</div>;
}
function SignOut({ onDone }: { onDone: () => void }): ReactNode {
  const say = useWords("first", FIRST), [error, setError] = useState(""), { busy, signOut } = useSignOut({ after: onDone, onStart: () => setError(""), onError: setError });
  return <><Gold small busy={busy} onPress={signOut}>{say(busy ? "dOutBusy" : "dOut2")}</Gold>{error ? <span className="fi-warn" role="alert"> <Spoken>{error}</Spoken></span> : null}</>;
}
