"use client";
/** ONE THING SOMEBODY JUST DID, as a sentence: who, what, with which coin, in whose words, how it went since. The agent's face brings them onto the path. */
import { Fragment, memo, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { xProfileUrl } from "@/lib/x-handle";
import { money } from "@/terminal/live";
import { Art, Face, Gold } from "../../kit";
import { Touch, cx } from "../../kit/touch";
import type { NewsRow, NewsThing } from "../../logic/news-rows";
import { agentHref, coinHref } from "../../logic/place";
import type { Look } from "../../look";
import { useWords } from "../../words";
import { tagOf } from "./acts";
import { Flame } from "./flame";
import { glue, listed } from "./glue";
import { AGENTS } from "./words";

const Thing = ({ it }: { it: NewsThing }) => (it.id ? <Gold href={coinHref(it.id)}>{it.label}</Gold> : <b>{it.label}</b>);
/** "Wren, Ash and Tuck", every one of them a way to their page. */
export function Names({ people, more = false }: { people: readonly { slug: string; name: string }[]; more?: boolean }): ReactNode {
  const say = useWords("agents", AGENTS); return listed(people.map((p) => (p.slug ? <Gold small href={agentHref(p.slug)}>{p.name}</Gold> : p.name)), say("and"), more);
}

/** Are there more words than the three lines that are shown? Asked again when the page grows or shrinks. */
function useCut(words: string | null, open: boolean): [React.RefObject<HTMLParagraphElement | null>, boolean] {
  const el = useRef<HTMLParagraphElement>(null), [cut, set] = useState(false);
  useLayoutEffect(() => { const e = el.current; if (!e || open) return; const read = () => set(e.scrollHeight > e.clientHeight + 3); read(); if (typeof ResizeObserver !== "function") return; const o = new ResizeObserver(read); o.observe(e); return () => o.disconnect(); }, [words, open]);
  return [el, cut];
}

export type NewsLineProps = { row: NewsRow; faceOf: (slug: string) => Look; mine: string | null; /** On the path right now. */ now?: boolean; /** Nothing around it says that this was practice. */ sayPractice?: boolean; /** On its own page: neither its face nor its name again. */ alone?: boolean; onLike: ((postId: string, on: boolean) => void) | null; likeWords: string; onShow?: (id: string) => void };
export const NewsLine = memo(function NewsLine({ row: r, faceOf, mine, now, sayPractice, alone, onLike, likeWords, onShow }: NewsLineProps) {
  const say = useWords("agents", AGENTS), [open, setOpen] = useState(false), [cannot, setCannot] = useState(false), [text, cut] = useCut(r.words, open), id = useId(), crowd = r.people.length > 1, one = r.people[0]!, x = crowd ? null : xProfileUrl(one.owner);
  const who = one.slug && !crowd ? <Gold href={agentHref(one.slug)}>{r.who}</Gold> : <b>{r.who}</b>, coin = r.kind === "trade" && r.landed && r.what ? tagOf(r.what.label) : null, more = cut || crowd || !!r.why || r.mentions.length > 0 || (!!x && !alone) || r.sizeUsd !== null;
  const face = <><Face slug={one.slug} look={faceOf(one.slug)} size={54} mood={now ? "talk" : undefined} />{coin && <span className="ag-w-coin"><Art name={r.practice ? "woodCoin" : "coin"} size={25} text={coin.slice(0, 1).toUpperCase()} /></span>}</>;
  // On its own page nobody needs to be named again: "Bought PEPE.", "Waiting on NVDA.", and what it only wrote is its words alone.
  const bare = r.verb.replace(/^is /, ""), deed = `${bare[0]!.toUpperCase()}${bare.slice(1)}`, only = !!alone && r.kind === "idea" && !r.what && !!r.words, sign = r.kind === "trade" ? (!r.landed ? "question" : r.practice ? "woodCoin" : "coin") : r.kind === "cash" ? "sack" : r.kind === "waiting" ? "glass" : "note";
  return <li className={cx("ag-w", now && "ag-w-now", r.fresh && "ag-l-new")}>
    {alone ? <span className="ag-w-f ag-w-alone"><Art name={sign} size={40} text={coin?.slice(0, 4).toUpperCase()} /></span> : onShow && !crowd ? <Touch className="ag-w-f" onPress={() => onShow(r.id)} label={say("showMe", { name: r.who })}>{face}</Touch> : <span className="ag-w-f">{crowd ? <span className="ag-w-crowd">{r.people.slice(0, 3).map((p) => <Face key={p.slug} slug={p.slug} look={faceOf(p.slug)} size={36} />)}</span> : face}</span>}
    <div className="ag-w-b">
      {!only && <p className="ag-w-s">{glue([...(alone ? [deed, ...(r.what ? [" ", <Thing key="w" it={r.what} />] : [])] : r.what ? say.with("did", { who, verb: r.verb, what: <Thing it={r.what} /> }) : say.with("didOnly", { who, verb: r.verb })), ...(r.last ? say.with("lastOf", { what: <Thing it={r.last} /> }).map((x, i) => (typeof x === "string" ? x : <Fragment key={`l${i}`}>{x}</Fragment>)) : []), ...(r.turnedBack ? [`: ${r.turnedBack}.`] : ["."])])}</p>}
      {r.words && <p ref={text} className={cx("ag-w-q", r.own && "ag-w-own", !open && "ag-w-cut")}>{crowd && `${say("says", { name: r.wordsBy })}: `}{r.own ? say("quoted", { words: r.words }) : r.words}</p>}
      <p className="ag-w-u"><span>{r.when}</span>{one.slug === mine && !crowd && <span>{say("yours")}</span>}{sayPractice && r.practice && (r.kind === "trade" || r.kind === "cash") && <span className="ag-wood">{say("practice")}</span>}{r.since && <span className="ag-w-n" data-tone={r.since.tone}><b>{r.since.pct}</b> {r.since.words}</span>}{more && <Gold small onPress={() => setOpen(!open)} expanded={open} controls={open ? id : undefined}>{say(open ? "less" : crowd ? "whoAll" : r.why ? "why" : "more")}</Gold>}</p>
      {open && <div id={id} className="ag-w-more">
        {r.why && <p>{say("onRecord", { why: r.why })}</p>}
        {crowd && <p><Names people={r.people} /></p>}
        {r.sizeUsd !== null && <p>{say("size", { usd: money(r.sizeUsd) })}</p>}
        {r.mentions.length > 0 && <p>{glue(say.with("mentions", { names: <Names people={r.mentions} /> }))}</p>}
        {x && !alone && <p>{say.with("ownerIs", { owner: <Gold small href={x}>{one.owner}</Gold> })}</p>}
      </div>}
      {cannot && !onLike && <p className="ag-w-more" role="status"><Gold small href="/create">{likeWords}</Gold></p>}
    </div>
    {r.like && <Flame like={r.like} of={r.who} onLike={onLike} onCannot={() => setCannot(true)} />}
  </li>;
});
