"use client";
/**
 * HOME. What it is worth, what happened last, why, and the one thing to do, if there is one. Exactly one sentence is true
 * enough to stand here alone; which one is decided in logic/sentence.ts, and what it means for the picture too.
 */
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usd } from "@/lib/format";
import { realCashOf } from "@/terminal/account-read";
import { useFrame, useOwner, useTouched } from "../../frame/frame";
import { InSky, OnHill, Pin } from "../../frame/hill";
import { useNow } from "../../frame/now";
import { useActing, useShow } from "../../frame/show";
import { Big, Bow, Gold, Plate, Say, Stones, Tag, Why } from "../../kit";
import { useLate } from "../../kit/late";
import { amount } from "../../logic/amount";
import { clock, day, when } from "../../logic/at";
import { gap } from "../../logic/line";
import { moreOrLess, type OwnerTrade } from "../../logic/owner-feed";
import { agentHref, coinHref, tradeHref } from "../../logic/place";
import { REFUSED, refusedKey, remedyFor } from "../../logic/refusals";
import { isWell, tradesOf } from "../../logic/sentence";
import { Spoken, useSpoken, useWords } from "../../words";
import { SHOW } from "../../words-show";
import { short, useLines, whenWords } from "./lines";
import { useMayPlay } from "./play/may";
import { amountOf, told } from "./said";
import { stepsOf, stoodOn } from "./steps";
import { useVisitor, Visit } from "./visit";
import { Wind } from "./wind";
import { useHelp } from "../../parts/what-helps";
import { HOME } from "./words";
import { noFeeKey, recordedAs, unreachedKey, worthOf } from "./worth";

const Notes = dynamic(() => import("./notes"), { ssr: false }), Start = dynamic(() => import("./start"), { ssr: false });

