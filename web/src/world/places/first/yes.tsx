"use client";
/**
 * ONE YES. Three truths on one sheet: what they may do by themselves, up to which number and until when; what has to be
 * there before anything starts; and that all of it can be lost. None of the three is behind a word, only what explains it
 * is, and everything else waits behind one line under the bow. The bow hears nothing while the numbers in the wallet's
 * hand are not yet the numbers on this sheet.
 */
import { useId, useState, type ReactNode } from "react";
import { ENERGY, isWallTooWide } from "@merrymen/core";
import { count } from "@/lib/format";
import { CAP_FIELD, parseAmount } from "@/lib/parse-amount";
import { TRENCHER_FACTORY } from "@/lib/trencher-permission";
import { Aside, Art, Fold, Gold, Paper, Quill, Say as Head, type ArtName } from "../../kit";
import { KnownBow } from "../../parts/known-bow";
import { INITIAL_CAPS, type Create } from "../../logic/useCreate";
import { shortDay } from "../../logic/at";
import { freeAs, type PlanOffer } from "../../logic/plan";
import { useWords, type Say } from "../../words";
import { dollars, listFault, LIST_MOST } from "./kept";
import type { Opening } from "./others";
import { faultWords, together } from "./readable";
import { FIRST } from "./words";

/** What the page reads from the hook that signs, and the one thing it may start. */
export type Hand = Pick<Create, "goLive" | "busy" | "error" | "status" | "tier" | "energyShort" | "tokensStayBehind">;
const DAY_MS = 86_400_000, { expiryDays: days, maxDrawdownPct: fall, maxOpsPerDay: ops } = INITIAL_CAPS;
type Truth = "may" | "start" | "lose";
/** What they picked is named in the line itself: as many as stand behind "It buys", and how many more there are. */
const LINE = 21;
function named(say: Say<typeof FIRST>, list: readonly string[]): string {
  if (!list.length) return say("yLoseListWord"); const as = (n: number) => (n < list.length ? say("yNamesMore", { some: list.slice(0, n).join(", "), n: list.length - n }) : together(say, list));
  let n = list.length; while (n > 1 && as(n).length > LINE) n--; return as(n);
}

