"use client";
/**
 * THE FRONT OF THE PERPS HUT, for somebody who never heard of leverage: what is open, what it is worth, how it ends, and
 * how to stop it. All of it is the worker's own report. What the report does not say is said to be not known.
 */
import { useRef, useState, type ReactNode } from "react";
import { isPerpBlocker, perpsBlockerText, type PerpsReport } from "@merrymen/core";
import { usd } from "@/lib/format";
import { useFrame, useOwner } from "../../../../frame/frame";
import { InSky, OnHill } from "../../../../frame/hill";
import { useNow } from "../../../../frame/now";
import { Art, Big, Fold, Gold, Mist, Plate, Say, Trouble, Why, Words, type ArtName } from "../../../../kit";
import { amount } from "../../../../logic/amount";
import { clock, day, isToday } from "../../../../logic/at";
import { useMyLook } from "../../../../logic/looks";
import { useWords } from "../../../../words";
import { useBring } from "../bring";
import { Golds, OnDoor } from "../drawn";
import { numberInSky, standAt } from "../stands";
import { PERPS } from "../words";
import { Ask, Asked, type Order } from "./ask";
import { Barrier } from "./barrier";
import { Entries } from "./entries";
import { Every } from "./every";
import { Meaning } from "./meaning";
import { MoreWays } from "./more";
import { firstToSee, openedOf, type Opened } from "./open";
import { Slope } from "./slope";
import type { Trade } from "./trade";

export function Front({ order, offered, more }: { order: Order; offered: boolean; more: boolean }) {
  const say = useWords("perps", PERPS), { d } = order, r = d.report, opened = r ? openedOf(r) : null, whole = opened?.whole ?? null, busy = d.actionsBlocked, halted = r?.entriesHalted === true, wait = busy ? say("waits") : undefined, stop = useRef<HTMLDivElement>(null); useBring(d.reviewPanel, d.review, stop);
  const f = useFrame(), sky = numberInSky(f), number = whole === null ? null : <Big label={say("worth", { usd: usd(whole) })} roll>{usd(whole)}</Big>, trades = d.bookPhase === "positions" || d.bookPhase === "loading";
  return <>
    {number && sky && <InSky className="hut-sky">{number}</InSky>}
    <OnDoor quiet={!r}>{say(r ? "plank" : "plankUnread")}</OnDoor>
    <OnHill key="front" label={say("title")} top={standAt(f, trades ? 300 : number ? 345 : 430)} className="hut hut-front">
      {number && !sky && <div className="hut-here">{number}</div>}
      <Notes d={d} />
      {opened && d.bookPhase === "positions" ? <Trades opened={opened} report={r!} order={order} />
        : d.bookPhase === "empty" ? <><Say>{say("empty")}</Say>{!halted && <Why>{say(r?.blocker === "perps-off" ? "emptyOff" : "emptyWhy")}</Why>}</>
        : d.bookPhase === "loading" ? <Mist>{say("bookLoading")}</Mist>
        : d.bookPhase === "not-said" ? <Trouble onRetry={d.refresh} busy={d.busy} retry={say("refresh")}>{say("bookSilent")}</Trouble>
        : <Trouble onRetry={d.refresh} busy={d.busy} retry={say("refresh")}>{say("bookUnread")}</Trouble>}
      <div ref={stop} tabIndex={-1} className="hut-stop">
        {d.review ? <Ask order={order} /> : <>
          <Asked order={order} />
          {d.bookPhase !== "loading" && <Barrier down={halted} onPress={d.askCloseAll} disabled={busy} why={wait}>{say("closeAll")}</Barrier>}
          {halted && <div className="hut-halted"><p className="hut-line">{say("halted")}</p><Golds small><Gold onPress={d.askReset} busy={busy}>{say("startOver")}</Gold></Golds></div>}
        </>}
      </div>
      {!halted && <Entries offered={offered} onChange={d.refresh} offSaid={r?.blocker === "perps-off"} />}
      <Golds><Gold href="/perps#market">{say("market")}</Gold><Gold href="/perps#activity">{say("happened")}</Gold><Gold href={more ? "/perps" : "/perps#more"} expanded={more}>{say(more ? "fewerWays" : "moreWays")}</Gold></Golds>
      {more && <MoreWays onReset={busy || d.review ? null : d.askReset} />}
      <Golds quiet><Gold small href="/withdraw?wallet=perps">{say("out")}</Gold></Golds>
    </OnHill>
  </>;
}

