"use client";
/**
 * PULL A LINE TO THE LEFT. A stock, or a coin that its agent knows by name: the question comes out right under it, on the
 * one yes card. Any other line opens, as it does by a touch. The left arrow key does the same. A pull buys nothing.
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type AnimationEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { useFrame, useOwner } from "../../frame/frame";
import { Face, Gold, Why } from "../../kit";
import { play } from "../../kit/sound";
import { buzz } from "../../kit/touch";
import { amount } from "../../logic/amount";
import { useLooks } from "../../logic/looks";
import type { Market } from "../../logic/market-rows";
import { OrderCard } from "../../parts/order";
import { cents } from "../../parts/order-facts";
import { useWords } from "../../words";
import { holdingsOf } from "../home/hills/holding";
import { noteAsk, Receipts, useSizes } from "./ask";
import { asksIn, letsOf, ownCoins } from "./coin-read";
import { drag, grab, type Tug } from "./tug";
import { MARKET } from "./words";

/** Which line was asked for last, and which one shows that it can be pulled. Every line listens for itself, so that a pull draws one line anew and not sixty. */
class Hand {
  asked: string | null = null; shows: string | null = null; private readonly ears = new Set<() => void>();
  readonly hear = (f: () => void) => { this.ears.add(f); return () => { this.ears.delete(f); }; };
  set(next: { asked?: string | null; shows?: string | null }) { Object.assign(this, next); for (const f of [...this.ears]) f(); }
}
type Asks = ReturnType<typeof asksIn>;
export type Here = { hand: Hand; asks: Asks; ask(id: string): void; go(href: string): void; slug: string | null; look: unknown; askWord: string; openWord: string };
const Around = createContext<Here | null>(null), NOTHING: Asks = new Map(), NEVER = () => () => {};
export function PullWith({ here, children }: { here: Here; children: ReactNode }) { return <Around.Provider value={here}>{children}</Around.Provider>; }

/** So long the lists hold still while a question lies open in them: as long as a question is good for. */
const STILL_MS = 2 * 60_000;
export function usePulls(live: Market): { market: Market; here: Here } {
  const say = useWords("market", MARKET), o = useOwner(), { go } = useFrame(), { chat, account } = o, [hand] = useState(() => new Hand()), runs = account?.status.exists === true, slug = o.mineSlug ?? null, look = useLooks([slug])(slug ?? "");
  const own = useMemo(() => ownCoins(chat.settings), [chat.settings]), feed = o.sources.feed.body, asks = useMemo(() => (runs ? asksIn({ market: live, held: holdingsOf(feed), own, lets: letsOf(chat.settings) }) : NOTHING), [runs, live, feed, own, chat.settings]);
  // How much one order may be is read before anybody asks, so that the question has its amount at once. Where it could not be read, the card asks for one.
  const read = useRef(false), { start } = useSizes(); useEffect(() => { if (read.current || !runs || (chat.settings !== null && chat.ceiling !== null)) return; read.current = true; chat.refreshSettings(); }, [runs, chat]);
  const now = useRef({ chat, start, asks }); now.current = { chat, start, asks };
  const name = o.mine?.name ?? say("agent"), askWord = say("pullAsk", { name }), openWord = say("pullOpen");
  const here = useMemo((): Here => ({
    hand, asks, go, slug, look, askWord, openWord,
    ask: (id) => { const { chat: c, start: usd, asks: all } = now.current, it = all.get(id); if (!it || c.confirming) return; noteAsk(id); c.setProposal({ id: "buy", args: { symbol: it.symbol, ...(usd === null ? {} : { usdgAmount: cents(usd) }), address: id, name: it.name } }); hand.set({ asked: id, shows: null }); learned(); },
  }), [hand, asks, go, slug, look, askWord, openWord]);

  // While somebody decides, no line moves away under their finger and no price changes beside the question. The card reads its own.
  const asked = useSyncExternalStore(hand.hear, () => hand.asked, () => null), open = asked !== null && isOpen(chat, asked), kept = useRef({ market: live, since: 0 });
  if (!open) kept.current = { market: live, since: 0 }; else if (!kept.current.since) kept.current.since = Date.now(); else if (Date.now() - kept.current.since > STILL_MS) kept.current.market = live;
  return { market: kept.current.market, here };
}
/** Is the question about this coin on the card? While a yes is on its way the question no longer says its address. */
const isOpen = (chat: ReturnType<typeof useOwner>["chat"], id: string) => chat.proposal?.id === "buy" && (chat.confirming || String(chat.proposal.args.address ?? "").toLowerCase() === id);

// ── the line under a finger ────────────────────────────────────────────