export function Yes({ c, name, number, day, dayIsTheirs, list, ready, opening, offer = null, nowMs, onDay, onNot }: {
  c: Hand; name: string; number: number; day: number; /** They wrote it themselves; otherwise it is five times one buy. */ dayIsTheirs: boolean;
  /** The things on their list, by name; null is new coins. */ list: string[] | null;
  /** The wallet would sign exactly what is written here. */ ready: boolean; opening: Opening | null; /** What one costs, while the house asks a price. */ offer?: PlanOffer | null; nowMs: number; onDay: (day: number | null) => void; onNot: () => void;
}): ReactNode {
  const say = useWords("first", FIRST), date = shortDay(nowMs + days * DAY_MS), usd = dollars(number), fault = listFault({ list, lost: [] }), told = c.error && faultWords(say, c.error);
  /** Nobody is asked to say yes to this: there is no vault for it, or the list has nothing on it, or too much. */
  const barred = !list && !TRENCHER_FACTORY ? say("yNoVault") : fault ? say(fault === "many" ? "oMany" : "oNothing", { name, n: list!.length, most: LIST_MOST }) : undefined;
  // One of them says more at a time. Where the choice of coins is what stands in the way, that one is open already.
  const [more, setMore] = useState<Truth | null>(barred ? "lose" : null), [changing, setChanging] = useState(false), at = (t: Truth) => ({ open: more === t, onOpen: () => { setMore(more === t ? null : t); setChanging(false); } });
  const start = opening === "trade" || opening === null ? "yStart" : opening === "unknown" ? "yStartUnread" : opening === "exits-only" ? "yStartSells" : "yStartHeld", shut = start === "yStartHeld" || start === "yStartSells";
  return <>
    <Head size="m">{say(told ? "hFailed" : "yHead")}</Head>
    {told ? <p className="fi-text fi-warn" role="alert">{told}{isWallTooWide(told) ? <> <Gold small href="/settings#token">{say("hCoins")}</Gold></> : null}</p> : null}
    <div className="fi-deal fi-truths"><Paper label={say("yLabel")} seed={11}><ul>
      <Line art="arrow" {...at("may")} word={say("yMayWord")} say={(alone) => say.with("yMay", { name, alone, usd, day: dollars(day), date })}>
        <p>{say(list ? "yMayWhyList" : "yMayWhy", { fall })}</p>
        {changing ? <DayField number={number} day={day} theirs={dayIsTheirs} onDone={(d) => { setChanging(false); if (d !== undefined) onDay(d); }} /> : <p>{say.with("yDay", { usd: <Gold small title={say("yDayAsk")} onPress={() => setChanging(true)}>{dollars(day)}</Gold> })}</p>}
      </Line>
      <Line art="gate" {...at("start")} word={say(start === "yStartSells" ? "yStartSellsWord" : "yStartWord")} say={(real) => say.with(start, { real })}>
        <p>{shut ? say("yStartHeldWhy", { days }) : `${say("yStartWhy")}${opening === "trade" ? ` ${say("yStartOpen")}` : opening === "unknown" ? ` ${say("yStartMayWait")}` : ""}`}</p>
      </Line>
      <Line art="coin" {...at("lose")} word={list ? named(say, list) : say("yLoseWord")} say={(coins) => say.with(list ? "yLoseList" : "yLose", { coins })}>
        {list && !list.length ? null : <p>{list ? say("yLoseListWhy", { list: list.join(", ") }) : say("yLoseWhy")}</p>}<p><Gold small href="/create#coins">{say(list ? "yRepick" : "yPick")}</Gold></p>
      </Line>
    </ul></Paper></div>
    {offer ? <p className="fi-small fi-price">{priceOf(say, offer)}</p> : null}
    <div className="fi-yes"><KnownBow what="permission" onDraw={c.goLive} disabled={!!barred || changing} busy={!barred && !changing && !ready} why={barred ?? (changing ? say("yDayFirst") : undefined)}>{say("yBow", { name })}</KnownBow><Aside onPress={onNot}>{say("yNot")}</Aside></div>
    <div className="fi-fold"><Fold label={say("yExact")}><dl className="fi-exact">
      <Pair k={say("yXLimits")} v={say("yXLimitsV", { buy: usd, day: dollars(day), fall, ops })} /><Pair k={say("yXWho")} v={say("yWho", { usd, date, fall })} />
      {list ? <>{list.length ? <Pair k={say("yXList")} v={list.join(", ")} /> : null}<Pair k={say("yXSells")} v={say("yXSellsList", { name })} /></> : <><Pair k={say("yXEntries")} v={say("yXEntriesV")} /><Pair k={say("yXVault")} v={say("yXVaultV")} /><Pair k={say("yXSells")} v={say("yXSellsV", { name })} /></>}
      <Pair k={say("yXPass")} v={say("yXPassV", { days })} /><Pair k={say("yXChain")} v={say("yXChainV")} />
    </dl><p className="fi-small">{say("yXKey")}</p><Energy c={c} /></Fold></div>
  </>;
}
/** What it costs, before anybody says yes to it. */
function priceOf(say: Say<typeof FIRST>, o: PlanOffer): string {
  const free = freeAs(o.freeDays), then = { usd: dollars(o.price), days: o.days };
  return free === "none" ? say("yPriceNow", then) : `${say(free === "week" ? "yPriceWeek" : "yPriceDays", { free: o.freeDays })} ${say("yPriceThen", then)}`;
}
/** One truth. Its gold word opens, right under it, what explains it. */
function Line({ art, say, word, open, onOpen, children }: { art: ArtName; say: (gold: ReactNode) => ReactNode; word: string; open: boolean; onOpen: () => void; children: ReactNode }) {
  const id = useId(); return <li><Art name={art} size={30} /><div><p>{say(<Gold small expanded={open} controls={open ? id : undefined} onPress={onOpen}>{word}</Gold>)}</p>{open ? <div id={id} className="fi-deal-why">{children}</div> : null}</div></li>;
}
const Pair = ({ k, v }: { k: string; v: string }) => <div><dt>{k}</dt><dd>{v}</dd></div>;

/** The day may be anything from one buy up. What cannot be read, or reads two ways, is asked about and changes nothing. */
function DayField({ number, day, theirs, onDone }: { number: number; day: number; theirs: boolean; onDone: (day: number | null | undefined) => void }): ReactNode {
  const say = useWords("first", FIRST), [text, setText] = useState(String(day)), [error, setError] = useState("");
  const keep = () => {
    const r = parseAmount(text, { ...CAP_FIELD, min: 0 });
    if (!r.ok) { setError(r.reason === "ambiguous" ? say("yDayTwo", { a: r.readings[0]!, b: r.readings[1]! }) : r.reason === "out-of-range" ? say("yDayRange", { min: dollars(number), max: dollars(CAP_FIELD.max) }) : say("yDayNone")); return; }
    if (r.value < number) { setError(say("yDayBelow", { usd: dollars(number) })); return; } onDone(r.value);
  };
  return <div className="fi-day"><Quill value={text} onChange={(v) => { setText(v); setError(""); }} label={say("yDayAsk")} inputMode="decimal" max={12} short autoFocus error={error || undefined} onSend={keep} sendLabel={say("yDayKeep")} />{theirs ? <Gold small onPress={() => onDone(null)}>{say("yDayFive")}</Gold> : <Gold small onPress={() => onDone(undefined)}>{say("vBack")}</Gold>}</div>;
}

/** What $MERRYMEN has to do with it, for somebody whom it concerns. */
function Energy({ c }: { c: Hand }): ReactNode {
  const say = useWords("first", FIRST); if (!c.tier) return null;
  return <>{c.tokensStayBehind ? <p className="fi-small">{say("yBehind", { n: count(c.tier.agentTokens) })}</p> : null}{c.energyShort ? <p className="fi-small">{say("yEnergy", { n: count(ENERGY.fullTokens) })}</p> : null}</>;
}
