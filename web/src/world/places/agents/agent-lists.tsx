"use client";
/** THE LISTS ON AN AGENT'S PAGE: its best sales, everything it bought and sold, what it holds. Every sentence for what is missing comes from useAgentProfile. */
import { useMemo, useState, type ReactNode } from "react";
import { tokenFor } from "@/terminal/beat";
import type { LiveToken } from "@/terminal/live";
import type { ProfileAgent } from "@/terminal/profile-view";
import { topTradeFigures } from "@/terminal/profile-view";
import { sizeText, swapRowsOfProfile, type SwapRow } from "@/terminal/swaps";
import { usd } from "@/lib/format";
import { pctBps } from "@/terminal/live";
import { Art, Fold, Gold, Row, Rows, Say as Head } from "../../kit";
import { Touch } from "../../kit/touch";
import { exactly } from "../../logic/at";
import { coinHref } from "../../logic/place";
import { calledWhat } from "../../logic/shared-name";
import type { useAgentProfile } from "../../logic/useAgentProfile";
import { agoWords } from "../../logic/when";
import { useWords } from "../../words";
import { tagOf } from "./acts";
import { after } from "./filter";
import { glue, listed } from "./glue";
import { plain } from "./plain";
import { AGENTS } from "./words";

type Profile = ReturnType<typeof useAgentProfile>;
/** What was won or lost on practice is wood, like its coins: green and red are for real money. */
const Coin = ({ name, wood }: { name: string | null; wood: boolean }) => <Art name={wood ? "woodCoin" : "coin"} size={42} text={name ? tagOf(name).slice(0, 4).toUpperCase() : "?"} />;
/** A coin is linked only where its address is known for sure: a name alone can belong to two. */
const linkOf = (tokens: readonly LiveToken[], symbol: string | null) => { const t = symbol ? tokenFor(tokens, symbol) : null; return t ? coinHref(t.id) : undefined; };
function Part({ title, children, id }: { title: string; children: ReactNode; id?: string }) { return <section className="ag-part" aria-label={title} id={id}><Head as="h2" size="s">{title}</Head>{children}</section>; }

export function Best({ p, agent, tokens }: { p: Profile; agent: ProfileAgent; tokens: readonly LiveToken[] }) {
  const say = useWords("agents", AGENTS); if (p.topTradesPhase === "absent" || !p.topTrades) return null; const title = say(agent.mode === "paper" ? "bestPractice" : "best");
  return <Part title={title}>{p.topTradesPhase === "unread" ? <p className="ag-long" role="status">{say("bestUnread")}</p> : p.topTradesPhase === "none" ? <p className="ag-long">{say("bestNone")}</p> : <Rows label={title}>{p.topTrades.map((t, i) => {
    const f = topTradeFigures(t, p.showMoney), name = calledWhat(t.symbol, t.displayName); return <Row key={t.id} title={name ?? say("noNameCoin")} href={linkOf(tokens, t.symbol)} art={<span className="ag-r-art"><b className="ag-r-place">{i + 1}</b><Coin name={name} wood={t.paper} /></span>} right={t.paper ? <span className="ag-wood">{f.pct}</span> : f.pct} rightUnder={f.usd ?? undefined} tone={t.paper ? undefined : f.tone === "up" ? "more" : "less"} />;
  })}</Rows>}</Part>;
}

