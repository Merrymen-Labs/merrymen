"use client";
/** ITS NUMBERS: when the worker behind the hut was last heard, and what it reported. Not reported is written as that, never as a nought. */
import { OnHill } from "../../../../frame/hill";
import { useNow } from "../../../../frame/now";
import { Address, Art, Gold, Row, Rows, Say, Why } from "../../../../kit";
import { amount } from "../../../../logic/amount";
import { clock, day, isToday, when } from "../../../../logic/at";
import type { PerpsDeskState } from "../../../../logic/usePerpsDesk";
import { useWords } from "../../../../words";
import { Golds, OnDoor } from "../drawn";
import { dollarsOf, per } from "../figures";
import { PERPS, PERPS_BACK } from "../words";

export function Numbers({ d }: { d: PerpsDeskState }) {
  const say = useWords("perps-back", PERPS_BACK), front = useWords("perps", PERPS), { nowMs } = useNow(), now = nowMs || Date.now(), st = d.account?.status, r = d.report, heard = typeof st?.workerAliveAt === "number" ? st.workerAliveAt * 1000 : null, late = st?.workerStale === true;
  const money = (micro: string | null | undefined) => { const n = dollarsOf(micro); return n === null ? say("notReported") : amount(n); }, time = (ms: number | null | undefined) => (typeof ms === "number" ? when(ms, now) : say("notReported"));
  const title = st?.heartbeatUnread ? say("heardUnread") : heard === null ? say("heardNever") : isToday(heard, now) ? say("heard", { time: clock(heard) }) : say("heardDay", { day: day(heard, now) });
  return <>
    <OnDoor quiet={!r}>{front(r ? "plank" : "plankUnread")}</OnDoor>
    <OnHill key="numbers" label={say("numbersTitle")} title={say("numbersShort")} className="hut hut-numbers">
      <div className="hut-lamp" data-lit={(heard !== null && !late && !st?.heartbeatUnread) || undefined}><Art name="lamp" size={84} /></div>
      <Say size="m">{title}</Say><Why>{late ? say("heardLate") : say("heardWhy")}</Why>
      <Golds small><Gold small onPress={d.refresh} busy={d.busy}>{say("again")}</Gold></Golds>
      <div className="hut-rows"><Rows label={say("numbersTitle")}>
        {r?.incident && <Row title={say("incident")} under={say("incidentUnder")} tone="warn" />}
        <Row title={say("held")} under={say("heldUnder")} right={money(r?.collateralMicro)} />
        <Row title={say("openSize")} under={say("openSizeUnder")} right={money(r?.openNotionalMicro)} />
        <Row title={say("noStops")} under={r && r.stopsMissing > 0 ? say("noStopsBad") : undefined} right={r ? String(r.stopsMissing) : say("notReported")} tone={r && r.stopsMissing > 0 ? "warn" : undefined} />
        <Row title={say("nearest")} right={typeof r?.minLiqDistanceBps === "number" ? say("nearestSay", { by: per(r.minLiqDistanceBps / 100) }) : say("notReported")} />
        <Row title={say("halt")} right={r ? say(r.entriesHalted ? "yes" : "no") : say("notReported")} />
        <Row title={say("venue")} right={time(r?.venueReadAt)} /><Row title={say("stops")} right={time(r?.protectAt)} />
        <Row title={say("rail")} right={say(!r ? "notReported" : r.mode === "paper" ? "railPaper" : r.mode === "live" ? "railLive" : r.mode === "off" ? "railOff" : "railRefuse")} tone="quiet" />
      </Rows></div>
      {d.accountKey && <div className="hut-addr"><Address value={d.accountKey} label={say("account")} /><p className="hut-line">{say("accountUnder")}</p></div>}
      <Golds><Gold href="/perps">{say("back")}</Gold></Golds>
    </OnHill>
  </>;
}
