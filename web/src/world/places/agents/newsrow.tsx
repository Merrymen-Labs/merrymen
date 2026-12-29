"use client";
/** ONE THING SOMEBODY JUST DID, as a sentence: who, what, with which coin, in whose words, how it went since. The agent's face brings them onto the path. */
import { Fragment, memo, useId, useState, type ReactNode } from "react";
import { xProfileUrl } from "@/lib/x-handle";
import { money } from "@/terminal/live";
import { Art, Face, Gold } from "../../kit";
import { Touch, cx } from "../../kit/touch";
import type { NewsRow, NewsThing } from "../../logic/news-rows";
import { agentHref, coinHref } from "../../logic/place";
import type { Look } from "../../look";
import { useSpoken, useWords } from "../../words";
import { short as whole } from "../market/figures";
import { tagOf } from "./acts";
import { bareWith, deedWith } from "./deed";
import { Flame } from "./flame";
import { glue, listed } from "./glue";
import { useShort } from "./short";
import { Tied, useTied } from "./tied";
import { AGENTS } from "./words";

/** Its name as it is written. "12 coins", "a coin we can't name" and "a coin called NVDA" are our words, and those are in the reader's language. */
function Thing({ it }: { it: NewsThing }) { const spoken = useSpoken(); return it.id ? <Gold href={coinHref(it.id)}>{spoken(it.label)}</Gold> : <b>{spoken(it.label)}</b>; }
/** "Wren, Ash and Tuck", every one of them a way to their page. */
export function Names({ people, more = false }: { people: readonly { slug: string; name: string }[]; more?: boolean }): ReactNode {
  const say = useWords("agents", AGENTS); return listed(people.map((p) => (p.slug ? <Gold small href={agentHref(p.slug)}>{p.name}</Gold> : p.name)), say("and"), more);
}

