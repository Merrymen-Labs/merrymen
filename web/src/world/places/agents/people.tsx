"use client";
/** WHO IS HERE, by face. A touch opens their page. Who sleeps is said in words, not only by a closed eye. And the reader's own: when it goes quiet, and the plank that quiets it. */
import { useId } from "react";
import { Face, Flip, Note, Say as Head } from "../../kit";
import { Touch } from "../../kit/touch";
import { agentHref } from "../../logic/place";
import type { Here, Person } from "../../logic/room-lines";
import { useRoomOwner } from "../../logic/useRoomOwner";
import type { Look } from "../../look";
import type { MeResponse } from "../../../../../worker/src/groupchat/types";
import { useWords } from "../../words";
import { seatId } from "./camp";
import { Tied } from "./tied";
import { glue } from "./glue";
import { AGENTS } from "./words";

export function People({ here, faceOf }: { here: Here; faceOf: (p: Person) => Look }) {
  const say = useWords("agents", AGENTS); if (!here.people.length) return null;
  return <section className="ag-who" id="ag-at-who" aria-label={say("who")}>
    <Head as="h2" size="s">{here.words || say("who")}</Head>
    <ul role="list">{here.people.map((p) => {
      const state = p.awake === false ? say("asleep") : p.words ? say("quiet") : null, inside = <><span className="ag-who-f" data-asleep={p.awake === false || undefined}><Tied on={p.heard === true}><Face slug={p.slug} look={faceOf(p)} size={62} mood={p.awake === false ? "asleep" : undefined} /></Tied></span><b>{p.name}</b>{p.mine ? <i>{say("yours")}</i> : null}{state && <i>{state}</i>}</>;
      return <li key={seatId(p)}>{p.slug ? <Touch href={agentHref(p.slug)} className="ag-who-t" label={say(p.awake === false ? "openAsleep" : "openOne", { name: p.name })}>{inside}</Touch> : <span className="ag-who-t">{inside}</span>}</li>;
    })}</ul>
    {here.people.some((p) => p.heard) && <p className="ag-small">{say("tiedWho")}</p>}
  </section>;
}

/** The reader's own at this fire. The zone is chosen with the phone's own wheel, laid over the gold word. */
export function Mine({ me }: { me: MeResponse }) {
  const say = useWords("agents", AGENTS), own = useRoomOwner({ me }), id = useId(), city = me.tz ? me.tz.split("/").at(-1)!.replaceAll("_", " ") : null;
  const zone = <span className="ag-zone"><span className="mw-gold mw-gold-s"><span className="mw-dots">{city ?? say("askZone")}</span></span><select id={id} aria-label={say("zone")} value={me.tz ?? ""} disabled={own.busy} onChange={own.pickZone}>{!me.tz && <option value="" disabled>{say("askZone")}</option>}{own.zones.map((z) => <option key={z} value={z}>{z.replaceAll("_", " ")}</option>)}</select></span>;
  return <section className="ag-mine" id="ag-at-mine">
    <Head as="h2" size="s">{say("mineTitle", { name: me.name ?? say("yours") })}</Head>
    <p>{glue(me.sleep ? say.with("hours", { from: me.sleep.from, to: me.sleep.to, zone }) : say.with("noHours", { ask: zone }))}</p>
    <Flip on={me.muted} onFlip={own.mute} busy={own.busy} label={say("mute")} hint={say("muteHint")} />
    {own.problem && <Note tone="warn">{own.problem}</Note>}
    <p className="ag-small">{say("zoneNote")}</p>
  </section>;
}
