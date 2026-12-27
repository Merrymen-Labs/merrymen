"use client";
/** ONE COIN, ONE STOCK, ONE LAUNCH TO A LINE: its paper, its name, how much it changed; under that its size and its address. */
import { memo, type ReactNode } from "react";
import { Face, Ruled } from "../../kit";
import { seedOf } from "../../kit/hand";
import { Touch } from "../../kit/touch";
import { useWorld } from "../../frame/frame";
import { useLooks } from "../../logic/looks";
import { isUnpriced, type CoinRow, type LaunchRow, type NamedBuys, type Order, type Span, type StockRow } from "../../logic/market-rows";
import { coinHref } from "../../logic/place";
import { agoInFull, agoWords, ageWords } from "../../logic/when";
import type { Say } from "../../words";
import { change, changeSaid, DASH, ends, endsSaid, many, price, short, tone } from "./figures";
import { Lantern, type Light } from "./lantern";
import { Pulled, useTow } from "./pulls";
import { lit } from "./seek";
import type { MARKET } from "./words";

export type Words = Say<typeof MARKET>;
export const SPAN_WORD = { m5: "inM5", h1: "inH1", h6: "inH6", h24: "inH24" } as const satisfies Record<Span, keyof typeof MARKET>;
/** A maker may call a coin whatever they like. Where something else has the name too, that stands beside it and not how old it is. */
const TWIN = { stock: "sharedStock", official: "sharedOfficial", mine: "sharedMine", coin: "sharedCoin" } as const;
export const twinOf = (row: CoinRow | LaunchRow, say: Words) => (row.sharedName ? say(TWIN[row.sharedName]) : null);
const ears = (say: Words) => ({ up: say("up"), down: say("down"), same: say("same"), unread: say("unread") });

