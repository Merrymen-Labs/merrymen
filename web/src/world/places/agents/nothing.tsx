"use client";
/** BUYING NOTHING, as the chalk line that goes through a list: whoever stands above it has more than at the start, whoever stands below it has less. */
import { Ruled } from "../../kit";
import { INK } from "../../kit/hand";
import { useWords } from "../../words";
import { YARD } from "./words";
import { plainUsd } from "./yard-looks";

export function Nothing({ usd }: { usd: number }) {
  const say = useWords("yard", YARD);
  return <li className="mw-row ag-y-line"><div className="mw-row-in"><Chalk short /><span><b>{say("nothing")}</b><i>{say("beat")}</i></span><Chalk /><b>{plainUsd(usd)}</b></div><Ruled seed={5} /></li>;
}
/** The line runs through the list and lets the words stand in it. */
const Chalk = ({ short }: { short?: boolean }) => <svg className={short ? "ag-y-chalk ag-y-chalk-s" : "ag-y-chalk"} viewBox={short ? "0 0 44 10" : "0 0 1200 10"} preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false" fill="none" strokeLinecap="round">{[[INK, 6.4, 0.55], ["#fff6e6", 3, 1]].map(([c, wide, o]) => <path key={c} d={short ? "M4 5.6L40 4.6" : "M5 5.4C180 3.6 420 6.8 640 4.8S1020 6 1195 4.8"} stroke={c as string} strokeWidth={wide} opacity={o} strokeDasharray="13 10" />)}</svg>;
