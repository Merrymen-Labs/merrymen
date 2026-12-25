"use client";
/**
 * ONE YES. The whole deal on one sheet, exactly as it will be signed, and under it the bow that signs it. The words above
 * the bow are the ones owners have always agreed to; the bow hears nothing while the numbers in the wallet's hand are not
 * yet the numbers on this sheet.
 */
import { useState, type ReactNode } from "react";
import { ENERGY, isWallTooWide } from "@merrymen/core";
import { count } from "@/lib/format";
import { CAP_FIELD, parseAmount } from "@/lib/parse-amount";
import { TRENCHER_FACTORY } from "@/lib/trencher-permission";
import { Aside, Art, Bow, Fold, Gold, Paper, Quill, Say, type ArtName } from "../../kit";
import { INITIAL_CAPS, type Create } from "../../logic/useCreate";
import { shortDay } from "../../logic/at";
import { useWords } from "../../words";
import { dollars, listFault, LIST_MOST } from "./kept";
import type { Opening } from "./others";
import { readable } from "./readable";
import { FIRST } from "./words";

/** What the page reads from the hook that signs, and the one thing it may start. */
export type Hand = Pick<Create, "goLive" | "busy" | "error" | "status" | "tier" | "energyShort" | "tokensStayBehind">;
const DAY_MS = 86_400_000;

export function Yes({ c, name, number, day, dayIsTheirs, list, ready, opening, nowMs, onDay, onNot }: {
  c: Hand; name: string; number: number; day: number; /** They wrote it themselves; otherwise it is five times one buy. */ dayIsTheirs: boolean;
  /** The things on their list, by name; null is new coins. */ list: string[] | null;
  /** The wallet would sign exactly what is written here. */ ready: boolean; opening: Opening | null; nowMs: number; onDay: (day: number | null) => void; onNot: () => void;
}): ReactNode {
  const say = useWords("first", FIRST), [changing, setChanging] = useState(false), ends = shortDay(nowMs + INITIAL_CAPS.expiryDays * DAY_MS), shut = opening !== null && opening !== "trade", fault = listFault({ list, lost: [] });
  /** Nobody is asked to say yes to this: there is no vault for it, or the list has nothing on it, or too much. */
  const barred = !list && !TRENCHER_FACTORY ? say("yNoVault") : fault ? say(fault === "many" ? "oMany" : "oNothing", { name, n: list!.length, most: LIST_MOST }) : undefined;
  return <>
    <Say size="m">{say(c.error ? "hFailed" : "yHead")}</Say>
    {c.error ? <p className="fi-text fi-warn" role="alert">{readable(c.error, say("hSaidNo"))}{isWallTooWide(c.error) ? <> <Gold small href="/settings#token">{say("hCoins")}</Gold></> : null}</p> : null}
    <div className="fi-deal"><Paper label={say("yLabel")} seed={11}><ul>
      <Item art="arrow">{say("yBuy", { usd: dollars(number) })}</Item>
      <Item art="sun" more={changing ? <DayField number={number} day={day} theirs={dayIsTheirs} onDone={(d) => { setChanging(false); if (d !== undefined) onDay(d); }} /> : null}>{say.with("yDay", { usd: changing ? dollars(day) : <Gold small title={say("yDayAsk")} onPress={() => setChanging(true)}>{dollars(day)}</Gold> })}</Item>
      <Item art="belt">{say("yFall")}</Item>
      <Item art="basket" more={list ? (list.length ? <p>{list.join(", ")}</p> : null) : <p>{say("yCoinsWhy")}</p>}>{list ? say.with("yListed", { list: <Gold small href="/create#coins">{say("yListWord")}</Gold> }) : say.with("yCoins", { new: <Gold small href="/create#coins">{say("yCoinsWord")}</Gold> })}</Item>
      <Item art="lantern">{say("yEnds", { date: ends })}</Item>
    </ul></Paper></div>
    <p className="fi-small">{say("yWho", { usd: dollars(number) })}</p>
    {shut ? <p className="fi-text fi-waits"><b>{say(opening === "exits-only" ? "nSells" : opening === "unknown" ? "nUnknown" : "nHeld")}</b></p> : null}
    <p className="fi-text fi-real">{say(list ? "yListReal" : "yReal", { name })}</p>
    <p className="fi-small">{say("yNext")}</p>
    <div className="fi-yes"><Bow onDraw={c.goLive} disabled={!!barred || changing} busy={!barred && !changing && !ready} why={barred}>{say("yBow", { name })}</Bow><Aside onPress={onNot}>{say("yNot")}</Aside></div>
    <div className="fi-fold"><Fold label={say("yExact")}><dl className="fi-exact">
      {list ? null : <><Pair k={say("yXEntries")} v={say("yXEntriesV")} /><Pair k={say("yXVault")} v={say("yXVaultV")} /><Pair k={say("yXSells")} v={say("yXSellsV", { name })} /></>}
      <Pair k={say("yXLimits")} v={say("yXLimitsV", { buy: dollars(number), day: dollars(day), fall: INITIAL_CAPS.maxDrawdownPct, ops: INITIAL_CAPS.maxOpsPerDay })} /><Pair k={say("yXPass")} v={say("yXPassV", { days: INITIAL_CAPS.expiryDays })} /><Pair k={say("yXChain")} v={say("yXChainV")} />
    </dl><p className="fi-small">{say("yXKey")}</p><Energy c={c} /></Fold></div>
  </>;
}
const Item = ({ art, children, more }: { art: ArtName; children: ReactNode; more?: ReactNode }) => <li><Art name={art} size={29} /><div><p>{children}</p>{more ? <div className="fi-deal-why">{more}</div> : null}</div></li>;
const Pair = ({ k, v }: { k: string; v: string }) => <div><dt>{k}</dt><dd>{v}</dd></div>;

/** The day may be anything from one buy up. What cannot be read, or reads two ways, is asked about and changes nothing. */
function DayField({ number, day, theirs, onDone }: { number: number; day: number; theirs: boolean; onDone: (day: number | null | undefined) => void }): ReactNode {
  const say = useWords("first", FIRST), [text, setText] = useState(String(day)), [error, setError] = useState("");
  const keep = () => {
    const r = parseAmount(text, CAP_FIELD);
    if (!r.ok) { setError(r.reason === "ambiguous" ? say("yDayTwo", { a: r.readings[0]!, b: r.readings[1]! }) : r.reason === "out-of-range" ? say("yDayRange", { min: dollars(CAP_FIELD.min), max: dollars(CAP_FIELD.max) }) : say("yDayNone")); return; }
    if (r.value < number) { setError(say("yDayBelow", { usd: dollars(number) })); return; } onDone(r.value);
  };
  return <div className="fi-day"><Quill value={text} onChange={(v) => { setText(v); setError(""); }} label={say("yDayAsk")} quiet inputMode="decimal" max={12} short autoFocus error={error || undefined} onSend={keep} sendLabel={say("yDayKeep")} />{theirs ? <Gold small onPress={() => onDone(null)}>{say("yDayFive")}</Gold> : <Gold small onPress={() => onDone(undefined)}>{say("vBack")}</Gold>}</div>;
}

/** What $MERRYMEN has to do with it, for somebody whom it concerns. */
function Energy({ c }: { c: Hand }): ReactNode {
  const say = useWords("first", FIRST); if (!c.tier) return null;
  return <>{c.tokensStayBehind ? <p className="fi-small">{say("yBehind", { n: count(c.tier.agentTokens) })}</p> : null}{c.energyShort ? <p className="fi-small">{say("yEnergy", { n: count(ENERGY.fullTokens) })}</p> : null}</>;
}
