"use client";
/**
 * WHAT WAS SAID. The newest exchange alone on a clean hill, his answer the biggest thing on it; everything before it in
 * small letters above, day by day. His words are a mind's, so they are only ever letters: nothing in them is a link, a
 * button or an order. Either side may write in any language, whatever the page is in: `dir="auto"` keeps their order.
 */
import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import type { ChatMessage } from "@/terminal/account";
import { useOwner } from "../../../frame/frame";
import { useNow } from "../../../frame/now";
import { Gold, Say, useCalm, Why } from "../../../kit";
import { cx } from "../../../kit/touch";
import { amount } from "../../../logic/amount";
import { clock, day } from "../../../logic/at";
import type { OwnerFeed } from "../../../logic/owner-feed";
import { tradeHref } from "../../../logic/place";
import { useCopied } from "../../../parts/copied";
import { OrderLine, OrderReceipt } from "../../../parts/order";
import { useWords } from "../../../words";
import { answerOf, dayOf, inkOf, plainAnswer, type Piece, type Turn } from "./lines";
import { wasSpoken } from "./way";
import { HOMETALK } from "./words";

type Key = keyof typeof HOMETALK;
const useIt = typeof window === "undefined" ? useEffect : useLayoutEffect;

// ── his words ────────────────────────────────────────────────────────────────
const Inked = ({ line }: { line: string }) => { const { item, words } = inkOf(line); return <p dir="auto" data-item={item || undefined}>{words.map((w, i) => (w.heavy ? <b key={i}>{w.text}</b> : <Fragment key={i}>{w.text}</Fragment>))}</p>; };

