"use client";
/** WHAT IT IS, RIGHT UNDER ITS PRICE: what all of it is worth, what is in the pool, what was traded, how old it is; who pulls harder; and its address, whole. */
import type { CSSProperties, ReactNode } from "react";
import { decimalAmount } from "@/lib/format";
import { Address, Fold, Gold, Note } from "../../kit";
import { SPANS, type AnyRow, type Span, type StockRow } from "../../logic/market-rows";
import type { SharedWith } from "../../logic/shared-name";
import { lasted } from "../../logic/when";
import type { Say } from "../../words";
import { change, DASH, many, price, short, tone } from "./figures";
import type { COIN } from "./words-coin";

export type CoinWords = Say<typeof COIN>;
const SPAN = { m5: null, h1: "s1H", h6: null, h24: "s24" } as const;

/** One number with what it is under it. */
const Fact = ({ n, what, way, quiet }: { n: ReactNode; what: ReactNode; way?: "more" | "less"; quiet?: boolean }) => <div className="mk-fact" data-quiet={quiet || undefined}><dt>{what}</dt><dd data-way={way}>{n}</dd></div>;

/** While somebody stands at an earlier price: what else is known about that moment, in the place of what is true now. The slider says it to the ear. */
function Few({ stood, say, children }: { stood: Stood | null; say: CoinWords; children: ReactNode }) {
  const at = stood ? ([["opened", stood.open], ["high", stood.high], ["low", stood.low]] as const).map(([k, n]) => [say(k), price(n)] as const) : null;
  return <div className="mk-few" data-stood={at ? "" : undefined}><dl className="mk-facts">{children}</dl>{at ? <div className="mk-moment" aria-hidden="true" style={{ "--n": Math.max(...at.map(([, n]) => n.length)) } as CSSProperties}>{at.map(([k, n]) => <span key={k}><b>{n}</b>{k}</span>)}</div> : null}</div>;
}
export type Stood = { open: number; high: number; low: number };

/** Fewer than this, and one order is most of what is going on. */
const THIN = 50;
/** What else is known about a stock's token: how many shares it stands for, who holds it on the chain, what was traded there. Each only where it was read. */
function Token({ row, say }: { row: StockRow; say: CoinWords }) {
  const n = row.shares === null ? 1 : Number(row.shares.toFixed(4)), on = row.holders;
  const more = [on === null ? null : on === 1 ? say("thinOne") : say(on < THIN ? "thin" : "onChain", { n: many(on) }), row.tradedUsd === null ? null : say("tradedDay", { usd: short(row.tradedUsd) })].filter(Boolean).join(" ");
  // A split multiplies what a token stands for. Dividends only add a little to it.
  return <>{n === 1 ? null : <p className="mk-plainly mk-token">{say(n >= 1.25 || n <= 0.8 ? "split" : "dividends", { n: decimalAmount(Number(n.toFixed(4))) })}</p>}{more ? <p className="mk-small mk-token">{more}</p> : null}</>;
}

export function Facts({ row, holders, nowMs, stood, say }: { row: AnyRow | null; /** How many agents hold it, or null. */ holders: number | null; nowMs: number; stood: Stood | null; say: CoinWords }) {
  if (!row) return stood ? <Few stood={stood} say={say}>{null}</Few> : null;
  const age = row.bornAtMs === null ? null : Math.max(0, nowMs - row.bornAtMs), old = <Fact n={age === null ? DASH : lasted(Math.max(60_000, age))} what={say(age === null ? "oldUnread" : "old")} quiet={age === null} />;
  if (row.kind === "stock") return <><Few stood={stood} say={say}>
    <Fact n={row.today === null ? DASH : change(row.today)} way={tone(row.today)} what={say("today")} quiet={row.today === null} />
    <Fact n={say(row.fund ? "kindFund" : "kindStock")} what={say("kindOf")} />
    <Fact n={holders === null ? DASH : many(holders)} what={say(holders === 1 ? "agentHolds" : "agentsHold")} quiet={!holders} />
  </Few><Token row={row} say={say} /></>;
  if (row.kind === "launch") return <><Way row={row} say={say} /><Few stood={stood} say={say}>{old}<Fact n={many(row.addresses)} what={say("wallets")} /><Fact n={many(row.trades)} what={say("tradesMade")} /></Few></>;
  const over = row.spans.h24.traded !== null ? "h24" : "h1";
  return <><Few stood={stood} say={say}>
    <Fact n={short(row.fdvUsd)} what={say("fdv")} quiet={row.fdvUsd === null} />
    <Fact n={row.onCurve ? say("curve") : short(row.poolUsd)} what={say(row.onCurve ? "curveLabel" : row.poolUsd === null ? "poolUnread" : "pool")} quiet={row.onCurve || row.poolUsd === null} />
    <Fact n={short(row.spans[over].traded)} what={say("traded", { span: say(SPAN[over]) })} quiet={row.spans[over].traded === null} />
    {old}
  </Few><Tug row={row} say={say} /><Windows row={row} say={say} /></>;
}

