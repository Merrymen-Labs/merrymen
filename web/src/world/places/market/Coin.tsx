"use client";
/**
 * ONE COIN. Its price in the sky with the age of that price, the way it went as land under his feet; and on the hill, in
 * the order somebody asks: what is it, do I hold it, can my agent buy it, who else has it, what was just traded.
 * It is found by its address and by nothing else.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WINDOW_SECONDS, type Bar, type WindowId } from "@/terminal/bars";
import type { Thesis } from "@/terminal/live";
import { Fence } from "../../frame/fence";
import { useFrame, useOwner, useWorld } from "../../frame/frame";
import { InSky, OnHill } from "../../frame/hill";
import { Neighbours } from "./neighbours";
import { Big, Gold, Say, Trouble, Why, Words as EdgeWords } from "../../kit";
import { cx, Touch } from "../../kit/touch";
import { clock, isToday, shortDay, when } from "../../logic/at";
import { barsOfSeen, waysOfSeen } from "../../logic/coins";
import { isUnpriced } from "../../logic/market-rows";
import { agentHref, coinHref } from "../../logic/place";
import { WINDOWS, useCoin } from "../../logic/useCoin";
import { ageWords, agoWords } from "../../logic/when";
import { useWords } from "../../words";
import { Ask, Receipts } from "./ask";
import { askFor, coinAt, listsRead, ownCoins, readAt, rowOfOne, tickerOf } from "./coin-read";
import { caveat, Holders } from "./holders";
import { Facts, Whose, type CoinWords } from "./facts";
import { Agree, Checked, WayIn } from "./Far";
import { change, changeSaid, price, tone } from "./figures";
import { endsEarlier, FLAG, flagsOf, landOf } from "./land";
import { LandLayer, useWalk, type Flag } from "./slope";
import { Lantern } from "./lantern";
import { Maker } from "./maker";
import { Mine, useMine } from "./mine";
import { Own } from "./rows";
import { Scout, Trades } from "./trades";
import { around } from "./trail";
import { useMarket } from "./useMarket";
import { useSeenCoin } from "./useSeen";
import { BOTH } from "./words-both";
import { COIN } from "./words-coin";

const Candles = lazy(() => import("./Candles"));
const NONE: Thesis[] = [], SPAN: Record<WindowId, keyof typeof COIN> = { "1H": "s1H", "4H": "s4H", "1D": "s1D", "5D": "s5D", "1M": "s1M", ALL: "sALL" }, WORD: Record<WindowId, keyof typeof COIN> = { "1H": "w1H", "4H": "w4H", "1D": "w1D", "5D": "w5D", "1M": "w1M", ALL: "wALL" };
const KEPT = "merrymen.candles", OLD_STOCK_MS = 3_600_000, OURS = { "1H": 3_600, "4H": 14_400, "1D": 86_400 } as const;

export function Coin({ id }: { id: string }) {
  const { sources, live } = useOwner(), at = useMemo(() => coinAt(id, live.tokens), [id, live.tokens]), [turn, setTurn] = useState(0);
  // An address that no list has yet may still be in the one that is on its way.
  if (at && !at.listed && (sources.discoveries.read === "unread" || sources.market.read === "unread")) return <Empty reading />;
  return at ? <Open key={`${at.id} ${turn}`} at={at} again={() => setTurn((n) => n + 1)} /> : <Empty />;
}

/** The candles are somebody else's drawing, and the choice of them is kept on the device: where they cannot be drawn the land stands there again, and the page with it. */
function Fell({ onFell }: { onFell: () => void }) { const fell = useRef(onFell); fell.current = onFell; useEffect(() => fell.current(), []); return null; }