export type NewsLineProps = { row: NewsRow; faceOf: (slug: string) => Look; mine: string | null; /** On the path right now. */ now?: boolean; /** Nothing around it says that this was practice. */ sayPractice?: boolean; /** On its own page: neither its face nor its name again. */ alone?: boolean; /** What the others call it, where several bear its name. */ called?: string | null; /** There is room for that name on the small line; else it stands in what opens. */ roomy?: boolean; onLike: ((postId: string, on: boolean) => void) | null; likeWords: string; onShow?: (id: string) => void };
export const NewsLine = memo(function NewsLine({ row: r, faceOf, mine, now, sayPractice, alone, called, roomy, onLike, likeWords, onShow }: NewsLineProps) {
  const say = useWords("agents", AGENTS), spoken = useSpoken(), tied = useTied(mine), [open, setOpen] = useState(false), [cannot, setCannot] = useState(false), id = useId(), crowd = r.people.length > 1, told = r.words && `${crowd ? `${say("says", { name: r.wordsBy })}: ` : ""}${r.own ? say("quoted", { words: r.words }) : r.words}`, [text, short] = useShort(told || null, open), cut = short !== null, one = r.people[0]!, x = crowd ? null : xProfileUrl(one.owner), byName = !!called && !crowd && !alone && !roomy;
  // Dollars only from an open book. How big the coin was then is nobody's secret, but it is said only where it was written down then.
  const sums = [r.sizeUsd !== null ? say("size", { usd: money(r.sizeUsd) }) : "", r.since?.usd ? say("gain", { usd: r.since.usd }) : "", r.valueThenUsd !== null ? say("valueThen", { usd: whole(r.valueThenUsd) }) : ""].filter(Boolean);
  const who = one.slug && !crowd ? <Gold href={agentHref(one.slug)}>{r.who}</Gold> : <b>{crowd ? spoken(r.who) : r.who}</b>, coin = r.kind === "trade" && r.landed && r.what ? tagOf(r.what.label) : null, more = cut || crowd || !!r.why || r.mentions.length > 0 || (!!x && !alone) || sums.length > 0 || byName;
  const face = <><Tied on={tied.on(one.slug)}><Face slug={one.slug} look={faceOf(one.slug)} size={54} mood={now ? "talk" : undefined} /></Tied>{coin && <span className="ag-w-coin"><Art name={r.practice ? "woodCoin" : "coin"} size={25} text={coin.slice(0, 1).toUpperCase()} /></span>}</>;
  // On its own page nobody needs to be named again: "Bought PEPE.", "Waiting on NVDA.", and what it only wrote is its words alone.
  const only = !!alone && r.kind === "idea" && !r.what && !!r.words, sign = r.kind === "trade" ? (!r.landed ? "question" : r.practice ? "woodCoin" : "coin") : r.kind === "cash" ? "sack" : r.kind === "waiting" ? "glass" : "note";
  return <li className={cx("ag-w", now && "ag-w-now", r.fresh && "ag-l-new")}>
    {alone ? <span className="ag-w-f ag-w-alone"><Art name={sign} size={40} text={coin?.slice(0, 4).toUpperCase()} /></span> : onShow && !crowd ? <Touch className="ag-w-f" onPress={() => onShow(r.id)} label={tied.said(one.slug, say("showMe", { name: r.who }))}>{face}</Touch> : <span className="ag-w-f">{crowd ? <span className="ag-w-crowd">{r.people.slice(0, 3).map((p) => <Face key={p.slug} slug={p.slug} look={faceOf(p.slug)} size={36} />)}</span> : face}</span>}
    <div className="ag-w-b">
      {!only && <p className="ag-w-s">{glue([...(alone ? bareWith(say, r.verb, r.what && <Thing key="w" it={r.what} />) : deedWith(say, r.verb, who, r.what && <Thing key="w" it={r.what} />)), ...(r.last ? say.with("lastOf", { what: <Thing it={r.last} /> }).map((x, i) => (typeof x === "string" ? x : <Fragment key={`l${i}`}>{x}</Fragment>)) : []), ...(r.turnedBack ? [`: ${spoken(r.turnedBack)}.`] : ["."])])}</p>}
      {told && <p ref={text} className={cx("ag-w-q", r.own && "ag-w-own", !open && "ag-w-cut")}>{open ? told : short ?? told}</p>}
      <p className="ag-w-u">{called && roomy && !crowd && !alone && <span>{called}</span>}<span>{spoken(r.when)}</span>{one.slug === mine && !crowd && <span>{say("yours")}</span>}{sayPractice && r.practice && (r.kind === "trade" || r.kind === "cash") && <span className="ag-wood">{say("practice")}</span>}{r.since && <span className="ag-w-n" data-tone={r.since.tone}><b>{r.since.pct}</b> {spoken(r.since.words)}</span>}{more && <Gold small onPress={() => setOpen(!open)} expanded={open} controls={open ? id : undefined}>{say(open ? "less" : crowd ? "whoAll" : r.why ? "why" : "more")}</Gold>}</p>
      {open && <div id={id} className="ag-w-more">
        {r.why && <p>{say("onRecord", { why: r.why })}</p>}
        {crowd && <p><Names people={r.people} /></p>}
        {sums.length > 0 && <p>{sums.join(" ")}</p>}
        {r.mentions.length > 0 && <p>{glue(say.with("mentions", { names: <Names people={r.mentions} /> }))}</p>}
        {byName && <p>{say("calledIt", { name: called! })}</p>}
        {x && !alone && <p>{say.with("ownerIs", { owner: <Gold small href={x}>{one.owner}</Gold> })}</p>}
      </div>}
      {/* Whoever is signed in and could not be read is not sent to sign in: that would not help. */}
      {cannot && !onLike && <p className="ag-w-more" role="status">{r.like?.mine === null ? spoken(likeWords) : <Gold small href="/create">{spoken(likeWords)}</Gold>}</p>}
    </div>
    {r.like && <Flame like={r.like} of={r.who} onLike={onLike} onCannot={() => setCannot(true)} />}
  </li>;
});