const FIRST = 6, SIDES = ["showAll", "showBought", "showSold"] as const;
export function Trades({ p, tokens, nowMs }: { p: Profile; tokens: readonly LiveToken[]; nowMs: number }) {
  const say = useWords("agents", AGENTS), [long, setLong] = useState(FIRST), [side, setSide] = useState<(typeof SIDES)[number]>("showAll"), all = useMemo(() => (p.recentTrades ? swapRowsOfProfile(p.recentTrades) : []), [p.recentTrades]), [open, ...rest] = p.tradeNotes.filter((x) => /private|only you/i.test(x)).concat(p.tradeNotes.filter((x) => !/private|only you/i.test(x))), privacy = open && /private|only you/i.test(open) ? open : null, notes = privacy ? rest : p.tradeNotes;
  // One side alone can be asked for once there is more than one looks through at once.
  const both = all.length > FIRST && all.some((r) => r.side === "buy") && all.some((r) => r.side === "sell"), now = both ? side : "showAll", next = after(SIDES, now), rows = now === "showAll" ? all : all.filter((r) => r.side === (now === "showBought" ? "buy" : "sell"));
  const did = (r: SwapRow) => say(r.side === "buy" ? "bought" : r.side === "sell" ? "sold" : "swapped"), line = (r: SwapRow) => {
    const name = calledWhat(r.symbol, r.displayName), size = sizeText(r, p.showMoney), money = p.showMoney && r.realizedUsd !== null && Number.isFinite(r.realizedUsd) ? `${r.realizedUsd >= 0 ? "+" : "−"}${usd(Math.abs(r.realizedUsd))}` : null, won = r.side === "sell" && r.realizedBps !== null;
    return <Row key={r.id} title={r.side === "buy" || r.side === "sell" ? say(r.side === "buy" ? "oBought" : "oSold", { what: name ?? say("noNameCoin") }) : `${did(r)[0]!.toUpperCase()}${did(r).slice(1)} ${name ?? say("noNameCoin")}`} under={<>{r.at !== null ? <time dateTime={new Date(r.at * 1000).toISOString()} title={exactly(r.at * 1000)}>{agoWords(r.at * 1000, nowMs)}</time> : say("noTime")}{r.paper && <>, <span className="ag-wood">{say("practice")}</span></>}{size && `, ${size}`}</>} href={linkOf(tokens, r.symbol)} art={<Coin name={name} wood={r.paper} />} right={won ? (r.paper ? <span className="ag-wood">{pctBps(r.realizedBps!)}</span> : pctBps(r.realizedBps!)) : undefined} rightUnder={won ? money ?? undefined : undefined} tone={won && !r.paper ? (r.realizedBps! < 0 ? "less" : r.realizedBps! > 0 ? "more" : undefined) : undefined} />;
  };
  return <Part title={say("trades")}>{p.tradesPhase === "unread" ? <p className="ag-long" role="status">{say("tradesUnread")}</p> : p.tradesPhase === "loading" ? <p className="ag-long">{say("lookingUp")}</p> : !rows.length ? <p className="ag-long">{say("tradesNone")}</p> : <>
    {privacy && <p className="ag-small">{plain(privacy, say)}</p>}
    {both && <div className="ag-filter"><p>{glue(say.with("filterOnly", { what: <Touch key="what" className="mw-gold" sound="tick" label={say("turn", { now: say(now), next: say(next) })} onPress={() => { setSide(next); setLong(FIRST); }}><span className="mw-dots" key={now}>{say(now)}</span></Touch> }))}</p></div>}
    <Rows label={say("trades")}>{rows.slice(0, long).map(line)}</Rows>
    {rows.length > long && <p className="ag-more"><Gold onPress={() => setLong((n) => n + 20)}>{say("showMore")}</Gold></p>}
    {notes.length > 0 && <Fold label={say("howCounted")}>{notes.map((x) => <p key={x} className="ag-long">{plain(x, say)}</p>)}</Fold>}</>}</Part>;
}

export function Holds({ p, tokens, instead }: { p: Profile; tokens: readonly LiveToken[]; /** Nobody has read yet what it holds. */ instead: string | null }) {
  const say = useWords("agents", AGENTS), spoke = p.mentioned.flatMap((s) => { const name = calledWhat(s, null); return name ? [{ s, name, href: linkOf(tokens, s) }] : []; }).slice(0, 8);
  return <Part title={say("holds")}>{p.positions.length ? <Rows label={say("holds")}>{p.positions.map((x) => { const t = tokenFor(tokens, x.symbol), name = calledWhat(x.symbol, t?.name ?? null); return <Row key={x.symbol} title={name ?? say("noNameCoin")} href={linkOf(tokens, x.symbol)} art={<Coin name={name} wood={false} />} right={plain(x.detail, say)} />; })}</Rows>
    : <><p className="ag-long">{instead ?? plain(p.noPositions, say)}</p>{spoke.length > 0 && <p className="ag-long">{glue(say.with("spoke", { coins: <>{listed(spoke.map((c) => (c.href ? <Gold small href={c.href}>{c.name}</Gold> : c.name)), say("and"))}</> }))}</p>}</>}</Part>;
}
export { Part };
