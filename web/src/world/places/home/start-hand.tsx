"use client";
/**
 * SIGNING, one hoop for each thing that really happens. It is signed twice, the permission and the proof whose wallet it
 * is, and it is through when our service has it: at no other moment. What was signed and not taken is said as exactly
 * that; trying again asks for one new signature, so it is a bow.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Bow, Gold, Hoops, Say } from "../../kit";
import { START } from "../../logic/stop-words";
import type { StartAgain } from "../../logic/useStartAgain";
import { useWords } from "../../words";
import { readable } from "../first/readable";
import { useMoment } from "../first/signing";
import { BEHIND, HOOPS } from "../first/view";
import { FIRST } from "../first/words";

const LONG_MS = 60_000;
export function Hand({ it, home }: { it: StartAgain; /** The way back, once it is through. */ home: ReactNode }) {
  const start = useWords("start", START), first = useWords("first", FIRST), { phase, status, grant, error } = it, busy = phase === "signing", done = phase === "signed", left = phase === "not-stored";
  const moment = useMoment({ status, busy, armed: done, grant }), behind = BEHIND[moment], [long, setLong] = useState(false);
  useEffect(() => { setLong(false); if (!busy) return; const t = setTimeout(() => setLong(true), LONG_MS); return () => clearTimeout(t); }, [busy]);
  const label = { saved: start("saved"), written: first("hWritten"), signed: first("hSigned"), handed: first("hHanded") }, note = !busy ? null : long ? first("hLong") : moment === "signing" ? first("hSign1") : moment === "linking" ? first("hSign2") : moment === "handing" ? first("hHand") : first("hStay");
  return <>
    <Say size="m">{start(done ? "signed" : left ? "notStored" : "signing")}</Say>
    <div className="fi-now" role="status" aria-live="polite">{note ? <p>{note}</p> : null}</div>
    <div className="fi-hoops"><Hoops label={first("hLabel")} steps={HOOPS.map((h, i) => ({ label: label[h], state: i < behind ? "done" : i > behind ? "todo" : left ? "failed" : "now" }))} /></div>
    {left && <>
      <p className="fi-text">{first("hNotStoredWhy")}</p>
      {error && <p className="fi-text fi-warn" role="alert">{readable(error, first("hSaidNo"))}</p>}
      <div className="fi-yes"><Bow onDraw={() => void it.retry()}>{first("hAgain")}</Bow></div>
      <p className="home-row"><Gold small href="/grant">{start("page")}</Gold></p>
    </>}
    {done && home}
  </>;
}
