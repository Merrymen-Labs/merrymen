"use client";
/** WHAT THE PICTURE MEANS, in three plain sentences: what it is worth, where I get out by myself, and where it is taken away. */
import type { ReactNode } from "react";
import { amount } from "../../../../logic/amount";
import { useWords } from "../../../../words";
import { per, price } from "../figures";
import { PERPS } from "../words";
import { Cliff, Out, Stand } from "./marks";
import { farTo, type Trade } from "./trade";

type Key = keyof typeof PERPS;
export type Said = { key: Key; vars?: Record<string, string> };

/** What it is worth, against what went in. */
export function worthSaid(t: Trade): Said {
  if (t.inIt === null) return { key: "worthBare" };
  if (t.worth === null || t.made === null) return { key: "worthUnread", vars: { in: amount(t.inIt) } };
  const by = Math.abs(t.made), vars = { in: amount(t.inIt), worth: amount(t.worth), by: amount(by) };
  return { key: by < 0.005 ? "same" : t.made > 0 ? "more" : "less", vars };
}
/** How much faster than the coin it moves. */
export function timesSaid(t: Trade): Said {
  return t.times === null ? { key: "timesUnread", vars: { coin: t.coin } } : t.times === 1 ? { key: "timesSame", vars: { coin: t.coin } } : { key: "times", vars: { coin: t.coin, times: String(t.times) } };
}
/** Where I get out by myself. `seen` is false where the exchange could not be read: then no stop was looked for. */
export function stopSaid(t: Trade, seen: boolean): Said {
  if (t.stop === null) return { key: seen ? "noStop" : "noStopRead" };
  const by = farTo(t, t.stop), way = t.up ? "Up" : "Down";
  if (t.now !== null && by === null) return { key: "endPast", vars: { coin: t.coin, stop: price(t.stop) } };
  return by === null || t.atStop === null ? { key: `end${way}At`, vars: { coin: t.coin, stop: price(t.stop) } } : { key: `end${way}`, vars: { coin: t.coin, by: per(by), stop: price(t.stop), left: amount(t.atStop) } };
}
/** Where nearly all of it is lost. */
export function goneSaid(t: Trade): Said {
  if (t.gone === null) return { key: "goneUnread" };
  const by = farTo(t, t.gone), way = t.up ? "Up" : "Down", vars = { coin: t.coin, gone: price(t.gone), by: per(by) };
  return by === null ? { key: `gone${way}At`, vars } : { key: t.stop === null ? `gone${way}` : `jump${way}`, vars };
}

export function Meaning({ trade, seen }: { trade: Trade; seen: boolean }) {
  const say = useWords("perps", PERPS), told = (s: Said) => say(s.key, s.vars), line = (art: ReactNode, words: ReactNode) => <li><span aria-hidden="true">{art}</span><p>{words}</p></li>;
  return <ul className="hut-means" role="list">
    {line(<Stand />, <>{told(worthSaid(trade))} {told(timesSaid(trade))}</>)}
    {line(<Out />, told(stopSaid(trade, seen)))}
    {line(<Cliff />, told(goneSaid(trade)))}
  </ul>;
}
