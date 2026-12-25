"use client";
/**
 * SIGNING. One hoop for each thing that really happens: the answers are saved, the permission is written, it is signed,
 * it is handed to our service. The arrow lands when our service has it, and at no other moment. What was signed and not
 * taken is said as exactly that, with the one way on; it asks for a new signature, so it is a bow.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bow, Gold, Hoops, Say } from "../../kit";
import type { HoopState } from "../../kit/hoops";
import type { Create } from "../../logic/useCreate";
import { useWords } from "../../words";
import { readable } from "./readable";
import { BEHIND, HOOPS, momentOf, type Moment } from "./view";
import { FIRST } from "./words";

export type Signing = Pick<Create, "busy" | "status" | "error" | "armed" | "retryActivation"> & { grant: unknown };
const LONG_MS = 60_000, WORD = { saved: "hSaved", written: "hWritten", signed: "hSigned", handed: "hHanded" } as const;

/** Where the signing is. It starts anew with every bow that is drawn, and never goes back. */
export function useMoment(c: Pick<Signing, "status" | "busy" | "armed" | "grant">): Moment {
  const stored = !!c.grant && c.armed, start: Moment = c.grant ? "handing" : "saving", [at, setAt] = useState<Moment>(start), was = useRef(c.busy);
  useEffect(() => { const anew = c.busy && !was.current; was.current = c.busy; setAt((m) => momentOf(c.status, anew ? start : m, stored)); }, [c.status, c.busy, stored, start]);
  return at;
}

export function Sign({ c, moment, name }: { c: Signing; moment: Moment; name: string }): ReactNode {
  const say = useWords("first", FIRST), left = !!c.grant && !c.armed && !c.busy, done = moment === "stored", behind = BEHIND[moment], [long, setLong] = useState(false);
  useEffect(() => { setLong(false); if (!c.busy) return; const t = setTimeout(() => setLong(true), LONG_MS); return () => clearTimeout(t); }, [c.busy]);
  const note = done ? null : long ? say("hLong") : moment === "signing" ? say("hSign1") : moment === "linking" ? say("hSign2") : moment === "handing" ? say("hHand") : say("hStay");
  const steps = HOOPS.map((h, i) => ({ label: say(WORD[h]), state: (i < behind ? "done" : i > behind ? "todo" : left ? "failed" : "now") as HoopState }));
  return <>
    <Say size="m">{done ? say("hHeadDone") : left ? say("hNotStored") : say("hHead")}</Say>
    <div className="fi-now" role="status" aria-live="polite">{left ? null : note ? <p>{note}</p> : null}</div>
    <div className="fi-hoops"><Hoops label={say("hLabel")} steps={steps} /></div>
    {left ? <>
      <p className="fi-text">{say("hNotStoredWhy")}</p>
      {c.error ? <p className="fi-text fi-warn" role="alert">{readable(c.error, say("hSaidNo"))}</p> : null}
      <div className="fi-yes"><Bow onDraw={c.retryActivation}>{say("hAgain")}</Bow></div>
      <p className="fi-golds"><Gold small href="/grant">{say("dPermission")}</Gold></p>
    </> : null}
    {done ? <p className="mw-sr">{say("sHead", { name })}</p> : null}
  </>;
}