/** The bones of every line. The whole of it is one link, and one sentence for the ear. In a list it can be pulled as well. */
export function Line({ id, href, onPress, said, art, name, by, warn, right, way, under, current, children }: { id: string; href?: string; onPress?: () => void; said: string; art: ReactNode; name: ReactNode; by?: ReactNode; warn?: boolean; right?: ReactNode; way?: "more" | "less"; under?: ReactNode; current?: boolean; children?: ReactNode }) {
  const world = useWorld(), { li, asked, hands, tow, behind } = useTow(id, children ? undefined : href), inside = <>
    <span className="mk-art">{art}</span>
    <span className="mk-head"><b className="mk-name">{name}</b>{by ? <i className="mk-by" data-warn={warn || undefined}>{by}</i> : null}</span>
    {right !== undefined ? <b className="mk-right" data-way={way}>{right}</b> : null}
    {under ? <span className="mk-under">{under}</span> : null}
  </>;
  return <li ref={li} className="mk-row" data-id={id} data-current={current || undefined} data-pulls={hands ? "" : undefined} data-tow={tow} data-asked={asked || undefined} {...hands} onPointerEnter={(e) => { if (e.pointerType === "mouse") world.hold(id); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") world.hold(null); }}>
    {behind}{href || onPress ? <Touch href={href} onPress={onPress} label={said} current={current} className="mk-row-in">{inside}</Touch> : <div className="mk-row-in" role="group" aria-label={said}>{inside}</div>}
    {children}{asked ? <Pulled id={id} /> : null}<Ruled seed={seedOf(id)} />
  </li>;
}
/** A name in which the letters somebody typed are underlined. */
export function Lit({ text, q }: { text: string; q?: string }) { const at = q ? lit(text, q) : null; return at ? <>{at[0]}<mark className="mk-lit">{at[1]}</mark>{at[2]}</> : <>{text}</>; }
/** A figure in its column. `why`: the one the list is sorted by. `is`: its column's word, for where there are no columns. */
const Fig = ({ children, why, last, quiet, is }: { children: ReactNode; why?: boolean; last?: boolean; quiet?: boolean; is?: string }) => <span className="mk-fig" data-why={why || undefined} data-last={last || undefined} data-quiet={quiet || undefined} data-is={is}>{children}</span>;

/** What the columns are, said once over the rows instead of on every one. The ear hears it with each row. */
export function Heads({ cols, last, why }: { cols: string[]; last: string; why?: number }) { return <p className="mk-heads" aria-hidden="true">{cols.map((c, i) => <Fig key={c} why={i === why}>{c}</Fig>)}<Fig last>{last}</Fig></p>; }

export const CoinLine = memo(function CoinLine({ row, order, span, light, nowMs, say, current, q, more, art }: { row: CoinRow; order: Order; art?: ReactNode; span: Span; light: Light; nowMs: number; say: Words; current?: boolean; q?: string; more?: ReactNode }) {
  const f = row.spans[span], twin = twinOf(row, say), age = twin ?? ageWords(row.bornAtMs, nowMs), name = row.label ?? say("noName"), byBuyers = order === "buyers";
  return <Line id={row.id} href={coinHref(row.id)} current={current} art={art ?? <Lantern seed={row.id} size={34} light={light} />} name={<Lit text={name} q={q} />} by={age} warn={!!twin} right={change(f.change)} way={tone(f.change)}
    said={say("rowCoin", { name: row.name ?? say("noName"), age: age ?? say("ageUnknown"), change: changeSaid(f.change, ears(say)), span: say(SPAN_WORD[span]), value: short(row.fdvUsd), pool: row.onCurve ? say("rowCurve") : say("rowPool", { pool: short(row.poolUsd) }), traded: short(f.traded), buyers: many(f.buyers), address: endsSaid(row.id) })}
    under={<><Fig is={say("colValue")}>{short(row.fdvUsd)}</Fig><Fig quiet={row.onCurve} is={row.onCurve ? undefined : say("colPool")}>{row.onCurve ? say("curve") : short(row.poolUsd)}</Fig><Fig why={byBuyers || order === "traded"} is={say(byBuyers ? "colBuyers" : "colTraded")}>{byBuyers ? many(f.buyers) : short(f.traded)}</Fig><Fig last>{ends(row.id)}</Fig></>}>{more}</Line>;
});

export const LaunchLine = memo(function LaunchLine({ row, light, nowMs, say, current, q }: { row: LaunchRow; light: Light; nowMs: number; say: Words; current?: boolean; q?: string }) {
  const twin = twinOf(row, say), age = twin ?? ageWords(row.bornAtMs, nowMs), name = row.label ?? say("noName"), way = row.progress === null ? DASH : change(row.progress).replace("+", "");
  return <Line id={row.id} href={coinHref(row.id)} current={current} art={<Own picture={row.picture} seed={row.id} light={light} />} name={<Lit text={name} q={q} />} by={age} warn={!!twin} right={way}
    said={say("rowLaunch", { name: row.name && row.name !== row.symbol ? `${name}, ${row.name}` : name, age: age ?? say("ageUnknown"), way, addresses: many(row.addresses), trades: many(row.trades), address: endsSaid(row.id) })}
    under={<><span className="mk-who">{say("freshUnder", { addresses: many(row.addresses), trades: many(row.trades) })}</span><Fig last>{ends(row.id)}</Fig></>} />;
});

export const StockLine = memo(function StockLine({ row, nowMs, say, current, q }: { row: StockRow; nowMs: number; say: Words; current?: boolean; q?: string }) {
  const when = row.priceUsd === null ? say(isUnpriced(row.id) ? "priceNone" : "priceUnread") : row.priceAtMs === null ? say("priceNoTime") : nowMs - row.priceAtMs < 60_000 ? say("priceNow") : say("priceFrom", { ago: agoWords(row.priceAtMs, nowMs) }), name = row.name ?? row.symbol;
  return <Line id={row.id} href={coinHref(row.id)} current={current} art={<Lantern seed={row.id} kind="stock" size={31} light={row.today === null ? 0 : 2} />} name={<Lit text={name} q={q} />} by={<Lit text={row.symbol} q={q} />} right={price(row.priceUsd)}
    said={say("rowStock", { name, symbol: row.symbol, price: price(row.priceUsd), when: row.priceUsd !== null && row.priceAtMs !== null && nowMs - row.priceAtMs >= 60_000 ? say("priceFrom", { ago: agoInFull(row.priceAtMs, nowMs) }) : when, today: row.halted === true ? say("halted") : row.today === null ? say("unread") : say("today", { change: changeSaid(row.today, ears(say)) }) })}
    under={<><Fig quiet>{row.halted === true ? say("halted") : when}</Fig><span className="mk-fig" data-last data-way={tone(row.today)}>{row.today === null ? say("todayUnread") : say("today", { change: change(row.today) })}</span></>} />;
});

/** Who bought it, by their faces. A coin without an address is known by its name alone, so it has no page and no lantern of its own. */
export function BoughtLine({ row, buys, nowMs, say }: { row: StockRow | null; buys: Pick<NamedBuys, "bought" | "practice"> & { id?: string | null; label?: string | null; sharedName?: NamedBuys["sharedName"] }; nowMs: number; say: Words }) {
  const real = buys.bought, all = real.length ? real : buys.practice, look = useLooks(all.slice(0, 3).map((b) => b.slug)), n = all.length, address = row?.id ?? buys.id ?? null, name = row ? row.name ?? row.symbol : buys.label ?? say("noName"), twin = !row && buys.sharedName ? say(TWIN[buys.sharedName]) : null;
  const who = n === 1 ? all[0]!.name : n === 2 ? say("whoTwo", { a: all[0]!.name, b: all[1]!.name }) : say("whoMore", { a: all[0]!.name, b: all[1]!.name, n: n - 2 }), much = n === 1 ? say("oneAgent") : say("someAgents", { n });
  const practice = !real.length ? say("practiceOnly") : buys.practice.length ? say("practiceMore", { n: buys.practice.length }) : null, at = all[0]?.atMs ?? null;
  return <Line id={address ?? name} href={address ? coinHref(address) : undefined} art={<Lantern seed={address ?? name} kind={row ? "stock" : "coin"} size={row ? 31 : 34} light={real.length ? 2 : 0} />} name={name} by={row ? row.symbol : twin ?? (address ? ends(address) : undefined)} warn={!!twin} right={much}
    said={`${name}. ${twin && address ? `${twin}. ${say("rowAt", { address: endsSaid(address) })} ` : ""}${much}: ${who}. ${practice ? `${practice}. ` : ""}${at === null ? "" : `${agoInFull(at, nowMs)}.`}`}
    under={<><span className="mk-who"><span className="mk-faces">{all.slice(0, 3).map((b) => <Face key={b.slug ?? b.name} slug={b.slug} look={b.slug ? look(b.slug) : undefined} size={24} />)}</span><span className="mk-whom">{who}{practice ? <i> {practice}</i> : null}</span></span>{at === null ? null : <Fig last>{agoWords(at, nowMs)}</Fig>}</>} />;
}

/** The picture its makers gave it, in a cut-out of our own; its lantern until that is here, and when it never comes. */
export function Own({ picture, seed, light }: { picture: string | null; seed: string; light: Light }) {
  return <span className="mk-own"><Lantern seed={seed} size={34} light={light} />{picture ? <img src={picture} alt="" loading="lazy" decoding="async" width={40} height={40} onError={(e) => { e.currentTarget.style.display = "none"; }} /> : null}</span>;
}