/** `href`: where the line goes when it cannot be asked for. */
export function useTow(id: string, href: string | undefined) {
  const here = useContext(Around), ask = here?.asks.has(id) ?? false, can = !!here && (ask || !!href), hear = here?.hand.hear ?? NEVER;
  const asked = useSyncExternalStore(hear, () => here?.hand.asked === id, () => false), shows = useSyncExternalStore(hear, () => here?.hand.shows === id, () => false);
  const li = useRef<HTMLLIElement>(null), held = useRef<{ tug: Tug; finger: number } | null>(null), moved = useRef(false), wait = useRef<ReturnType<typeof setTimeout>>(undefined), [state, set] = useState<"" | "near" | "far" | "back">("");
  useEffect(() => () => clearTimeout(wait.current), []);
  const mean = () => { if (ask) { play("paper"); buzz(14); here?.ask(id); } else if (href) { play("tick"); here?.go(href); } };
  const end = (meant: boolean) => {
    const it = held.current; held.current = null; if (!it?.tug.on) return; li.current?.style.removeProperty("--tow"); set("back"); clearTimeout(wait.current); wait.current = setTimeout(() => { moved.current = false; set((s) => (s === "back" ? "" : s)); }, 320);
    if (meant && it.tug.far) mean();
  };
  const inside = (e: { target: EventTarget }) => !!(e.target as Element).closest?.(".mk-asked");
  const hands = !can ? undefined : {
    onPointerDown: (e: PointerEvent<HTMLLIElement>) => { moved.current = false; held.current = e.button || !e.isPrimary || inside(e) ? null : { tug: grab(e.clientX, e.clientY), finger: e.pointerId }; },
    onPointerMove: (e: PointerEvent<HTMLLIElement>) => {
      const it = held.current; if (!it || e.pointerId !== it.finger) return; const was = it.tug, tug = drag(was, e.clientX, e.clientY); it.tug = tug; if (tug === was) return; if (!tug.on) { held.current = null; return; }
      if (!was.on) { moved.current = true; clearTimeout(wait.current); try { li.current?.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ } here?.hand.set({ shows: null }); set("near"); } if (was.far !== tug.far) { set(tug.far ? "far" : "near"); if (tug.far) buzz(8); }
      li.current?.style.setProperty("--tow", `${tug.x.toFixed(1)}px`);
    },
    onPointerUp: () => end(true), onPointerCancel: () => end(false),
    // What was pulled was not touched: the click that a mouse sends afterwards opens nothing.
    onClickCapture: (e: MouseEvent) => { if (!moved.current) return; moved.current = false; e.preventDefault(); e.stopPropagation(); }, onDragStart: (e: { preventDefault(): void }) => e.preventDefault(),
    onKeyDown: (e: KeyboardEvent) => { if (inside(e) || e.repeat || !(e.key === "ArrowLeft" ? !(e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) : e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey))) return; e.preventDefault(); mean(); },
    onAnimationEnd: (e: AnimationEvent) => { if (e.animationName === "mk-shows") here?.hand.set({ shows: null }); },
  };
  const as = state || (shows ? "shows" : ""), behind = as && here ? <span className="mk-tow" aria-hidden="true">{ask ? <><Face slug={here.slug} look={here.look} size={42} mood={state === "far" ? "glad" : "calm"} /><i>{here.askWord}</i></> : <b>{here.openWord}</b>}</span> : null;
  return { li, asked, hands, tow: as || undefined, behind };
}

/** What lies under a line that was pulled: the question, other amounts, and afterwards what became of it. */
export function Pulled({ id }: { id: string }) {
  const say = useWords("market", MARKET), here = useContext(Around), { chat } = useOwner(), { sizes } = useSizes(), [symbol] = useState(() => here?.asks.get(id)?.symbol ?? null), box = useRef<HTMLDivElement>(null), p = chat.proposal, open = isOpen(chat, id), was = useRef(open), much = Number(p?.args.usdgAmount);
  // Another amount is only offered where the card would do it, or asks for one (market.css). Whoever said not now stands on the line again that they pulled.
  useEffect(() => { if (was.current && !open && document.activeElement === document.body) box.current?.closest("li")?.querySelector<HTMLElement>("a.mk-row-in")?.focus({ preventScroll: true }); was.current = open; }, [open]);
  return <div ref={box} className="mk-asked">
    {open ? <OrderCard /> : null}
    {open && p && !chat.confirming && sizes.length > (much > 0 ? 1 : 0) ? <p className="mk-amounts" role="group" aria-label={say("otherAmounts")}><span aria-hidden="true">{say("or")}</span>{sizes.filter((n) => !(Math.abs(n - much) < 0.005)).map((n) => <Gold key={n} onPress={() => chat.setProposal({ id: "buy", args: { ...p.args, usdgAmount: cents(n) } })}>{amount(n)}</Gold>)}</p> : null}
    <Receipts id={id} symbol={symbol} />
  </div>;
}

// ── that it can be pulled at all ───────────────────────────────────────

const KNOWN = "merrymen.pulled";
const learned = () => { try { localStorage.setItem(KNOWN, "1"); } catch { /* then it is said again */ } };
const knows = () => { try { return localStorage.getItem(KNOWN) === "1"; } catch { return false; } };
/** Said and shown until they have done it once: the first line leans over by itself, with who is asked behind it. The words stay for this visit, so that nothing jumps when they do it. */
export function Hint({ first }: { first: string | undefined }) {
  const say = useWords("market", MARKET), here = useContext(Around), { calm } = useFrame(), [known] = useState(knows), able = !!here && !!first && here.asks.has(first), hand = here?.hand;
  useEffect(() => { if (known || calm || !able || !hand) return; const t = setTimeout(() => { if (hand.asked === null) hand.set({ shows: first! }); }, 1300); return () => clearTimeout(t); }, [known, calm, able, hand, first]);
  return able && !known ? <Why quiet>{say("pullHint")}</Why> : null;
}
