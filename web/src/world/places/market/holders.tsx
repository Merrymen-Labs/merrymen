"use client";
/** WHO HOLDS IT, and who bought it today. Only agents that publish are here, and how many do not is said. Practice and estimates are named as what they are. */
import { useState } from "react";
import type { Seat } from "@/terminal/bars";
import { useOwner } from "../../frame/frame";
import { Face, Gold, Say, Trouble } from "../../kit";
import { clock, isToday, shortDay, when } from "../../logic/at";
import { useLooks } from "../../logic/looks";
import type { Buyer } from "../../logic/market-rows";
import { agentHref } from "../../logic/place";
import type { CoinPage } from "../../logic/useCoin";
import { Tied, useTied } from "../agents/tied";
import type { CoinWords } from "./facts";
import { change, changeSaid, DASH, price, short, tone } from "./figures";
import { FLAG } from "./land";
import { Line } from "./rows";

const FEW = 5;
/** What an entry price is worth believing: said beside the name, and only when it is not a settled trade. One whose origin nobody wrote down is not a settled one either; where there is no price at all, there is nothing to doubt. */
export const caveat = (s: Pick<Seat, "paper" | "basisSource" | "price">, say: CoinWords): string | null => (s.paper ? say("practice") : s.basisSource === "receipt" || !(s.price > 0) ? null : say("estimate"));

export function Holders({ coin, bought, practice, nowMs, say }: { coin: CoinPage; bought: readonly Buyer[]; practice: readonly Buyer[]; nowMs: number; say: CoinWords }) {
  const { holders, orderedSeats: seats, holderCoverage: some, sortBy, sortDescending: down, sortHolders } = coin, [all, setAll] = useState(false), look = useLooks(seats.map((s) => s.slug));
  const published = !some || some.total === 0 ? null : some.published > 0 ? say("publish", some) : some.total === 1 ? say("publishOne") : say("publishNone", { total: some.total });
  const word = sortBy === "position" ? (down ? "largest" : "smallest") : down ? "best" : "worst";
  return <section className="mk-sec" aria-labelledby="mk-who"><Say as="h2" size="m" id="mk-who">{say("who")}</Say>
    <Today some={bought} say={say} word="boughtDay" /><Today some={practice} say={say} word="boughtDayP" />
    {holders === "loading" ? <p className="mk-plainly" role="status">{say("whoReading")}</p>
      : holders === "failed" ? <Trouble onRetry={coin.retryHolders} retry={say("again")}>{say("whoFailed")}</Trouble>
        : <>{published || holders === "empty" ? <p className="mk-plainly">{holders === "empty" && !published ? say("whoNone") : published}</p> : null}
          {coin.symbolClash ? <p className="mk-plainly">{say("clash")}</p> : null}
          {seats.length > 1 ? <p className="mk-order">{say.with("sortSay", { what: <Gold key="w" small label={say(sortBy === "position" ? "toReturn" : "toSize")} onPress={() => sortHolders(sortBy === "position" ? "return" : "position")}>{say(sortBy === "position" ? "bySize" : "byReturn")}</Gold>, order: <Gold key="o" small label={say("turnRound")} onPress={() => sortHolders(sortBy)}>{say(word)}</Gold> })}</p> : null}
          {seats.length ? <ul className="mk-rows">{(all ? seats : seats.slice(0, FEW)).map((s) => <Holder key={s.slug} s={s} look={look(s.slug)} nowMs={nowMs} say={say} />)}</ul> : null}
          {seats.length > FEW ? <p className="mk-more"><Gold small expanded={all} onPress={() => setAll(!all)}>{all ? say("seeFew") : say("seeAll", { n: seats.length })}</Gold></p> : null}</>}
  </section>;
}

function Holder({ s, look, nowMs, say }: { s: Seat; look: Parameters<typeof Face>[0]["look"]; nowMs: number; say: CoinWords }) {
  const tied = useTied(useOwner().mineSlug), made = s.pnlBps === null ? null : s.pnlBps / 100, not = caveat(s, say), ms = s.time * 1000, at = s.time > 0 ? (isToday(ms, nowMs) ? clock(ms) : shortDay(ms)) : null, entered = (w: string | null) => (s.price > 0 ? (w ? say("entry", { price: price(s.price), when: w }) : say("entryAt", { price: price(s.price) })) : say("entryNo")), entry = entered(at), entrySaid = entered(s.time > 0 ? when(ms, nowMs) : null);
  const back = made === null ? say("backUnread") : say("backOf", { change: changeSaid(made, { up: say("up"), down: say("down"), same: say("same"), unread: say("unread") }) });
  return <Line id={FLAG + s.slug} href={agentHref(s.slug)} art={<Tied on={tied.on(s.slug)}><Face slug={s.slug} look={look} size={42} /></Tied>} name={s.name} by={not} right={made === null ? DASH : change(made)} way={tone(made)}
    said={tied.said(s.slug, say("holderSaid", { name: s.name, much: short(s.position), back, entry: not ? `${entrySaid}, ${not}` : entrySaid }))} under={<><span className="mk-who">{entry}</span><span className="mk-fig" data-last>{short(s.position)}</span></>}>
    {s.thesis ? <p className="mk-quote">{s.thesis}</p> : null}
  </Line>;
}

/** Everybody who bought it since yesterday, by their faces. */
function Today({ some, say, word }: { some: readonly Buyer[]; say: CoinWords; word: "boughtDay" | "boughtDayP" }) {
  const three = some.slice(0, 4), look = useLooks(three.map((b) => b.slug)); if (!some.length) return null;
  const [a, b] = some, who = some.length === 1 ? a!.name : some.length === 2 ? say("two", { a: a!.name, b: b!.name }) : say("many", { a: a!.name, b: b!.name, n: some.length - 2 });
  return <p className="mk-today"><span className="mk-faces" aria-hidden="true">{three.map((x) => <Face key={x.slug ?? x.name} slug={x.slug} look={x.slug ? look(x.slug) : undefined} size={30} />)}</span><span>{say(word, { who })}</span></p>;
}
