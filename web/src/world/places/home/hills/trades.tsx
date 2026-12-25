"use client";
/**
 * ALL TRADES, day by day: what became of each, in one short line, and the whole story behind it. Only what the chain says
 * happened is counted. The same coin turned back again and again for one reason is one line that says how often and opens.
 */
import { useId, useMemo, useState, type ReactNode } from "react";
import { useFrame, useOwner } from "../../../frame/frame";
import { OnHill } from "../../../frame/hill";
import { useNow } from "../../../frame/now";
import { Art, Gold, Say, Why } from "../../../kit";
import { cx, Touch } from "../../../kit/touch";
import { amount } from "../../../logic/amount";
import { clock, day } from "../../../logic/at";
import type { OwnerTrade } from "../../../logic/owner-feed";
import { tradeHref } from "../../../logic/place";
import { REFUSED, refusedKey } from "../../../logic/refusals";
import { useWords } from "../../../words";
import { useGlide } from "../../market/glide";
import { short } from "../lines";
import { amountOf } from "../said";
import { HOME } from "../words";
import { Shut, useAtHome, useBook, useTop } from "./book";
import { countOf, daysOf, shown, type Day, type Line, type Show } from "./days";
import { signed } from "./figures";
import { Week } from "./week";
import { HILLS } from "./words";

export default function Trades() {
  const book = useBook(), say = useWords("hills", HILLS); return book === "open" ? <Open /> : <Shut book={book} label={say("tradesLabel")} />;
}

type Words = ReturnType<typeof useWords<typeof HILLS>>;

function Open() {
  const say = useWords("hills", HILLS), home = useWords("home", HOME), o = useOwner(), { go } = useFrame(), { feed, nowMs, checked } = useNow(), [show, setShow] = useState<Show>("all"), all = useMemo(() => feed?.trades ?? [], [feed]); useAtHome();
  const n = countOf(all), days = useMemo(() => daysOf(shown(all, show), nowMs), [all, show, nowMs]), list = useGlide<HTMLDivElement>(show), top = useTop();
  if (!all.length) return <OnHill label={say("tradesLabel")} top={top} className="hl"><Say>{checked ? say("noneSaved") : home(feed?.landed === 0 && !o.autonomy.simulated ? "never" : "noTrades")}</Say>{checked && <Why>{say("noneSavedWhy")}</Why>}
    <div className="hl-do"><Gold onPress={() => { o.setChatDraft(home("askWhyText")); go("/agent"); }}>{home("askWhy")}</Gold></div></OnHill>;

  const many = (k: number) => <b key="n" className="hl-nb">{say(k === 1 ? "trade1" : "trades", { n: k })}</b>, orders = (k: number) => say(k === 1 ? "back1" : "backs", { n: k }).replace(" ", "\u00a0"), full = feed?.full === true, least = full || checked;
  // A list that was cut, or books that are being checked: what stands here is the least there was.
  const head = n.real ? say.with(least ? "weekLeast" : "week", { n: many(n.real) }) : n.practice ? say.with(least ? "weekLeastP" : "weekP", { n: many(n.practice) }) : say(checked ? "noneSaved" : full ? "lastNone" : "weekNone");
  const none = !n.real && !n.practice, under = [n.real && n.practice ? say("andP", { n: n.practice }) : "", n.back ? say(full && !none ? "backLeast" : "turnedBack", { n: orders(n.back) }) : "", n.way ? say("oneWay", { n: orders(n.way) }) : "", checked ? say("someSaved") : full && none ? say("lastNoneWhy") : ""].filter(Boolean).join(" ");
  const word = (k: Show, key: "all" | "done" | "onlyBought" | "onlySold" | "turned") => <Gold key={k} current={show === k} onPress={() => setShow(k)}>{say(key)}</Gold>;
  return <OnHill label={say("tradesLabel")} top="full" className="hl">
    <Say>{head}</Say>{under && <p className="hl-as">{under}</p>}
    <Week all={all} nowMs={nowMs} show={show} />
    <div className="hl-show"><Why>{say.with("show", { all: word("all", "all"), done: word("done", "done"), bought: word("bought", "onlyBought"), sold: word("sold", "onlySold"), turned: word("turned", "turned") })}</Why></div>
    <div ref={list} className="hl-days">
      {days.length ? days.map((d) => <OneDay key={d.key} d={d} nowMs={nowMs} say={say} mixed={n.real > 0} />) : <p className="hl-as">{say(({ all: "noneDone", done: "noneDone", bought: "noneBought", sold: "noneSold", turned: "noneTurned" } as const)[show])}</p>}
    </div>
    <p className="hl-rule">{say(full ? "endFull" : "end")}</p><div className="hl-do"><Gold href="/home">{say("back")}</Gold></div>
  </OnHill>;
}

