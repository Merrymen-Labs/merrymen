"use client";
/** EVERY NUMBER OF ONE TRADE, as the worker reported it, for whoever knows these words. Not reported is written, never a nought. */
import { perpsMoney } from "@/terminal/perps-client";
import { Row, Rows } from "../../../../kit";
import { useWords } from "../../../../words";
import { PERPS } from "../words";
import type { Position, Trade } from "./trade";

export function Every({ trade: t, position: p }: { trade: Trade; position: Position }) {
  const say = useWords("perps", PERPS), not = say("notReported"), text = (v: string | null | undefined) => (v === null || v === undefined || v === "" ? not : v);
  const rows: [string, string][] = [
    [say("nSide"), say(t.up ? "nLong" : "nShort")], [say("nTimes"), t.times === null ? not : `${t.times}x`], [say("nSize"), `${p.baseAmount} ${t.coin}`], [say("nEntry"), text(p.entryPrice)], [say("nMark"), text(p.markPrice)],
    [say("nMargin"), perpsMoney(p.marginMicro)], [say("nUnreal"), perpsMoney(p.unrealizedMicro)], [say("nFunding"), perpsMoney(p.fundingMicro)], [say("nStop"), text(p.stopTrigger)], [say("nLiq"), text(p.liqPrice)],
  ];
  return <Rows label={say("every")}>{rows.map(([k, v]) => <Row key={k} title={k} right={v} />)}</Rows>;
}