/** Big words that have to stand elsewhere, or smaller, because more came slide there instead of jumping. */
function useSlide(words: string, still: boolean) {
  const box = useRef<HTMLDivElement>(null), was = useRef<{ x: number; y: number; h: number }[]>([]);
  useIt(() => {
    const all = [...(box.current?.querySelectorAll<HTMLElement>(".t-head-in .mw-w") ?? [])], is = all.map((w) => ({ x: w.offsetLeft, y: w.offsetTop, h: w.offsetHeight })), old = was.current; was.current = is; if (still) return;
    is.forEach((n, i) => { const o = old[i]; if (!o || !n.h || (Math.abs(o.x - n.x) < 2 && Math.abs(o.y - n.y) < 2 && o.h === n.h)) return; all[i]!.animate?.([{ transformOrigin: "0 0", transform: `translate(${o.x - n.x}px,${o.y - n.y}px) scale(${(o.h / n.h).toFixed(3)})` }, { transformOrigin: "0 0", transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.8,.3,1)" }); });
  }, [words, still]);
  return box;
}

/** The newest answer: its first sentence big, the rest to be read. While it is still coming it is the same drawing, so that nothing starts anew when it is whole. */
export function Answer({ text, coming, m }: { text: string; coming?: boolean; m?: ChatMessage }) {
  const { head, rest } = answerOf(text), calm = useCalm(), [came] = useState(!!coming), [open, setOpen] = useState(false), ended = !coming || rest.length > 0, box = useSlide(`${head} ${ended}`, calm || !came);
  return <div ref={box} className="t-answer" data-came={came || undefined} data-coming={(coming && !ended) || undefined} data-read={!head || undefined} data-open={open || undefined} aria-busy={coming || undefined} onClick={(e) => { if (m && isPlainTouch(e)) setOpen(!open); }}>
    {head ? <div className="t-head-in" dir="auto"><Say as="p" size="l">{head}</Say></div> : null}
    {rest.length ? <div className="t-rest" data-short={(!came && rest.length === 1 && rest[0]!.length <= 170) || undefined}>{rest.map((l, i) => <Inked key={i} line={l} />)}</div> : null}
    {m && !coming ? <Small m={m} /> : null}
  </div>;
}
/** A touch on the words themselves, not on something in them, and not the end of marking some. */
const isPlainTouch = (e: MouseEvent) => !(e.target as Element).closest("a,button") && !window.getSelection()?.toString();

/** When it was said, and a way to take it along. Shown when a line is touched, reached with the keyboard, or under a pointer. */
function Small({ m }: { m: ChatMessage }) {
  const say = useWords("talk", HOMETALK), copy = useCopied(plainAnswer(m.text));
  return <span className="t-small">{m.at !== null ? <span>{clock(m.at)}</span> : null}<Gold small label={copy.is ? say(copy.is) : say("copyLine")} onPress={copy.copy}>{say(copy.is || "copy")}</Gold></span>;
}

/** Three stones he turns over while he thinks. After a while the page says that he still does. */
export function Thinking({ name }: { name: string }) {
  const say = useWords("talk", HOMETALK), [long, setLong] = useState(false); useEffect(() => { const t = setTimeout(() => setLong(true), 8000); return () => clearTimeout(t); }, []);
  return <div className="t-thinks" role="status"><svg viewBox="0 0 96 40" aria-hidden="true" focusable="false">{["M9 25C8 17 14 12 21 13C28 14 31 20 29 26C27 31 11 32 9 25Z", "M39 24C39 16 46 12 53 14C59 16 60 23 57 28C53 32 40 31 39 24Z", "M67 26C65 18 71 12 78 13C85 14 89 20 87 26C84 32 69 32 67 26Z"].map((d) => <path key={d} d={d} fill="var(--cream)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />)}</svg>
    <span className="mw-sr">{say("thinking", { name })}</span>{long ? <p>{say("stillThinking")}</p> : null}</div>;
}

const LOST: Record<string, Key> = { timeout: "lostSlow", "cut-off": "lostCut", network: "lostNet", server: "lostServer", unreadable: "lostUnread" };
/** An answer that never came. Asked again are questions; an order that got no answer is never one of these. */
function Lost({ m, onAgain, small }: { m: ChatMessage; onAgain?: () => void; small?: boolean }) {
  const say = useWords("talk", HOMETALK), kind = m.failed ?? "server", head = kind === "no-llm" ? "noMind" : kind === "signed-out" ? "lapsed" : "lost", why = kind === "no-llm" ? say("noMindWhy") : kind === "signed-out" ? say("lapsedWhy") : LOST[kind] ? say(LOST[kind]!) : m.text;
  if (small) return <p className="t-line">{say(head)} {why}</p>;
  return <div className="t-answer"><Say as="p" size="l">{say(head)}</Say><Why>{why}</Why><p className="t-do">
    {kind === "no-llm" ? <Gold href="/settings#ai">{say("mind")}</Gold> : kind === "signed-out" ? <Gold href="/create">{say("signIn")}</Gold> : null}
    {m.retry && onAgain ? <Gold onPress={onAgain}>{say("askedAgain")}</Gold> : null}</p></div>;
}

// ── what he did by himself ───────────────────────────────────────────────────
/** The trade a line is about. Its key outlives a reload, its row does not. */
function didOf(m: ChatMessage, feed: OwnerFeed | null): { side: "buy" | "sell"; coin: string; usd: number | null; paper: boolean; id: number | null } | null {
  const hash = /^tx:(0x[0-9a-f]+)$/i.exec(m.tradeKey ?? "")?.[1]?.toLowerCase(), row = hash ? feed?.trades.find((t) => t.hash?.toLowerCase() === hash) : undefined;
  if (row?.side) return { side: row.side, coin: row.symbol ?? row.name ?? "", usd: row.side === "sell" ? row.cashUsdg ?? row.sizeUsdg : row.sizeUsdg, paper: row.outcome === "paper", id: row.id };
  const t = m.trade; if (t && (t.action === "buy" || t.action === "sell")) return { side: t.action, coin: t.symbol ?? "", usd: t.sizeUsdg, paper: !!t.paper, id: null };
  const k = /^t:\d+:(buy|sell):([^:]+):([\d.]*):([lp])$/.exec(m.tradeKey ?? ""); return k ? { side: k[1] as "buy" | "sell", coin: k[2]!, usd: k[3] ? Number(k[3]) : null, paper: k[4] === "p", id: null } : null;
}
function Did({ m }: { m: ChatMessage }) {
  const say = useWords("talk", HOMETALK), { feed } = useNow(), d = didOf(m, feed); if (!d) return <p className="t-line">{m.text}</p>;
  const coin = d.coin || say("aCoin"), known = d.usd !== null && Number.isFinite(d.usd), what = say(d.side === "buy" ? (known ? "didBuy" : "didBuySome") : known ? "didSell" : "didSellSome", { amount: amount(d.usd), coin });
  return <p className="t-line t-did">{m.at !== null ? <span className="t-when">{clock(m.at)} </span> : null}<Gold small label={`${what} ${say("openIt")}`} href={d.id === null ? "/home#trades" : tradeHref(String(d.id))}>{d.paper ? say("inPractice", { what }) : what}</Gold></p>;
}
const MOST = 3;
/** Pieces in their order, but never a long list of trades: the last few, and where the others are. */
function drawn(pieces: readonly Piece[], one: (p: Piece, i: number) => ReactNode, more: (n: number) => ReactNode): ReactNode[] {
  const trades = pieces.filter((p) => p.kind === "trade").length, skip = Math.max(0, trades - MOST); let seen = 0;
  return pieces.map((p, i) => { if (p.kind !== "trade") return one(p, i); seen++; return seen < skip ? null : seen === skip ? more(skip) : one(p, i); });
}

// ── turns ────────────────────────────────────────────────────────────────────
/** Everything before the newest exchange. It changes only when a turn becomes one of these, so it is drawn once. */
export const Before = memo(function Before({ turns, nowMs }: { turns: readonly Turn[]; nowMs: number }) {
  return <>{turns.map((t, i) => { const d = dayOf(turns, i, nowMs); return <Fragment key={t.key}>{d !== null ? <p className="t-day">{day(d, nowMs)}</p> : null}<Past t={t} /></Fragment>; })}</>;
});
function Past({ t }: { t: Turn }) {
  const say = useWords("talk", HOMETALK);
  return <div className="t-past">
    {t.ask ? <Line m={t.ask} mine /> : null}
    {drawn(t.pieces, (p) => (p.kind === "said" ? <Line key={p.m.id} m={p.m} /> : p.kind === "lost" ? <Lost key={p.m.id} m={p.m} small /> : p.kind === "order" ? <OrderLine key={p.id} id={p.id} /> : <Did key={p.m.id} m={p.m} />), (n) => <More key="more" n={n} />)}
    {!t.ask && !t.pieces.length ? <p className="t-line">{say("saidYes")}</p> : null}
  </div>;
}
const More = ({ n }: { n: number }) => { const say = useWords("talk", HOMETALK); return <p className="t-line"><Gold small href="/home#trades">{say("moreTrades", { n })}</Gold></p>; };
/** One line of long ago. Touched, it says when, and can be taken along. */
function Line({ m, mine }: { m: ChatMessage; mine?: boolean }) {
  const say = useWords("talk", HOMETALK), [open, setOpen] = useState(false), lines = plainAnswer(m.text).split("\n").filter(Boolean);
  return <div className={cx("t-line", mine ? "t-yours" : "t-his")} data-open={open || undefined} onClick={(e) => { if (isPlainTouch(e)) setOpen(!open); }}>
    {mine ? <span className="mw-sr">{say("asked", { words: "" })}</span> : null}{lines.map((l, i) => <p key={i} dir="auto">{l}</p>)}<Small m={m} />
  </div>;
}

/** The newest exchange. `streaming` is an answer on its way; `thinking` is one that has not begun. */
export function Newest({ t, streaming, thinking, name, onAgain, onFix }: { t: Turn | null; streaming: string | null; thinking: boolean; name: string; onAgain: (id: string) => (() => void) | undefined; onFix: (words: string) => void }) {
  const say = useWords("talk", HOMETALK), spoken = useMemo(() => wasSpoken(t?.ask ?? null), [t?.ask]), pieces = t?.pieces ?? [];
  const lastSaid = pieces.map((p) => p.kind).lastIndexOf("said");
  const all = drawn(pieces, (p, i) => (p.kind === "said" ? (i === lastSaid && streaming === null ? <Answer key={i} text={p.m.text} m={p.m} /> : <Line key={i} m={p.m} />) : p.kind === "lost" ? <Lost key={i} m={p.m} onAgain={onAgain(p.m.id)} /> : p.kind === "order" ? <OrderReceipt key={i} id={p.id} /> : <Did key={i} m={p.m} />), (n) => <More key="more" n={n} />);
  // An answer keeps its place in this row from its first word until it is the last thing said, so nothing of it starts anew.
  if (streaming !== null) all.push(<Answer key={pieces.length} text={streaming} coming />); else if (thinking) all.push(<Thinking key="thinks" name={name} />);
  return <>
    {t?.ask ? <p className="t-ask"><span className="mw-sr">{say("asked", { words: "" })}</span><span dir="auto">{t.ask.text}</span>{spoken ? <> <Gold small label={say("fixLabel")} onPress={() => onFix(t.ask!.text)}>{say("fix")}</Gold></> : null}</p> : null}
    {all}
  </>;
}