export default function Front() {
  const o = useOwner(), { s, feed, why, stop, nowMs, simulated, checked } = useNow(), { world, go } = useFrame(), say = useWords("home", HOME), no = useWords("refused", REFUSED), acts = useWords("show", SHOW), show = useShow(), lines = useLines(), playing = useActing(), act = playing?.item ?? null;
  useEffect(() => { world.go("home", ""); }, [world]);

  // ── what was before ──
  const older = useMemo(() => { const all = tradesOf(feed), i = s.trade ? all.findIndex((t) => t.key === s.trade!.key) : -1; return all.slice(i + 1); }, [feed, s.trade]);
  const [at, setAt] = useState<string | null>(null), i = at ? older.findIndex((t) => t.key === at) : -1, past = i < 0 ? null : older[i]!;
  const leaf = (by: 1 | -1) => { const t = older[(past ? i : -1) + by] ?? null; if (by === 1 && !t) return false; if (by === -1 && !past) return false; setAt(t?.key ?? null); show.glance(t); return true; }, toNow = () => { setAt(null); show.glance(null); };
  // What is wrong with him stands at once, also when it happens while an older trade is open: nothing may cover "My permission ended" and the bow that renews it.
  const late = useLate(s.kind === "reading"), well = isWell(s); useEffect(() => { if (!well) toNow(); }, [s.kind, well]); // eslint-disable-line react-hooks/exhaustive-deps
  // What he acts out is what the page says, from the first picture on; and when he is done it stays, also if it is not the last thing that happened. While something is wrong only what was asked for stays: any other trade has a line of its own there.
  const shown = act?.trade ?? null; useEffect(() => { if (shown) setAt((well || playing!.replay) && older.some((t) => t.key === shown.key) ? shown.key : null); }, [playing?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── words ──
  const timeOf = (ms: number | null) => whenWords(ms, nowMs, say);
  const coinOf = (t: OwnerTrade): ReactNode => { const name = t.symbol ?? t.name; return !name ? say("aCoin") : t.token ? <Gold href={coinHref(t.token)}>{short(name)}</Gold> : short(name); };
  const trade = (t: OwnerTrade): { head: ReactNode; under: ReactNode; remedy: ReturnType<typeof remedyFor> } => {
    const d = told(t), paid = amountOf(t), coin = coinOf(t), usdOf = paid === null ? null : t.id === null ? amount(paid) : <Gold href={tradeHref(String(t.id))}>{amount(paid)}</Gold>;
    const head = say.with(d.head, { what: usdOf ? <>{say.with("of", { usd: usdOf, coin })}</> : coin, coin, when: timeOf(t.atMs) }), rule = d.refused ? refusedKey(d.rule) : null, first = act?.first === true && shown === t;
    const made = d.made?.key === "cost" ? <>{say.with("cost", { more: <b>{say(d.made.way, { usd: amount(d.made.usd) })}</b> })} </> : d.made ? `${say(d.made.key)} ` : null;
    // The loss stop is how he is, not one order that was turned back; leafed back to, it is that order again.
    if (d.refused && d.rule === "drawdown-breaker" && t.key === s.trade?.key) return { head: acts("lossStop"), under: acts("lossStopWhy"), remedy: null };
    if (first) return { head: acts.with("first", { what: usdOf ? <>{say.with("of", { usd: usdOf, coin })}</> : coin }), under: `${acts("firstWhy")}${d.reason ? ` ${d.reason}` : ""}`, remedy: null };
    return { head, under: d.refused ? (rule ? no(rule) : say("noRule")) : <>{made}{d.reason ?? (d.why ? say(d.why) : null)}</>, remedy: d.refused ? remedyFor(d.rule) : null };
  };
  const own = act && !act.trade ? lines.own(act, nowMs) : null, answer = act?.answer ?? null, visitor = useVisitor(answer ? playing!.n : null), told_ = shown ?? past ?? (s.trade || null), line = told_ ? trade(told_) : null, help = useHelp(line?.remedy ?? null, told_?.token ?? null);
  const headOf = (): ReactNode => {
    if (answer) return acts.with(answer.to === "owner" ? "saidYou" : "saidMe", { name: answer.by.slug ? <Gold href={agentHref(answer.by.slug)}>{short(answer.by.name)}</Gold> : short(answer.by.name), when: timeOf(answer.atMs) }); if (own) return own.head; if (line) return line.head;
    switch (s.kind) {
      case "ended": return s.atMs === null ? say("endedSome") : say("ended", { day: day(s.atMs, nowMs) });
      case "silent": return s.atMs === null ? say("silentSome") : say("silent", { when: when(s.atMs, nowMs) });
      case "stopping": return s.atMs !== null && stop.phase === "accepted" ? say("stopping", { time: clock(s.atMs) }) : say("sending");
      case "quiet": return say.with("quiet", { when: s.atMs === null ? say("someTime") : <Gold href="/home#trades">{when(s.atMs, nowMs)}</Gold> });
      case "unreached": return say(unreachedKey(o.banner));
      case "no-fee": return say(noFeeKey(o.account));
      default: return say(HEADS[s.kind] ?? "reading");
    }
  };
  const quietWhy = why && (s.kind === "quiet" || s.kind === "no-trades") ? <><Spoken>{why.say}</Spoken>{why.code !== "nothing-recorded" && (why.since !== null || why.at !== null) ? <> <span className="home-dim">{say(why.since !== null ? "whySince" : "whyAt", { when: when((why.since ?? why.at)! * 1000, nowMs) })}</span></> : null}</> : null;
  const sellsOnly = o.autonomy.rule === "sells-only" && !past;
  const under: ReactNode = answer && visitor === "none" ? <>“{answer.line}”{answer.practice ? ` ${acts("saidPractice")}` : null}</> : own ? own.under : sellsOnly ? say("sellsOnly") : line ? line.under : s.kind === "reading" ? (late ? say("readingLong") : null) : quietWhy ?? (WHYS[s.kind] ? say(WHYS[s.kind]!) : null);

  // ── the number ──
  const worth = worthOf({ kind: s.kind, equity: o.mine?.equity ?? null, simulated, realCash: realCashOf(o.account), paperLabel: o.autonomy.moneyLabel, feed, moved: moreOrLess(feed, { simulated, moneyCheck: checked }), stopped: o.stoppedBook?.figures ?? null });
  const steps = stepsOf({ kind: s.kind, status: o.account?.status ?? null, autonomy: o.autonomy, tradedBefore: feed === null || feed.landed !== 0 || tradesOf(feed).length > 0 });

  const sideways = useSideways(leaf); useKeys(leaf);
  const isNow = !told_ || told_.key === s.trade?.key, last = isNow && s.last ? s.last : null, key = own ? `act:${act!.key}` : told_?.key ?? `${s.kind}:${s.atMs ?? ""}`;
  return <>
    <Sky worth={worth} say={say} nowMs={nowMs} />
    {!playing && <Him say={say} />}
    {answer && visitor === "here" && <Visit key={playing!.n} answer={answer} />}
    <OnHill label={say("label")} top="rest" className="home" posted={!isNow}>
      <div className="home-said" ref={sideways} role="group" aria-label={say("sentence")} key={key}>
        {playing?.replay && shown?.atMs ? <div className="home-when"><Tag tone="quiet">{when(shown.atMs, nowMs)}</Tag></div> : null}
        <Say as="h1">{headOf()}</Say>
        {under ? <Why lines={2}>{under}</Why> : null}
      </div>
      {steps?.some((x) => x.state !== "done") && <div className="home-steps"><Stones label={say("stones")} at={stoodOn(steps)} items={steps.map((x) => ({ id: x.id, label: say(x.word), state: x.state, ...(x.href && x.state !== "done" ? { onPress: () => go(x.href!) } : {}) }))} /></div>}
      {isNow && <Notes />}
      <div className="home-do">
        {s.kind === "stopped" ? <Start /> : doing()}
        {last && <Gold small href={last.id === null ? "/home#trades" : tradeHref(String(last.id))}>{say(last.outcome === "paper" ? "lastP" : "last", { what: say(last.side === "sell" ? "lastSold" : last.side === "buy" ? "lastBought" : "lastTraded", { coin: last.symbol ?? last.name ?? say("aCoin"), when: last.atMs === null ? say("someTime") : when(last.atMs, nowMs) }) })}</Gold>}
        {past && !isNow && <Gold small onPress={toNow}>{say("backToNow")}</Gold>}
        {(told_ || s.kind === "quiet" || s.kind === "no-trades") && !last && !answer && <Gold small href="/home#trades">{say("allTrades")}</Gold>}
      </div>
    </OnHill>
  </>;

  /** The one thing to touch. What signs is a bow; what leads somewhere is a board; the rest are words. */
  function doing(): ReactNode {
    if (answer) return <Gold small href="/groupchat">{acts("saidAll")}</Gold>;
    if (playing?.replay && !playing.short && (act!.kind === "buy" || act!.kind === "sell") && !act!.practice) return <Wind key={playing.n} label={acts("wind")} />;
    if (told_) return <>{help ? <Gold small href={help[1]}>{say(help[0])}</Gold> : null}{told_.key && told_.outcome !== "pending" && told_.outcome !== "unknown" ? <Gold small onPress={() => show.again(told_)}>{say("again")}</Gold> : null}</>;
    switch (s.touch) {
      case "ask": return <Gold small onPress={() => { o.setChatDraft(say("askWhyText")); go("/agent"); }}>{say("askWhy")}</Gold>;
      // The owner's own books are on no outage line, so they are asked for by name: the line's own retry would ask for nothing.
      case "retry": return <Plate small busy={o.accountBusy || o.banner?.inFlight} onPress={s.kind === "unread" ? o.refreshAccount : o.clockShell.retryFailing}>{say("retry")}</Plate>;
      case "renew": return <Bow small onDraw={() => go(o.resignHref)}>{say("renew")}</Bow>;
      case "chain": return <Bow small onDraw={() => go(o.resignHref)}>{say("signChain")}</Bow>;
      case "smaller": return <><Bow small onDraw={() => go(o.resignHref)}>{say("renew")}</Bow><Gold small href="/settings#token">{say("fewer")}</Gold></>;
      case "turn-on": return <Plate small href="/settings#real-money">{say("turnOn")}</Plate>;
      case "add-money": return <Plate small href="/deposit">{say("addMoney")}</Plate>;
      case "add-ether": return <Plate small href="/deposit#ether">{say("addEther")}</Plate>;
      case "where": return <Gold small href="/money">{say("where")}</Gold>;
      default: return s.kind === "never" ? <Gold small onPress={() => { o.setChatDraft(say("firstBuyText")); go("/agent"); }}>{say("firstBuy")}</Gold> : null;
    }
  }
}

type Key = keyof typeof HOME; type Words = ReturnType<typeof useWords<typeof HOME>>;
const HEADS: Partial<Record<string, Key>> = { reading: "reading", check: "check", stopped: "stopped", picked: "picked", "picked-late": "late", old: "old", chain: "chain", wide: "wide", held: "held", "not-open": "notOpen", "no-executor": "noExecutor", "switched-off": "switchedOff", "no-money": "noMoney", unread: "unread", "no-trades": "noTrades", never: "never" };
const WHYS: Partial<Record<string, Key>> = { unreached: "unreachedWhy", check: "checkWhy", stopping: "stoppingWhy", stopped: "stoppedWhy", ended: "endedWhy", picked: "pickedWhy", "picked-late": "lateWhy", old: "oldWhy", chain: "chainWhy", wide: "wideWhy", silent: "silentWhy", held: "heldWhy", "not-open": "notOpenWhy", "no-executor": "noExecutorWhy", "switched-off": "switchedOffWhy", "no-money": "noMoneyWhy", "no-fee": "noFeeWhy", unread: "unreadWhy", never: "neverWhy" };

/** The number in the sky, and what kind of number it is. */
function Sky({ worth, say, nowMs }: { worth: ReturnType<typeof worthOf>; say: Words; nowMs: number }) {
  const { go } = useFrame(), spoken = useSpoken(); if (!worth) return null; const { usd: n, under: u } = worth, text = n === null ? "–" : usd(n), open = () => go("/home#holdings");
  const label = n === null ? say("worthNone") : say(u?.kind === "practice" ? "worthReal" : u?.kind === "recorded" ? "worthOld" : "worth", { usd: text });
  return <InSky className="home-sky">
    <Big label={label} onPress={open} roll>{text}</Big>
    {u && <p className="home-under mw-air">{
      u.kind === "hold" ? <Gold small onPress={open}>{say("hold")}</Gold>
      : u.kind === "moved" ? <><span>{u.way === "even" ? say.with("even", { same: <Gold small onPress={open}>{say("same")}</Gold> }) : say.with("moreThan", { more: <Gold small onPress={open}>{say(u.way, { usd: amount(u.usd) })}</Gold> })}</span>{gap()}<span>{say("feesApart")}</span></>
      : u.kind === "recorded" ? (n === null || u.atMs === null ? say("neverRecorded") : say(recordedAs(u), { when: when(u.atMs, nowMs) }))
      : u.kind === "cash" ? say("realHere")
      : <><span>{say("realHere")}</span><br /><Gold small onPress={open}>{say("paper", { label: spoken(u.label), usd: usd(u.paper) })}</Gold></>
    }</p>}
  </InSky>;
}

/** Touched, he answers with his whole body, and for a moment two things can be done with him. While something is wrong nobody pokes him. */
function Him({ say }: { say: Words }) {
  const [on, setOn] = useState(0), left = useRef<ReturnType<typeof setTimeout>>(undefined), { go, world, wide, low, w } = useFrame(), { may } = useMayPlay(), dy = /* in a low window the line under the number lies beside his chest */ low ? 80 : 26, tight = /* and on a very small one beside all of him: both words on his other side then */ low === 2 && w < 500, cls = `home-tap${tight ? " home-tight" : ""}`;
  useEffect(() => { world.toys(may ? "poke" : null); return () => world.toys(null); }, [world, may]);
  useTouched((id) => { if (id !== "me") { setOn(0); return false; } clearTimeout(left.current); setOn((n) => n + 1); left.current = setTimeout(() => setOn(0), 5000); return true; });
  useEffect(() => () => clearTimeout(left.current), []); if (!on) return null;
  return <><Pin at="me:chest" dx={tight ? 98 : wide ? -146 : -118} dy={tight ? 70 : dy} keep={8} className={cls}><span className="mw-air"><Gold small onPress={() => go("/home#look")}>{say("look")}</Gold></span></Pin><Pin at="me:chest" dx={tight ? 98 : wide ? 112 : 96} dy={tight ? 106 : dy} keep={8} className={cls}><span className="mw-air"><Gold small onPress={() => go("/home#play")}>{say("play")}</Gold></span></Pin></>;
}

/** The sentence is pulled aside: what was before comes from the left, as a page is turned back. It follows the finger. */
function useSideways(turn: (by: 1 | -1) => boolean) {
  const now = useRef(turn), { calm } = useFrame(), quiet = useRef(calm); now.current = turn; quiet.current = calm; const off = useRef<(() => void) | null>(null);
  return useMemo(() => (el: HTMLDivElement | null) => {
    off.current?.(); off.current = null; if (!el) return; let a: { x: number; y: number; mine: boolean | null } | null = null, by = 0;
    const put = (x: number) => { by = x; el.style.transform = x ? `translateX(${x.toFixed(1)}px) rotate(${(x * 0.012).toFixed(2)}deg)` : ""; el.style.opacity = x ? String(1 - Math.min(0.75, Math.abs(x) / 260)) : ""; };
    // A second finger means the page, not the sentence: it goes back where it stood, and the browser makes everything bigger.
    const start = (e: TouchEvent) => { a = e.touches.length === 1 ? { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY, mine: null } : null; if (by) put(0); };
    const move = (e: TouchEvent) => { if (!a) return; const x = e.touches[0]!.clientX - a.x, y = e.touches[0]!.clientY - a.y; if (a.mine === null && Math.hypot(x, y) > 9) a.mine = Math.abs(x) > Math.abs(y) * 1.4; if (!a.mine) return; e.preventDefault(); put(x * 0.62); };
    const end = () => { const was = by, mine = a?.mine; a = null; if (!mine) return; const went = Math.abs(was) > 46 && now.current(was > 0 ? 1 : -1); put(0); if (!went && !quiet.current) el.animate([{ transform: `translateX(${was}px)` }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,1.5,.4,1)" }); };
    el.addEventListener("touchstart", start, { passive: true }); el.addEventListener("touchmove", move, { passive: false }); el.addEventListener("touchend", end); el.addEventListener("touchcancel", end);
    off.current = () => { el.removeEventListener("touchstart", start); el.removeEventListener("touchmove", move); el.removeEventListener("touchend", end); el.removeEventListener("touchcancel", end); };
  }, []);
}
function useKeys(turn: (by: 1 | -1) => boolean) {
  const now = useRef(turn); now.current = turn;
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight") || (e.target as HTMLElement | null)?.closest("input,textarea,select,[contenteditable],[role=slider],[role=radiogroup],[role=dialog]")) return; if (now.current(e.key === "ArrowLeft" ? 1 : -1)) e.preventDefault(); }; window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on); }, []);
}