function OneDay({ d, nowMs, say, mixed }: { d: Day; nowMs: number; say: Words; mixed: boolean }) {
  const id = useId();
  return <section aria-labelledby={id} className="hl-day" data-id={`day${d.key}`}>
    <h2 id={id}>{d.nights === null ? say("undated") : d.nights === 0 ? say("today") : d.nights === 1 ? say("yesterday") : day(d.atMs!, nowMs)}</h2>
    <ul role="list">{d.lines.map((l) => <OneLine key={l.key} l={l} say={say} mixed={mixed} />)}</ul>
  </section>;
}

/** What it was, as far as it is known. The name a coin's maker chose can be anything, so it is cut short. */
export function whatOf(t: OwnerTrade, say: Words): string {
  if (t.op !== "trade") return say(({ "vault-in": "vaultIn", "vault-out": "vaultOut", transfer: "transfer", energy: "energy", other: "other" } as const)[t.op]);
  const name = t.symbol ?? t.name, coin = name ? short(name) : say("aCoin"), first = name ? short(name) : say("aCoinFirst");
  switch (t.outcome) {
    case "landed": case "paper": return say(t.side === "sell" ? "sold" : t.side === "buy" ? "bought" : "traded", { coin });
    case "refused": return say(t.side === "sell" ? "triedSell" : t.side === "buy" ? "triedBuy" : "tried", { coin });
    case "reverted": return say("failed", { coin: first }); case "dropped": return say("dropped", { coin: first }); case "pending": return say("sent", { coin: first }); default: return say("unknown", { coin: first });
  }
}

function OneLine({ l, say, mixed }: { l: Line; say: Words; mixed: boolean }) {
  const no = useWords("refused", REFUSED), home = useWords("home", HOME), [open, setOpen] = useState(false), id = useId(), { t, all } = l, many = all.length > 1, first = all.at(-1)!;
  const at = (x: OwnerTrade) => (x.atMs === null ? null : clock(x.atMs)), trade = t.op === "trade", rule = refusedKey(t.rule), sale = trade && t.outcome === "landed" && t.side === "sell", by = sale && t.realizedVouched ? t.realizedUsdg : null, way = by === null ? null : Math.abs(by) < 0.005 ? "even" : by > 0 ? "more" : "less";
  const time = !many ? at(t) : t.atMs !== null && first.atMs !== null ? say("between", { from: at(first)!, to: at(t)! }) : null;
  // A row says the hour, then the one thing to know about it.
  const word = t.outcome === "refused" ? (trade ? (rule ? no(rule) : home("noRule")) : say("qRefused")) : t.outcome === "reverted" ? (trade ? home("failedWhy") : say("qReverted")) : t.outcome === "dropped" ? (trade ? home("droppedWhy") : say("qDropped")) : t.outcome === "pending" ? say("onIts") : t.outcome === "unknown" ? (trade ? null : say("qUnknown")) : sale && by === null ? say("noProof") : t.reason;
  const hour = [time, t.outcome === "paper" && mixed ? say("inPractice") : null].filter(Boolean).join(" · "), paid = amountOf(t), title = whatOf(t, say), size = paid === null ? null : amount(paid);
  const inside: ReactNode = <>
    <span className="hl-art"><Mark t={t} /></span>
    <span className="hl-t-n">{many ? <>{title}, <i>{say("times", { n: all.length })}</i></> : title}</span><span className="hl-t-r">{many ? "" : size}</span>
    <span className="hl-t-u">{hour && <i>{hour}</i>}{hour && word ? " " : ""}{word}</span>
    {way && <span className="hl-t-b" data-way={way}>{signed(Math.abs(by!), way)}</span>}</>;
  return <li className={cx("hl-t", !trade && "hl-t-q")} data-id={l.key} data-out={t.outcome}>
    {many ? <><Touch className="hl-t-in" expanded={open} controls={id} sound="paper" onPress={() => setOpen(!open)}>{inside}</Touch>
      <ul id={id} hidden={!open} role="list" className="hl-t-all">{all.map((x, i) => <li key={x.key ?? i}>{x.id !== null ? <Gold href={tradeHref(String(x.id))}>{at(x) ?? say("undated")}</Gold> : at(x) ?? say("undated")}{amountOf(x) !== null && <span>{amount(amountOf(x)!)}</span>}</li>)}</ul></>
      : t.id !== null ? <Touch className="hl-t-in" href={tradeHref(String(t.id))}>{inside}</Touch> : <div className="hl-t-in">{inside}</div>}
  </li>;
}

/** The coin, and whether it came: whole, wooden for practice, faded when it stayed where it was. */
function Mark({ t }: { t: OwnerTrade }) {
  const text = (t.symbol ?? t.name ?? "?").replace(/^\$/, "").slice(0, 5);
  if (t.op === "vault-in" || t.op === "vault-out") return <Art name="chest" size={40} />; if (t.op === "energy") return <Art name="lamp" size={40} />; if (t.op !== "trade") return <Art name="out" size={40} />;
  return <Art name={t.outcome === "paper" ? "woodCoin" : "coin"} size={44} text={text} />;
}