/** What is not as it should be, before anything else: an incident, a silent worker, an ended permission, and why nothing new opens. */
function Notes({ d }: { d: Order["d"] }) {
  const say = useWords("perps", PERPS), { nowMs } = useNow(), r = d.report, st = d.account?.status, alive = typeof st?.workerAliveAt === "number" ? st.workerAliveAt * 1000 : null, b = r?.blocker ?? null;
  const ends = typeof st?.grant?.expiresAt === "number" ? st.grant.expiresAt * 1000 : null, ended = ends !== null && nowMs > 0 && ends <= nowMs, again = <Gold small href="/grant?wallet=perps">{say("signAgain")}</Gold>;
  // The barrier says by itself that Close all halted the entries, and the plank for new trades that they are switched off.
  const block = isPerpBlocker(b) && b !== "perps-off" && !(b === "perps-entries-halted" && r?.entriesHalted) && !(b === "perps-grant-expiring" && ended) ? perpsBlockerText(b) : null;
  return <>
    {r?.incident && <NoteLine art="warning" alert>{say("incident")} <Gold small href="/perps#numbers">{say("lookAt")}</Gold></NoteLine>}
    {ended && <NoteLine art="lanternOut">{isToday(ends, nowMs) ? say("ended", { time: clock(ends) }) : say("endedDay", { day: day(ends, nowMs) })} {again}</NoteLine>}
    {block && <NoteLine art={ALARM.has(b!) ? "warning" : "lamp"}>{block.what}{block.remedy ? <> {block.remedy}</> : null}{b === "perps-grant-expiring" && <> {again}</>}</NoteLine>}
    {!ended && st?.workerStale === true && <NoteLine art="lanternOut">{alive === null ? say("lateBare") : isToday(alive, nowMs) ? say("late", { time: clock(alive) }) : say("lateDay", { day: day(alive, nowMs) })}</NoteLine>}
    {!ended && st?.heartbeatUnread === true && <NoteLine art="lanternOut">{say("heartUnread")}</NoteLine>}
  </>;
}
const ALARM = new Set<string>(["breaker-tripped", "perps-unknown-activity", "perps-key-mismatch"]);
export const NoteLine = ({ art, alert, children }: { art: ArtName; alert?: boolean; children: ReactNode }) => <div className="hut-note" role={alert ? "alert" : undefined}><Art name={art} size={36} /><p>{children}</p></div>;

/** The sentence, the land of the trade that is looked at, what it means, and the way out of that one. */
function Trades({ opened, report, order }: { opened: Opened; report: PerpsReport; order: Order }) {
  const say = useWords("perps", PERPS), { d } = order, o = useOwner(), mine = useMyLook(o.mineSlug ?? d.accountKey, o.account?.session.address ?? null), [picked, pick] = useState<string | null>(null);
  const { trades } = opened, at = trades.find((t) => t.market === picked) ?? trades.find((t) => t.market === firstToSee(trades)) ?? trades[0]!, few = trades.length <= 3;
  const on = (t: Trade) => say(t.up ? "rising" : "falling", { coin: t.coin }), word = (t: Trade | undefined): ReactNode => !t ? null : trades.length === 1 ? on(t) : <Gold onPress={() => pick(t.market)} current={t.market === at.market} label={say("show", { what: on(t) })}>{on(t)}</Gold>;
  const inIt = opened.inIt === null ? "" : amount(opened.inIt), unread = report.blocker === "perps-venue-unreachable" || (at.now === null && at.gone === null);
  return <>
    <Say size="m">{say.with(`${opened.say}${opened.many}`, { in: inIt, n: trades.length, a: word(trades[0]), b: word(trades[1]), c: word(trades[2]) })}</Say>
    {opened.inIt !== null && <p className="hut-line hut-most">{say(trades.length === 1 ? "mostOne" : "mostAll")}</p>}
    {!few && <Words items={trades.map((t) => ({ id: t.market, label: on(t) }))} value={at.market} onPick={pick} label={say("which")} controls="hut-trade" />}
    <div id="hut-trade" className="hut-trade"><Slope trade={at} slug={o.mineSlug ?? d.accountKey} look={mine.look ?? undefined} /><Meaning trade={at} seen={!unread} />
      <div className="hut-one"><Plate small onPress={() => d.askClose(at.market)} disabled={d.actionsBlocked}>{say("closeOne")}</Plate><Fold label={say("every")}><Every trade={at} position={report.positions.find((p) => p.market === at.market)!} /></Fold></div>
    </div>
  </>;
}