function Open({ at, again }: { at: NonNullable<ReturnType<typeof coinAt>>; again: () => void }) {
  const say = useWords("coin", COIN), o = useOwner(), { wide, w, h, tell } = useFrame(), { market, nowMs, rowOf } = useMarket(), { sources } = o, id = at.id;
  const coin = useCoin({ token: at.token, theses: sources.theses.body?.theses ?? NONE }), found = useMemo(() => rowOfOne(coin.activity.coin, Date.now()), [coin.activity.coin]), listed = rowOf(id), finder = useSeenCoin(listed?.kind === "stock" ? null : id), seen = finder.row, both = useWords("coins", BOTH), row = listed ?? found ?? seen, [openedMs] = useState(() => Date.now());
  const held = useMine(id), own = useMemo(() => ownCoins(o.chat.settings), [o.chat.settings]), ticker = tickerOf({ id, row, held, own });
  const stock = row?.kind === "stock" ? row : null, name = row ? (row.kind === "stock" ? row.symbol : row.label) : held?.name ?? null, long = row?.name ?? null, called = name ?? say("noName"), it = name ?? say("thisCoin"), names = [row?.label, row?.name, held?.symbol, held?.name];
  const may = useMemo(() => askFor({ market, row: rowOf(id) ?? null, id, ticker, names }), [market, rowOf, id, ticker, names.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  const others = useMemo(() => (stock ? market.stocks : row?.kind === "launch" ? market.fresh : market.trending).rows.map((r) => r.id), [market, row?.kind]); // eslint-disable-line react-hooks/exhaustive-deps

  // The words need the same room on every phone and the land some of its own, so a small phone gives them more of its height. One that lies on its side has none to give.
  const edge = h < 480 ? 560 : Math.max(430, (338 * 844) / h);

  // ── the land. While another window is on its way the last one stays where it was. Where the price index has nothing to say, the finder's own prices stand. ──
  const under = !wide && h < 500 ? 122 / w : 0, ours = useMemo(() => (coin.loading || coin.bars.length || !finder.one ? null : barsOfSeen(finder.one, WINDOW_SECONDS[coin.span])), [coin.loading, coin.bars, coin.span, finder.one]), bars = ours?.length ? ours : coin.bars, read = useMemo(() => { const l = landOf(bars); return l && under ? endsEarlier(l, under) : l; }, [bars, under]), [kept, keep] = useState(read), land = read ?? (coin.loading ? kept : null); useEffect(() => { if (read) keep(read); }, [read]);
  // Nobody picked this window: where nothing is known of it, the longest the finder knows opens instead.
  const chose = useRef(false), longest = coin.loading || bars.length || !finder.one ? null : [...waysOfSeen(finder.one, OURS)].filter(([, b]) => b.length).at(-1)?.[0] ?? null; useEffect(() => { if (longest && !chose.current) coin.setSpan(longest); }, [longest]); // eslint-disable-line react-hooks/exhaustive-deps
  const flags = useMemo((): Flag[] => flagsOf(land, coin.seats).map((f) => ({ ...f, slug: f.id.slice(FLAG.length), name: coin.seats.find((s) => s.slug === f.id.slice(FLAG.length))?.name ?? "" })), [land, coin.seats]);
  const walk = useWalk(land), [who, setWho] = useState<string | null>(null), [candles, setCandles] = useState(false); useEffect(() => { try { setCandles(localStorage.getItem(KEPT) === "1"); } catch { /* it starts as land */ } }, []);
  useEffect(() => { if (walk.at !== null) setWho(null); }, [walk.at]);
  const flip = () => { const on = !candles; setCandles(on); try { if (on) localStorage.setItem(KEPT, "1"); else localStorage.removeItem(KEPT); } catch { /* only for now */ } };
  const span = say(SPAN[coin.span]), stood = land && walk.at !== null ? land.bars[walk.at] ?? null : null, newest = land !== null && walk.at === land.last;
  const onBar = useCallback((b: Bar | null) => { const i = b && land ? land.line.findIndex((p) => p?.t === b.time) : -1; walk.to(i < 0 ? null : i); }, [land, walk.to]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── the price and how old it is ──
  const ears = { up: say("up"), down: say("down"), same: say("same"), unread: say("unread") }, close = land?.bars[land.last] ?? null;
  const live = row?.priceUsd ?? null, known = rowOf(id), since = known ? readAt(market, known, sources.discoveries.body) : { atMs: live === null ? null : row === seen ? seen!.priceAtMs : openedMs, old: false }, atMs = since.atMs, shown = stood ? stood.close : live ?? close?.close ?? null;
  const old = since.old || (!!stock && (atMs === null || nowMs - atMs > OLD_STOCK_MS));
  // How far it went is what the land shows. Only when there is no land does the index say it, and nobody says it while the land is on its way.
  const moved = coin.loading ? null : land ? land.change : stock ? stock.today : row?.kind === "coin" ? row.spans.h24.change : null, over = coin.loading || (moved === null && !land) ? null : land ? say("changeIn", { change: changeSaid(moved, ears), span }) : stock ? say("changeToday", { change: changeSaid(moved, ears) }) : say("changeIn", { change: changeSaid(moved, ears), span: say("s24") });
  const age = live === null ? (close ? say("closeOf", { when: when(close.time * 1000, nowMs) }) : null) : atMs === null ? say("priceNoTime") : (old ? say("oldPrice", { age: ageWords(atMs, nowMs) ?? "" }) : stock ? say("priceAge", { age: ageWords(atMs, nowMs) ?? "" }) : say("readAgo", { ago: agoWords(atMs, nowMs) }));
  // Whoever walks there is as tall as the sky. Nothing hangs in their face then: when it was stands at their feet, and what else is known about that moment on the hill.
  const caption = stood ? "" : [over, age].filter(Boolean).join(" · ");
  const timeOf = (b: Bar) => { const ms = b.time * 1000, days = coin.span === "1M" || coin.span === "ALL"; return days ? shortDay(ms) : isToday(ms, nowMs) ? clock(ms) : `${shortDay(ms)}, ${clock(ms)}`; };
  const barSaid = (b: Bar | null | undefined) => (b ? `${say("barSaid", { when: when(b.time * 1000, nowMs), open: price(b.open), high: price(b.high), low: price(b.low), close: price(b.close) })}${b === close ? ` ${say("movingSaid")}` : ""}` : "");

  const seat = coin.seats.find((s) => s.slug === who) ?? null, stories = stock ? { bought: stock.bought, practice: stock.practice } : market.bought.coins.find((c) => c.id === id) ?? { bought: [], practice: [] };
  const slug = o.mineSlug ?? o.stoppedAgent?.slug ?? null, star = () => { coin.toggleWatch(); tell(coin.starred ? say("starOff") : say("starOn", { coin: it })); };
  // On its launch curve it has no pool the index could know, so there is nothing we failed to reach.
  const onCurve = row?.kind === "launch" ? row.progress !== 100 : row?.kind === "coin" && row.onCurve, noPool = row?.kind === "launch" && onCurve;
  const why = coin.loading ? say("landReading") : noPool ? say("landNoPool") : coin.chart.state === "refused" ? say(coin.chart.reason === "rate-limited" ? "landLimited" : coin.chart.reason === "unreadable" ? "landUnreadable" : "landUnreached") : coin.chart.state === "mismatch" ? say("landMismatch", { coin: it }) : coin.span === "1H" || coin.span === "4H" ? say("landQuiet") : say("landNone");
  const country = <LandLayer id={id} land={land} flags={flags} walk={walk} slug={slug} label={say("walk", { coin: it, span })} value={barSaid(stood ?? close)} over={`${called} ${caption}`}
        words={land && !coin.loading && !candles ? { hi: <><i>{say("highest")}</i><b>{price(land.line[land.hi]!.v)}</b></>, lo: <><i>{say("lowest")}</i><b>{price(land.line[land.lo]!.v)}</b></> } : null}
        mark={stood ? <><b>{timeOf(stood)}</b>{newest ? <i>{say("moving")}</i> : null}</> : null}
        empty={<><span>{why}</span>{coin.loading || noPool || coin.chart.state !== "refused" ? null : <> <Gold small onPress={again}>{say("again")}</Gold></>}</>} onFlag={(x) => { walk.to(null); setWho(x === who ? null : x); }} who={seat?.slug ?? null}
    told={seat ? <Touch href={agentHref(seat.slug)} className="mk-tag-in" label={`${say("gotIn", { name: seat.name, price: price(seat.price) })}, ${when(seat.time * 1000, nowMs)}${caveat(seat, say) ? `, ${caveat(seat, say)}` : ""}. ${say("visit", { name: seat.name })}`}><b>{seat.name}</b><i>{say("gotInAt", { price: price(seat.price) })}</i><i>{when(seat.time * 1000, nowMs)}{caveat(seat, say) ? `, ${caveat(seat, say)}` : ""}</i></Touch> : null}
        sheet={candles && land ? <Fence name="candles" broken={() => <Fell onFell={() => setCandles(false)} />}><Suspense fallback={null}><Candles coin={bars === coin.bars ? coin : { ...coin, bars }} onBar={onBar} /></Suspense></Fence> : null} />;
  return <>
    <InSky className="mk-sky">
      <div className="mk-title" data-takes="">{row?.kind === "launch" && row.picture ? <Own picture={row.picture} seed={id} light={2} /> : <Lantern seed={id} kind={stock ? "stock" : "coin"} size={stock ? 27 : 28} light={2} />}<h1 title={long ?? undefined}>{called}</h1>{stock ? <Tick label={say("ours")} /> : null}{stock?.name && stock.name.toUpperCase() !== stock.symbol ? <span className="mk-title-n mw-air">{stock.name}</span> : null}
        <Touch onPress={star} label={say(coin.starred ? "unstar" : "star", { coin: it })} pressed={coin.starred} className="mk-star"><Star on={coin.starred} /></Touch></div>
      <div className="mk-price" data-none={shown === null || undefined}>{shown === null ? <p className="mk-price-no">{say(row?.kind === "launch" ? "noPriceYet" : coin.loading || coin.activity.loading ? "reading" : stock && isUnpriced(id) ? "priceNone" : "priceNotRead")}</p> : <Big size={wide ? 76 : h < (land || coin.loading ? 640 : 720) ? 46 : 56} roll={walk.at === null} label={say("priceSaid", { price: price(shown), caption: stood ? timeOf(stood) : caption })}>{price(shown)}</Big>}</div>
      <p className="mk-cap mw-air" data-takes="" aria-hidden={shown !== null || undefined} data-way={stood ? undefined : tone(moved)}>{stock?.halted === true && !stood ? <b className="mk-halt">{say("halted")}</b> : null}{caption}</p>
    </InSky>
    {wide ? country : null}
    <OnHill label={say("label", { name: it })} title={called} top={edge} className="mk mk-coin">
      {wide ? <Neighbours id={id} others={others} rowOf={rowOf} say={say} /> : country}
      <div className="mk-edge mk-windows"><EdgeWords items={WINDOWS.map((w) => ({ id: w, label: say(WORD[w]) }))} value={coin.span} onPick={(w) => { chose.current = true; walk.to(null); coin.setSpan(w as WindowId); }} label={say("windows")} controls="mk-coin" />
        <Touch onPress={flip} pressed={candles} label={say("candles")} title={say("candles")} className="mk-candle-sign"><CandleSign on={candles} /></Touch></div>
      <div id="mk-coin" role="tabpanel" aria-labelledby={`mk-coin-${coin.span}`} className="mk-coin-in">
        <p className="mw-sr">{land && !coin.loading ? `${say("landSaid", { span, first: price(land.bars[land.first]!.open), last: price(land.bars[land.last]!.close), change: changeSaid(land.change, ears), high: price(land.line[land.hi]!.v), low: price(land.line[land.lo]!.v) })} ${land.holes ? (land.holes === 1 ? say("gap") : say("gaps", { n: land.holes })) : ""}` : why}</p>
        {coin.chart.stale && !coin.loading ? <p className="mk-plainly">{say("staleChart")}</p> : null}
        {/* The library that draws them asks for its name and a link, where whoever sees them can reach both. */}
        {candles && land ? <p className="mk-by">{say.with("candlesBy", { maker: <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">TradingView Lightweight Charts™</a> })}</p> : null}
        {seen && !stock ? <><Agree row={seen} say={both} /><WayIn one={finder.one} say={both} /></> : null}
        <Facts row={row} holders={stock ? coin.holderCoverage?.total ?? null : null} nowMs={nowMs} stood={stood} say={say} />
        <Whose id={id} coin={it} long={!stock && long && long !== name ? long : null} shared={may.shared ?? row?.sharedName ?? null} ticker={ticker} listed={at.listed || !!rowOf(id) || !!seen} unread={!listsRead(market)} onShare={coin.share} told={coin.actionMessage} say={say} />
        {row?.kind === "launch" ? <Maker own={row.own} say={say} /> : null}
        {held ? <Mine h={held} say={say} /> : <Receipts id={id} side="sell" />}
        {finder.state === "off" || stock ? null : <Checked seen={finder} say={both} />}
        <Ask id={id} coin={name} may={may} stock={stock?.symbol ?? null} halted={stock?.halted === true} curve={onCurve} noWay={!stock && finder.one?.way === null ? both("wayNone") : null} slug={slug} say={say} />
      </div>
      <div className="mk-pair">
        <Holders coin={coin} bought={stories.bought} practice={stories.practice} nowMs={nowMs} say={say} />
        {stock ? null : <Trades coin={coin} curve={row?.kind === "launch" || (row?.kind === "coin" && row.onCurve)} nowMs={nowMs} say={say} />}
      </div>
      {row?.kind === "coin" && row.opinion ? <Scout opinion={row.opinion} say={say} /> : null}
      <On id={id} others={others} rowOf={rowOf} say={say} />
    </OnHill>
  </>;
}

/** The two beside it in the list it came from, and the way back. */
function On({ id, others, rowOf, say }: { id: string; others: readonly string[]; rowOf: ReturnType<typeof useMarket>["rowOf"]; say: CoinWords }) {
  const { back } = useFrame(), { before, next } = around(id, others), named = (x: string | null) => (x && rowOf(x)?.label) || null, b = named(before), n = named(next);
  return <nav className="mk-on" aria-label={say("list")}>{b ? <Gold href={coinHref(before!)}>{say("before", { coin: b })}</Gold> : null}{n ? <Gold href={coinHref(next!)}>{say("next", { coin: n })}</Gold> : null}<Gold onPress={back}>{say("back")}</Gold></nav>;
}

/** Still looking, or no such address. */
function Empty({ reading }: { reading?: boolean }) {
  const say = useWords("coin", COIN), world = useWorld(), { sources, clockShell } = useOwner(), failed = sources.discoveries.read !== "ok" && sources.discoveries.read !== "unread";
  useEffect(() => { world.go("market", "coin"); world.data("land", null); }, [world]);
  return <OnHill label={say("lost")} top="half" className="mk mk-empty">{reading ? <Say>{say("reading")}</Say> : <><Say>{say("none")}</Say><Why>{say("noneWhy")}</Why>{failed ? <Trouble onRetry={() => clockShell.refreshReads("discoveries", "market")}>{say("failed")}</Trouble> : null}<nav className="mk-on"><Gold href="/search">{say("find")}</Gold><Gold href="/markets">{say("list")}</Gold></nav></>}</OnHill>;
}

const Tick = ({ label }: { label: string }) => <svg className="mk-tick" viewBox="0 0 24 24" width={22} height={22} role="img" aria-label={label}><path d="M12 1.800C13.700 3.400 15.700 3.100 17.700 3.400C18.400 5.500 20.200 6.500 21.300 8.200C20.700 10.200 21.400 12 21.300 14.200C19.600 15.500 19.100 17.500 17.600 19.100C15.500 19.100 14 20.500 12 21.700C10 20.600 8.300 19.500 6.200 19.400C5.200 17.500 3.700 16.200 2.700 14.300C3.100 12.200 2.500 10.200 2.900 8.100C4.400 6.700 5.200 4.900 6.500 3.500C8.500 3.500 10.400 3.200 12 1.800Z" fill="#ffc93c" stroke="#120f12" strokeWidth={2} strokeLinejoin="round" /><path d="M7.200 12.200L10.700 15.500L16.800 8.400" fill="none" stroke="#120f12" strokeWidth={2.600} strokeLinecap="round" strokeLinejoin="round" /></svg>;
const Star = ({ on }: { on: boolean }) => <svg viewBox="0 0 40 40" width={32} height={32} aria-hidden="true" className={cx("mk-star-i")} data-on={on || undefined}><path d="M20 4.500C22 9 23.300 12.300 25 15C28.800 15.200 32.500 15.700 36.300 16.500C33.500 19.500 30.900 22 28.500 24.800C29.300 28.500 30 31.900 30.500 35.500C26.800 33.900 23.500 32 20.200 30.100C16.800 32 13.300 33.700 9.700 35.300C10.200 31.700 10.900 28.400 11.900 24.900C9.200 22.200 6.700 19.600 4.100 16.600C7.800 15.700 11.300 15.300 15 15.100C16.700 11.900 18.200 8.300 20 4.500Z" fill={on ? "#ffc93c" : "rgb(18 15 18 / .34)"} stroke="#120f12" strokeWidth={6} strokeLinejoin="round" /><path d="M20 4.500C22 9 23.300 12.300 25 15C28.800 15.200 32.500 15.700 36.300 16.500C33.500 19.500 30.900 22 28.500 24.800C29.300 28.500 30 31.900 30.500 35.500C26.800 33.900 23.500 32 20.200 30.100C16.800 32 13.300 33.700 9.700 35.300C10.200 31.700 10.900 28.400 11.900 24.900C9.200 22.200 6.700 19.600 4.100 16.600C7.800 15.700 11.300 15.300 15 15.100C16.700 11.900 18.200 8.300 20 4.500Z" fill={on ? "#ffc93c" : "none"} stroke={on ? "#120f12" : "#ffe3a0"} strokeWidth={on ? 1 : 2.600} strokeLinejoin="round" /></svg>;
const CandleSign = ({ on }: { on: boolean }) => <svg viewBox="0 0 44 40" width={42} height={38} aria-hidden="true"><path d="M9 6V34M22 3V31M35 9V37" stroke="#120f12" strokeWidth={6} strokeLinecap="round" /><path d="M9 6V34M22 3V31M35 9V37" stroke={on ? "#ffc93c" : "#fff6e6"} strokeWidth={2.400} strokeLinecap="round" /><path d="M4.500 14C7 13 11 13.200 13.500 14.200C13.900 18.500 13.800 23 13.300 27.300C10.500 28 7.300 27.900 4.700 27.200C4.200 22.800 4.100 18.300 4.500 14Z" fill="#8edb5c" stroke="#120f12" strokeWidth={2.600} strokeLinejoin="round" /><path d="M17.600 8.500C20.300 7.700 24 7.800 26.500 8.600C27 13.400 26.900 18.300 26.300 23.200C23.600 24 20.300 23.900 17.800 23.100C17.200 18.200 17.200 13.300 17.600 8.500Z" fill={on ? "#ffc93c" : "#ff8a94"} stroke="#120f12" strokeWidth={2.600} strokeLinejoin="round" /><path d="M30.600 16.500C33.300 15.700 37 15.900 39.500 16.700C39.900 20.900 39.800 25.300 39.300 29.600C36.500 30.300 33.300 30.200 30.800 29.500C30.200 25.200 30.200 20.800 30.600 16.500Z" fill="#8edb5c" stroke="#120f12" strokeWidth={2.600} strokeLinejoin="round" /></svg>;