/** The same four windows of time beside each other. A quick hour in a quiet day, or a loud day whose last hour is empty, is seen nowhere else. */
const TIMES = { m5: "s5Min", h1: "s1H", h6: "s6H", h24: "s24" } as const satisfies Record<Span, keyof typeof COIN>;
function Windows({ row, say }: { row: Extract<AnyRow, { kind: "coin" }>; say: CoinWords }) {
  if (!SPANS.some((s) => Object.values(row.spans[s]).some((n) => n !== null))) return null;
  return <Fold label={say("spans")}><table className="mk-spans"><caption className="mw-sr">{say("spans")}</caption><thead><tr><td />{(["spanChange", "spanTraded", "spanBuyers", "spanSellers"] as const).map((k) => <th key={k} scope="col">{say(k)}</th>)}</tr></thead>
    <tbody>{SPANS.map((s) => { const f = row.spans[s]; return <tr key={s}><th scope="row">{say(TIMES[s])}</th><td data-way={tone(f.change)}>{change(f.change)}</td><td>{short(f.traded)}</td><td>{many(f.buyers)}</td><td>{many(f.sellers)}</td></tr>; })}</tbody></table>
    <p className="mk-small">{say("buyersNote")}{row.venue && !row.onCurve ? ` ${say("venue", { venue: row.venue })}` : ""}</p></Fold>;
}

/** Two ends of one rope: the side with more people has pulled the ribbon over. Counted, not judged. */
function Tug({ row, say }: { row: AnyRow; say: CoinWords }) {
  const over = (["h24", "h1"] as const satisfies readonly Span[]).find((s) => row.spans[s].buyers !== null && row.spans[s].sellers !== null); if (!over || !SPANS.includes(over)) return null;
  const b = row.spans[over].buyers!, s = row.spans[over].sellers!, all = b + s, x = 50 + (all ? Math.max(-32, Math.min(32, ((s - b) / all) * 46)) : 0), span = say(SPAN[over]);
  return <div className="mk-tug" role="img" aria-label={say("tug", { span, buyers: many(b), sellers: many(s) })}>
    <span className="mk-tug-a"><b>{many(b)}</b> {say("buyersBare")}</span><span className="mk-tug-m">{say("inSpan", { span })}</span><span className="mk-tug-b"><b>{many(s)}</b> {say("sellersBare")}</span>
    <svg viewBox="0 0 346 34" preserveAspectRatio="none" aria-hidden="true"><path d="M18 17C80 21 120 14 173 17S270 20 328 17" fill="none" stroke="#120f12" strokeWidth={9} strokeLinecap="round" vectorEffect="non-scaling-stroke" /><path d="M18 17C80 21 120 14 173 17S270 20 328 17" fill="none" stroke="#e9cfa2" strokeWidth={4.6} strokeLinecap="round" vectorEffect="non-scaling-stroke" /><path d="M18 17C80 21 120 14 173 17S270 20 328 17" fill="none" stroke="#a8703c" strokeWidth={4.6} strokeDasharray="2 7" vectorEffect="non-scaling-stroke" /></svg>
    <Hand /><Hand right />
    <svg className="mk-ribbon" style={{ left: `${x.toFixed(1)}%` }} viewBox="-14 -20 28 40" width={28} height={40} aria-hidden="true"><path d="M-3 0C-9 7-8 13-10 18L-4 15L-1 19C-1 12 1 6 2 1Z" fill="#c4568a" stroke="#120f12" strokeWidth={2.2} strokeLinejoin="round" /><path d="M1 0C8 6 7 12 10 17L4 15L2 19C0 12-1 6-1 1Z" fill="#c4568a" stroke="#120f12" strokeWidth={2.2} strokeLinejoin="round" /><path d="M-5-6.5C-2-8 3-8 5.500-6C6-2 6 2 5 6C2 7.500-3 7.500-5.500 6C-6 2-6-2-5-6.500Z" fill="#ff7fae" stroke="#120f12" strokeWidth={2.4} strokeLinejoin="round" /></svg>
  </div>;
}
/** A sleeve and a fist at the end of the rope. */
const Hand = ({ right }: { right?: boolean }) => <svg className="mk-hand" data-right={right || undefined} viewBox="0 0 44 38" width={44} height={38} aria-hidden="true"><path d="M-3 6L18 9C20 16 20 23 18 29L-3 33Z" fill={right ? "#3157b8" : "#2f7d4a"} stroke="#120f12" strokeWidth={3} strokeLinejoin="round" /><path d="M16 7.500L22 9C24 16 24 23 22 30L16 31C18 23 18 15 16 7.500Z" fill="#fff1d6" stroke="#120f12" strokeWidth={2.400} strokeLinejoin="round" /><path d="M22 11C29 8 37 10 39 15C41 20 40 26 35 28.500C31 30.500 25 30 22 28C23.500 22 23.500 17 22 11Z" fill="#f3bf95" stroke="#120f12" strokeWidth={2.800} strokeLinejoin="round" /><path d="M31 14.500C32 18 32 22 30.500 25.500M36 15.500C37 18.500 37 22 35.500 25" fill="none" stroke="#120f12" strokeWidth={2} strokeLinecap="round" /></svg>;

