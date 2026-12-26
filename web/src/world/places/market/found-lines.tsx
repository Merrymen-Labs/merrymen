"use client";
/** TWO KINDS OF LINES that only turn up where somebody looks for something: an agent, and a coin that is in none of our lists today. */
import { Face } from "../../kit";
import { when } from "../../logic/at";
import { useLooks } from "../../logic/looks";
import { agentHref, coinHref } from "../../logic/place";
import type { useWords } from "../../words";
import { Tied, useTied } from "../agents/tied";
import { ends, endsSaid, tone } from "./figures";
import { calledOf, slugOf, type Agent, type Coin } from "./found";
import { Lantern } from "./lantern";
import { Line, Lit } from "./rows";
import type { FIND } from "./words-find";

type Say = ReturnType<typeof useWords<typeof FIND>>;

/** Its return where it has one, with how old that is once it is no longer of now and whether a newer trade is missing in it, or why there is none. */
export function AgentLine({ a, q, say, current, nowMs }: { a: Agent; q?: string; say: Say; current?: boolean; nowMs: number }) {
  const slug = slugOf(a), look = useLooks([slug]), tied = useTied(a.live?.mine ? slug : null), name = calledOf(a), n = a.live ? a.live.displayedReturn : a.gone.ret, words = (a.live ?? a.gone).words, practice = (a.live ?? a.gone).practice, by = a.live ? a.live.owner ?? a.live.a.handle : null;
  const read = n === null ? null : a.live?.performance ?? null, since = a.live?.a.performance?.equityAt, tail = [read?.asOf && since ? say("asOf", { time: when(since * 1000, nowMs) }) : "", read?.note ? say("behind") : ""].filter(Boolean);
  const under = a.live ? (n === null ? (a.live.words !== a.live.trades ? `${a.live.trades} · ${words}` : a.live.trades) : [a.live.trades, ...tail].join(", ")) : `${say("retired")} · ${a.gone.trades}`;
  return <Line id={slug} href={agentHref(slug)} current={current} art={<Tied on={tied.on(slug)}><Face slug={slug} look={look(slug)} size={44} /></Tied>} name={<Lit text={name} q={q} />} by={a.live?.mine ? say("yours") : by ? <Lit text={by} q={q} /> : undefined} right={n === null ? undefined : words} way={n === null ? undefined : tone(n / 100)}
    said={tied.said(slug, say("rowAgent", { name, what: [a.live?.mine ? say("yours") : "", n === null ? "" : words, n !== null && practice ? say("practice") : "", under].filter(Boolean).join(", ") }))}
    under={<><span className="mk-who"><span className="mk-whom">{under}</span></span>{n !== null && practice ? <span className="mk-fig" data-last>{say("practice")}</span> : null}</>} />;
}

/** What it is called, and its address. */
export function Elsewhere({ coin, q, say, current }: { coin: Extract<Coin, { row: null }>; q?: string; say: Say; current?: boolean }) {
  const { id, name } = coin, what = say(coin.held ? "heldOther" : "notListed");
  return <Line id={id} href={coinHref(id)} current={current} art={<Lantern seed={id} size={34} light={0} />} name={name ? <Lit text={name} q={q} /> : ends(id)} said={say("rowOther", { name: name ?? "", what, address: endsSaid(id) })} under={<><span className="mk-who">{what}</span><span className="mk-fig" data-last>{ends(id)}</span></>} />;
}
