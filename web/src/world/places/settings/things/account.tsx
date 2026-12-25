"use client";
/** WHO IS SIGNED IN, and signing out. Signing out never stops him, so that stands there before the word that does it. */
import { useState } from "react";
import { Plate, YesCard } from "../../../kit";
import { useOwner } from "../../../frame/frame";
import { useSignOut } from "../../../logic/useSignOut";
import { Head, Line, useOpenLine } from "../line";
import type { Speak } from "../figures";
import type { Tale } from "../tell";

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export function Account({ say }: { say: Speak }) {
  const { account } = useOwner(), s = account?.session, who = s?.address ?? null, own = s && !s.hosted; if (!s) return <p className="s-means" role="status">{say("signin_reading")}</p>;
  const t: Tale = own ? { word: "signin_own", gold: say("signin_vOwn") } : who ? { word: "signin_s1", gold: short(who) } : { word: "signin_s0", gold: say("signin_v0") };
  return <><Head word={t.word} golds={{ v: { text: t.gold, line: "signin", href: own ? "/you" : who ? "/you" : "/create" } }} say={say} /><div className="s-body"><div className="s-step"><p className="s-means">{say(own ? "signin_mOwn" : who ? "signin_m" : "outWhy")}</p><Plate href={who || own ? "/you" : "/create"}>{who || own ? say("signin_go") : say("signin_connect")}</Plate></div></div>
    {who ? <div className="s-lines"><Leave say={say} /></div> : null}</>;
}
function Leave({ say }: { say: Speak }) {
  const [bad, setBad] = useState<string | null>(null), { busy, signOut } = useSignOut({ after: () => window.location.assign("/"), onStart: () => setBad(null), onError: setBad }), open = useOpenLine() === "leave";
  return <Line id="leave" say={say} tale={{ word: "leave_s", gold: say("leave_v") }}>{open ? <><YesCard title={say("leave_q")} lines={[say("leave_m")]} yes={busy ? say("leave_busy") : say("leave_do")} no={say("leave_no")} onYes={signOut} onNo={() => document.dispatchEvent(new Event("s-shut"))} busy={busy} />{bad ? <p className="s-means s-guard" role="alert">{bad}</p> : null}</> : null}</Line>;
}
