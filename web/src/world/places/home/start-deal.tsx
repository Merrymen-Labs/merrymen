"use client";
/**
 * THE WHOLE DEAL, before the one yes. Nobody can read back what the old permission allowed, so two numbers are asked anew;
 * how the agent trades is what it did before. Every line is made from what the hook holds and would sign, and the bow
 * hears nothing while the two numbers are not two good amounts.
 */
import { useEffect, useState, type ReactNode } from "react";
import { ENERGY, isWallTooWide } from "@merrymen/core";
import { count } from "@/lib/format";
import { CAP_FIELD, parseAmount, type ParsedAmount } from "@/lib/parse-amount";
import { TRENCHER_FACTORY } from "@/lib/trencher-permission";
import { Address, Art, Fold, Gold, Paper, Quill, Say, type ArtName } from "../../kit";
import { KnownBow } from "../../parts/known-bow";
import { amount, toTheCent } from "../../logic/amount";
import { shortDay } from "../../logic/at";
import { START } from "../../logic/stop-words";
import { INITIAL_CAPS } from "../../logic/useCreate";
import type { StartAgain } from "../../logic/useStartAgain";
import { useWords } from "../../words";
import { faultWords } from "../first/readable";
import { FIRST } from "../first/words";
import { Out } from "./start";
import { HOME } from "./words";

const DAY_MS = 86_400_000, /** What one hunted coin costs, as planned. */ PLANNED = 2.5, /** How long the bow waits for what they hold in $MERRYMEN: then it is said late, or not at all. */ HELD_MS = 4_000;
/** The ways that trade a list, each in the words of the sheet. */
const WAYS: Record<string, "steady" | "gap" | "even" | "dip" | "ai"> = { "steady-basket": "steady", "weekend-gap": "gap", "even-keel": "even", "dip-hunter": "dip", "llm-strategist": "ai" };

export function Deal({ it, onNot }: { it: StartAgain; onNot: () => void }) {
  const say = useWords("home", HOME), start = useWords("start", START), first = useWords("first", FIRST), { limits, oldAccount, strategy, basket, tier, error } = it, told = error && faultWords(first, error);
  const hunts = strategy === "trencher", noVault = hunts && !TRENCHER_FACTORY, fall = INITIAL_CAPS.maxDrawdownPct, waits = useWaits(tier === null);
  return <>
    {oldAccount && <div className="home-old"><p className="fi-text">{start("elsewhere")}</p><Address value={oldAccount.smartAccount!} label={start("old")} /></div>}
    <Say size="m">{limits ? start("ask", { buy: toTheCent(limits.perTradeUsdg), day: toTheCent(limits.dailyUsdg) }) : start("askOpen")}</Say>
    <Numbers it={it} hunts={hunts} />
    <div className="fi-deal"><Paper label={start("sheet")} seed={11}><ul>
      <Item art="belt">{start("fall", { n: fall })}</Item>
      <Way strategy={strategy} basket={basket} />
      <Item art="lantern" more={start("endsWhy")}>{start("ends", { date: shortDay(Date.now() + INITIAL_CAPS.expiryDays * DAY_MS) })}</Item>
    </ul></Paper></div>
    {it.circleShort && tier ? <p className="fi-text fi-warn">{tier.why === "unreadable" ? start("circleUnread") : <><b>{start("circle")}</b> {start("circleHeld", { need: count(tier.needTokens), held: count(tier.tokens) })}</>} <Gold small href="/settings#way">{say("nLockOther")}</Gold></p> : null}
    {it.energyShort ? <p className="fi-small">{start("energy", { n: count(ENERGY.fullTokens) })}</p> : null}
    <p className="fi-small">{limits ? `${start("who", { usd: toTheCent(limits.perTradeUsdg), n: fall })} ` : null}{start("number")}</p>
    <p className="fi-text fi-real">{start(hunts ? "real" : "realList")}</p>
    {told && <p className="fi-text fi-warn" role="alert">{told}{isWallTooWide(told) ? <> <Gold small href="/settings#token">{say("fewer")}</Gold></> : null}</p>}
    <div className="fi-yes"><KnownBow what="permission" onDraw={it.startAgain} busy={waits && !noVault && !!limits} disabled={noVault || !limits} why={noVault ? start("noVault") : limits ? undefined : start("numbers")}>{start("yes")}</KnownBow></div>
    {noVault && <Gold small href="/settings#way">{say("nLockOther")}</Gold>}
    <div className="fi-fold"><Fold label={first("yExact")}><dl className="fi-exact">
      {hunts && <><Pair k={first("yXEntries")} v={first("yXEntriesV")} /><Pair k={first("yXVault")} v={first("yXVaultV")} /><Pair k={first("yXSells")} v={start("xSells")} /></>}
      {limits && <Pair k={first("yXLimits")} v={start("xLimits", { buy: toTheCent(limits.perTradeUsdg), day: toTheCent(limits.dailyUsdg), fall, ops: INITIAL_CAPS.maxOpsPerDay })} />}
      <Pair k={first("yXPass")} v={first("yXPassV", { days: INITIAL_CAPS.expiryDays })} /><Pair k={first("yXChain")} v={first("yXChainV")} />
    </dl><p className="fi-small">{first("yXKey")}</p>{it.energyShort ? <p className="fi-small">{start("energyMore")}</p> : null}</Fold></div>
    {!oldAccount && !it.sameAccount ? <p className="fi-small">{start.with("keyed", { key: <Gold small href="/withdraw">{start("key")}</Gold> })}</p> : null}
    <p className="home-row"><Out /><Gold small onPress={onNot}>{start("notNow")}</Gold></p>
  </>;
}

