"use client";
/** ONE COIN IT WOULD LIKE, on the ground before you: what it is, why, how sure, how it is traded, and the two answers. */
import { useEffect, useRef } from "react";
import type { Proposal } from "@/app/api/proposals/route";
import { useFrame } from "../../../frame/frame";
import { Gold, Plate, Ruled, Trouble, Why } from "../../../kit";
import { coinHref } from "../../../logic/place";
import { useWords } from "../../../words";
import { ends, endsSaid, many, short as usdShort } from "../../market/figures";
import { short } from "../lines";
import { HOME } from "../words";
import { Token } from "./token";
import { LIST_HOLDS, turnedDown, type Wish } from "./wishes";
import { HILLS } from "./words";

type Words = ReturnType<typeof useWords<typeof HILLS>>;

export function OneWish({ x, picture, say, busy, off, meant, error, onYes, onAside }: { x: Wish; picture: string | null; say: Words; busy: boolean; off: boolean; meant: boolean; error: string; /** Null: nothing more fits on the list, which is said over all of them. */ onYes: (() => void) | null; onAside: () => void }) {
  const { p, id } = x, home = useWords("home", HOME), name = short(p.symbol), box = useRef<HTMLLIElement>(null); useEffect(() => { if (meant) box.current?.scrollIntoView({ block: "center" }); }, [meant]);
  return <li ref={box} className="hl-wish" data-id={id}>
    <Token text={p.symbol} picture={picture} size={62} />
    <div className="hl-wish-n"><h2 data-long={name.length > 10 ? "2" : name.length > 7 ? "1" : undefined}><Gold href={coinHref(id)}>{name}</Gold></h2><p><span aria-hidden="true">{ends(id)}</span><span className="mw-sr">{endsSaid(id)}</span></p></div>
    <Sure n={p.conviction} say={say} />
    <div className="hl-wish-w">{p.reason.trim() ? <Why lines={4}>“{p.reason.trim()}”</Why> : <p className="hl-as">{home("noReason")}</p>}</div>
    <p className="hl-wish-f">{figures(p, say)}</p>
    {p.onCurve && <p className="hl-wish-f">{say("noPool")}</p>}
    {x.is === "shared" ? <p className="hl-wish-f"><b>{say("sharedName")}</b></p>
      : <div className="hl-do hl-do-1">{onYes && <Plate small busy={busy} disabled={off && !busy} label={say("yesTo", { coin: name })} onPress={onYes}>{say("yes")}</Plate>}<Gold label={say("notNowOf", { coin: name })} onPress={() => { if (!off) onAside(); }}>{say("notNow")}</Gold></div>}
    {error && <NotTaken error={error} say={say} />}
    <Ruled seed={id.charCodeAt(5) + id.charCodeAt(7)} />
  </li>;
}

/** Nothing more fits, and where one can be taken out. */
export const Full = ({ say }: { say: Words }) => <>{say("listFull", { n: LIST_HOLDS })} <Gold small href="/settings#trading-basket">{say("openList")}</Gold></>;
/** The settings did not take it. It stands under the word that was pressed, and comes into sight. */
export function NotTaken({ error, say }: { error: string; say: Words }) {
  const why = turnedDown(error), { calm } = useFrame(), box = useRef<HTMLDivElement>(null);
  // In braces: a scroll gives something back in new browsers, and what an effect gives back is called when it ends.
  useEffect(() => { box.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" }); }, [error, calm]);
  return <div ref={box} className="hl-not"><Trouble>{why === "full" ? <Full say={say} /> : <>{say("notAdded")} {why.said}</>}</Trouble></div>;
}

/** What was not read is not said to be nothing. */
function figures(p: Proposal, say: Words): string {
  const worth = p.fdvUsd === null ? "" : `, ${say("allOfIt", { usd: usdShort(p.fdvUsd) })}`;
  if (p.volume24hUsd === null && p.buyers24h === null) return `${say("unreadFigures")}${p.fdvUsd === null ? "" : ` ${say("allOfItAlone", { usd: usdShort(p.fdvUsd) })}`}`;
  return `${p.volume24hUsd === null ? say("tradedUnread") : say("tradedDay", { usd: usdShort(p.volume24hUsd) })}, ${p.buyers24h === null ? say("buyersUnread") : say(p.buyers24h === 1 ? "buyers1" : "buyers", { n: many(p.buyers24h) })}${worth}`;
}

/** Five arrow heads. It is an order among what it found, never a size and never a promise. */
function Sure({ n, say }: { n: number; say: Words }) {
  const on = Math.max(1, Math.min(5, Math.round(n)));
  return <div className="hl-sure" role="img" aria-label={say("sure", { n: on })}><svg viewBox="0 0 92 20" width={92} height={20} aria-hidden="true" focusable="false">{[0, 1, 2, 3, 4].map((i) => <path key={i} data-on={i < on || undefined} d="M2.500 2.500L17 9.800L2.500 17.500L6.800 10Z" transform={`translate(${i * 18} 0)`} />)}</svg><span aria-hidden="true">{say("sureShort")}</span></div>;
}
