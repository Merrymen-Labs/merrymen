"use client";
/** TWO KINDS OF LINES that only turn up where somebody looks for something: an agent, and a coin that is in none of our lists today. */
import { Face } from "../../kit";
import { useLooks } from "../../logic/looks";
import { agentHref, coinHref } from "../../logic/place";
import type { useWords } from "../../words";
import { ends, endsSaid, tone } from "./figures";
import { calledOf, slugOf, type Agent, type Coin } from "./found";
import { Lantern } from "./lantern";
import { Line, Lit } from "./rows";
import type { FIND } from "./words-find";

type Say = ReturnType<typeof useWords<typeof FIND>>;

/** Its return where it has one, or why there is none. */
export function AgentLine({ a, q, say, current }: { a: Agent; q?: string; say: Say; current?: boolean }) {
  const slug = slugOf(a), look = useLooks([slug]), name = calledOf(a), n = a.live ? a.live.displayedReturn : a.gone.ret, words = (a.live ?? a.gone).words, practice = (a.live ?? a.gone).practice, by = a.live ? a.live.owner ?? a.live.a.handle : null;
  const under = a.live ? (n === null && a.live.words !== a.live.trades ? `${a.live.trades} · ${words}` : a.live.trades) : `${say("retired")} · ${a.gone.trades}`;
  return <Line id={slug} href={agentHref(slug)} current={current} art={<Face slug={slug} look={look(slug)} size={44} />} name={<Lit text={name} q={q} />} by={a.live?.mine ? say("yours") : by ? <Lit text={by} q={q} /> : undefined} right={n === null ? undefined : words} way={n === null ? undefined : tone(n / 100)}
    said={say("rowAgent", { name, what: [a.live?.mine ? say("yours") : "", n === null ? "" : words, n !== null && practice ? say("practice") : "", under].filter(Boolean).join(", ") })}
    under={<><span className="mk-who">{under}</span>{n !== null && practice ? <span className="mk-fig" data-last>{say("practice")}</span> : null}</>} />;
}

/** What it is called, and its address. */
export function Elsewhere({ coin, q, say, current }: { coin: Extract<Coin, { row: null }>; q?: string; say: Say; current?: boolean }) {
  const { id, name } = coin, what = say(coin.held ? "heldOther" : "notListed");
  return <Line id={id} href={coinHref(id)} current={current} art={<Lantern seed={id} size={34} light={0} />} name={name ? <Lit text={name} q={q} /> : ends(id)} said={say("rowOther", { name: name ?? "", what, address: endsSaid(id) })} under={<><span className="mk-who">{what}</span><span className="mk-fig" data-last>{ends(id)}</span></>} />;
}