/** A coin that has no pool yet: how far along its way it is, as a piece of road. */
function Way({ row, say }: { row: Extract<AnyRow, { kind: "launch" }>; say: CoinWords }) {
  if (row.progress === null) return <p className="mk-plainly">{say("launchUnread")}</p>; const k = Math.max(0, Math.min(1, row.progress / 100)), x = 12 + k * 296;
  return <div className="mk-way"><p>{say.with("launchWay", { way: <b key="b">{row.progress}%</b> })}</p>
    <svg viewBox="0 0 346 46" width="100%" aria-hidden="true"><path d="M12 32C90 38 150 26 210 31S300 34 318 31" fill="none" stroke="#120f12" strokeWidth={11} strokeLinecap="round" /><path d="M12 32C90 38 150 26 210 31S300 34 318 31" fill="none" stroke="#6b4296" strokeWidth={5.500} strokeLinecap="round" /><path d="M12 32C90 38 150 26 210 31S300 34 318 31" fill="none" stroke="#ffc93c" strokeWidth={5.500} strokeLinecap="round" pathLength={100} strokeDasharray={`${(k * 100).toFixed(1)} 200`} />
      <path d="M306 28C306 14 340 14 340 28L337 38H309Z" fill="#c98a4b" stroke="#120f12" strokeWidth={3} strokeLinejoin="round" /><ellipse cx={323} cy={22} rx={14} ry={4.600} fill="#7ec8ff" stroke="#120f12" strokeWidth={2.600} />
      <path d={`M${x.toFixed(1)} 30V7L${(x + 17).toFixed(1)} 12L${x.toFixed(1)} 18`} fill="#ff7fae" stroke="#120f12" strokeWidth={2.800} strokeLinejoin="round" strokeLinecap="round" /></svg></div>;
}

/** A maker may take any name. So the whole address stands here, and whatever else has the name is said beside it. */
export function Whose({ id, shared, ticker, listed, unread, long, onShare, coin, told, say }: { id: string; shared: SharedWith | null; ticker: string | null; listed: boolean; /** Our own lists were not read. */ unread: boolean; /** The whole name, where it is longer than what stands in the sky. */ long: string | null; onShare: () => void; coin: string; told: string; say: CoinWords }) {
  const twin = shared === "stock" ? (ticker ? say("notStock", { symbol: ticker }) : say("notStockAny")) : shared === "official" ? say("notOfficial") : shared === "mine" ? say("notMine") : shared === "coin" ? say("notOnly") : null;
  return <div className="mk-whose">
    {twin ? <Note tone="warn">{twin}</Note> : null}{listed ? null : <Note tone={unread ? "plain" : "warn"}>{say(unread ? "listsUnread" : "unlisted")}</Note>}
    <div className="mk-address"><Address value={id} label={say("address")} /><span className="mk-share"><Gold small onPress={onShare} label={say("shareCoin", { coin })}>{say("share")}</Gold></span></div>
    {long ? <p className="mk-small">{say("whole", { name: long })}</p> : null}
    {told ? <p className="mk-told" role="status">{told}</p> : null}
  </div>;
}