const Item = ({ art, children, more }: { art: ArtName; children: ReactNode; more?: ReactNode }) => <li><Art name={art} size={29} /><div><p>{children}</p>{more ? <div className="fi-deal-why"><p>{more}</p></div> : null}</div></li>;
const Pair = ({ k, v }: { k: string; v: string }) => <div><dt>{k}</dt><dd>{v}</dd></div>;
/** How it trades, as it is on file. A way its owner wrote themselves is called by its own name. */
function Way({ strategy, basket }: { strategy: string; basket: string[] }) {
  const start = useWords("start", START), way = WAYS[strategy], names = basket.join(", ");
  return strategy === "trencher" ? <Item art="basket" more={start("huntWhy")}>{start("hunt")}</Item>
    : way ? <Item art="basket" more={way === "dip" ? <>{names}<br />{start("dipWhy")}</> : names}>{start(way)}</Item>
    : <Item art="basket" more={start("ownWhy", { name: strategy })}>{start("own")}</Item>;
}

/** What they hold is read when the page opens. The bow waits for it, but not for ever: a read that hangs keeps nobody from their own agent. */
function useWaits(reading: boolean): boolean {
  const [over, setOver] = useState(false); useEffect(() => { if (!reading) return; const t = setTimeout(() => setOver(true), HELD_MS); return () => clearTimeout(t); }, [reading]);
  return reading && !over;
}

/** The two amounts, typed right here. What reads two ways is asked about, and nothing is rounded or repaired. */
function Numbers({ it, hunts }: { it: StartAgain; hunts: boolean }) {
  const start = useWords("start", START), first = useWords("first", FIRST), [open, setOpen] = useState(!it.limits), each = parseAmount(it.trade, CAP_FIELD), day = parseAmount(it.day, CAP_FIELD);
  const wrong = (r: ParsedAmount): string | undefined => (r.ok || r.reason === "empty" ? undefined : r.reason === "ambiguous" ? first("yDayTwo", { a: r.readings[0]!, b: r.readings[1]! }) : r.reason === "out-of-range" ? first("yDayRange", { min: amount(CAP_FIELD.min), max: amount(CAP_FIELD.max) }) : first("yDayNone"));
  if (!open) return <Gold small onPress={() => setOpen(true)}>{start("other")}</Gold>;
  return <div className="home-numbers">
    <Quill value={it.trade} onChange={it.setTrade} label={first("nArrow")} inputMode="decimal" max={12} short autoFocus error={wrong(each)} hint={hunts && each.ok && each.value < PLANNED ? start("tiny") : undefined} />
    <Quill value={it.day} onChange={it.setDay} label={first("yDayAsk")} inputMode="decimal" max={12} short error={wrong(day) ?? (each.ok && day.ok && each.value > day.value ? first("yDayBelow", { usd: amount(each.value) }) : undefined)} />
  </div>;
}
