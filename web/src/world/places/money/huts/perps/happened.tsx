"use client";
/** WHAT HAPPENED in 30 days: how it came out, and then every step of the way, newest first, on one path. */
import { Fragment } from "react";
import { useOwner } from "../../../../frame/frame";
import { OnHill } from "../../../../frame/hill";
import { useNow } from "../../../../frame/now";
import { Art, Face, Gold, Mist, Row, Rows, Say, Trouble, Why, type ArtName } from "../../../../kit";
import { amount } from "../../../../logic/amount";
import { clock, day } from "../../../../logic/at";
import { useMyLook } from "../../../../logic/looks";
import type { PerpsDeskState } from "../../../../logic/usePerpsDesk";
import { useWords } from "../../../../words";
import { Golds, OnDoor } from "../drawn";
import { exact, moved } from "../figures";
import { PERPS, PERPS_BACK } from "../words";
import { diaryOf, sumsOf, type Line, type Sums } from "./diary";

const DRAWN: Record<Extract<Line, { kind: "fill" }>["what"], ArtName> = { open: "arrow", add: "plus", reduce: "out", close: "out", reverse: "again", some: "question" };

export function Happened({ d }: { d: PerpsDeskState }) {
  const say = useWords("perps-back", PERPS_BACK), front = useWords("perps", PERPS), a = d.data.activity, o = useOwner(), mine = useMyLook(o.mineSlug ?? d.accountKey, o.account?.session.address ?? null);
  return <>
    <OnDoor>{front("plank")}</OnDoor>
    <OnHill key="activity" label={say("happenedTitle")} title={say("diary")} top="half" className="hut hut-happened">
      {d.activityPhase === "failed" ? <Trouble onRetry={d.refresh} busy={d.busy} retry={say("again")}>{say("happenedUnread")} {d.data.activityError}</Trouble>
        : d.activityPhase === "loading" || !a ? <Mist>{say("happenedWaits")}</Mist>
        : d.activityPhase === "unreadable" ? <Trouble onRetry={d.refresh} busy={d.busy} retry={say("again")}>{say("happenedUnread")}</Trouble>
        : <><Came sums={a.items.length ? sumsOf(a) : null} unread={a.unknownRows} open={(d.report?.positions.length ?? 0) > 0} />
          {a.items.length > 0 && <div className="hut-path"><span className="hut-path-top"><Face slug={o.mineSlug ?? d.accountKey} look={mine.look ?? undefined} size={56} /></span><Days items={a.items} /></div>}
          {a.items.some((i) => i.kind === "funding") && <p className="hut-line hut-quiet">{say("fundWhat")}</p>}</>}
      <Golds><Gold href="/perps">{say("back")}</Gold></Golds>
    </OnHill>
  </>;
}

/** How it came out. Without a sum it says why there is none. */
function Came({ sums, unread, open }: { sums: ReturnType<typeof sumsOf> | null; unread: number; open: boolean }) {
  const say = useWords("perps-back", PERPS_BACK);
  if (sums === null) return unread > 0 ? <><Say>{say("plain")}</Say><Why>{unread === 1 ? say("missingOne") : say("missing", { n: unread })}</Why></> : <><Say>{say("happenedNone")}</Say><Why>{say("happenedNoneWhy")}</Why></>;
  if (typeof sums === "string") return <><Say>{say("plain")}</Say><Why>{sums === "missing" ? (unread === 1 ? say("missingOne") : say("missing", { n: unread })) : say(sums === "cut" ? "cutShort" : "noResult")}</Why></>;
  const whole = sums.total === 0 ? say("even") : say(sums.total > 0 ? "made" : "lost", { x: amount(Math.abs(sums.total)) });
  return <><Say size="m">{sums.ended === 0 ? say("closedNone") : sums.ended === 1 ? say("closedOne") : say("closed", { n: sums.ended })} {sums.ended > 0 ? whole : ""}</Say><Why>{partsSaid(sums, say)}{open ? ` ${say("notOpen")}` : ""}</Why></>;
}
/** The parts of the sum, each only when there was some of it. */
function partsSaid(s: Sums, say: ReturnType<typeof useWords<typeof PERPS_BACK>>): string {
  return [s.prices ? say(s.prices > 0 ? "priceIn" : "priceOut", { x: amount(Math.abs(s.prices)) }) : "", s.fees ? say("fees", { x: amount(s.fees) }) : "", s.funding ? say(s.funding > 0 ? "fundIn" : "fundOut", { x: amount(Math.abs(s.funding)) }) : ""].filter(Boolean).join(" ");
}

function Days({ items }: { items: Parameters<typeof diaryOf>[0] }) {
  const say = useWords("perps-back", PERPS_BACK), { nowMs } = useNow(), now = nowMs || Date.now();
  return <>{diaryOf(items, now).map((d) => <Fragment key={d.ago}><h2 className="hut-day">{d.ago <= 0 ? say("today") : d.ago === 1 ? say("yesterday") : day(d.atMs, now)}</h2><Rows label={d.ago <= 0 ? say("today") : d.ago === 1 ? say("yesterday") : day(d.atMs, now)}>{d.lines.map((l) => <One key={l.id} line={l} />)}</Rows></Fragment>)}</>;
}
function One({ line: l }: { line: Line }) {
  const say = useWords("perps-back", PERPS_BACK);
  if (l.kind === "funding") return <Row art={<Art name="coin" size={34} />} title={say("funding", { coin: l.coin })} under={l.hours === 1 ? say("hour") : say("hours", { n: l.hours })} right={moved(l.paid)} tone="quiet" />;
  const what = say(l.up ? "rising" : "falling", { coin: l.coin }), title = l.taken ? say("taken", { what }) : l.what === "some" ? say("some", { coin: l.coin }) : say(l.what, { what });
  return <Row art={<Art name={l.taken ? "warning" : DRAWN[l.what]} size={34} />} title={title} under={<>{clock(l.atMs)}, {say("size", { size: exact(l.size), price: exact(l.price) })}{l.cause ? <> {say(l.cause)}</> : null}</>} right={l.result === undefined ? undefined : l.result === null ? <span className="hut-small">{say("resultUnread")}</span> : moved(l.result)} rightUnder={l.fee === 0 ? undefined : say("fee", { fee: amount(l.fee) })} tone={l.result ? (l.result > 0 ? "more" : "less") : undefined} />;
}
