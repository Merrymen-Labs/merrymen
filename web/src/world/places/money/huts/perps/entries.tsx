"use client";
/**
 * OPEN NEW TRADES, on or off. Off always works, also when nothing could be read; on is sent only against the settings
 * that were read. It says nothing about what is open: that keeps its stop.
 */
import { useEffect, useState } from "react";
import { perpsBlockerText } from "@merrymen/core";
import { usePerpsSettings } from "../../../../logic/usePerpsSettings";
import { Aside, Flip } from "../../../../kit";
import { useWords } from "../../../../words";
import { PERPS } from "../words";

export function Entries({ offered, onChange, offSaid }: { offered: boolean; onChange?: () => void; /** The worker's last report has them off. */ offSaid?: boolean }) {
  const say = useWords("perps", PERPS), s = usePerpsSettings({ offered }), on = s.ours ? s.ours.values.perpsEnabled === true : null;
  // The hook forgets its last sentence as soon as it has read the settings again; whoever pressed still wants to read it.
  const [last, setLast] = useState(""); useEffect(() => { if (s.message) setLast(s.message); }, [s.message]);
  const save = (next: boolean) => { setLast(""); void s.save(next).then(onChange); };
  return <div className="hut-entries">
    {on === null
      ? <><p className="hut-line">{s.message || s.accountError ? <>{offSaid && <>{perpsBlockerText("perps-off").what} </>}{say("entriesOffUnread")}</> : say("reading")}</p>{s.account && <Aside onPress={() => save(false)} busy={s.busy}>{say("entriesOff")}</Aside>}</>
      : <Flip on={on} onFlip={save} label={say("openNew")} hint={on ? undefined : say("openOffHint")} busy={s.busy} disabled={!on && !offered} why={!on && !offered ? say("notOffered") : undefined} words={{ on: say("openOn"), off: say("openOff") }} />}
    {on === true && offSaid && <p className="hut-said">{say("offStill")}</p>}
    {last && <p className="hut-said" role="status">{last}</p>}
  </div>;
}
