"use client";
/**
 * THE TALK. His name and how he is, the newest exchange big on its own hill, the older ones above it, and at the foot the
 * line and the horn. What is known and what may be done comes from `useTalk`, which the old screen runs on too; every
 * word, typed or spoken, goes through `way.ts`; a question with a yes is the one card of the whole app (parts/order.tsx).
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { chatChips, refocusAfterSend } from "@/terminal/chat-thread";
import type { LiveMine } from "@/terminal/live";
import { useFrame, useOwner } from "../../../frame/frame";
import { FULL, OnHill } from "../../../frame/hill";
import { usePose } from "../../../frame/him";
import { useNow } from "../../../frame/now";
import { useQuiet } from "../../../frame/show";
import { Gold, Say } from "../../../kit";
import { useSize } from "../../../kit/hand";
import { cx } from "../../../kit/touch";
import { amount } from "../../../logic/amount";
import { useTalk } from "../../../logic/useTalk";
import { ear, useVoice } from "../../../logic/useVoice";
import { OrderCard } from "../../../parts/order";
import { storiesIn } from "../../../parts/order-facts";
import { useWords } from "../../../words";
import { focusLine, onWriting } from "./arrive";
import { Dock } from "./dock";
import { isOpen, type Ended } from "./horn";
import { Ideas } from "./ideas";
import { isCold, stateKey, turnsOf } from "./lines";
import { useMouth, useWhole } from "./mouth";
import { InTheWay } from "./notes";
import { stopFor, topOf, useField, useKeyboard } from "./room";
import { isStage, Stage } from "./stage";
import { Before, Newest } from "./thread";
import { useWay } from "./way";
import { HOMETALK } from "./words";

/** Words that waited longer than this for his last answer are shown to their owner first, and not sent by themselves. */
const FRESH_MS = 15_000;
/** So much a question with money in it needs. In a low window it and the writing line do not both fit, and the question is what counts: Not now brings the line back. */
const ASKS = 400;
const useIt = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function Talker({ mine }: { mine: LiveMine }) {
  const o = useOwner(), { chat, account } = o, { h, w, wide, calm } = useFrame(), { nowMs } = useNow(), say = useWords("talk", HOMETALK), voice = useVoice(), heard = voice.state;
  const t = useTalk({ mine, tokens: o.live.tokens, perTrade: o.perTrade, perDay: o.perDay, stopped: o.stopped, chat, liveBlocker: account?.status.liveBlocker, staleBlocker: o.blockerPredatesGrant, energy: o.recovery ? null : account?.status.energy, chainId: account?.status.grant?.chainId ?? null });
  const way = useWay({ send: t.send, name: mine.name }), [going, setGoing] = useState(false), [agreed, setAgreed] = useState(false), [ideas, setIdeas] = useState(false), [writing, setWriting] = useState(false);

  // ── what was said ──
  const [since] = useState(() => Date.now()), turns = useMemo(() => turnsOf(chat.messages), [chat.messages]), waits = useMemo(() => storiesIn(chat.messages).some((s) => !s.end), [chat.messages]);
  const clean = !chat.sending && !chat.proposal && isCold(turns, since, waits), last = clean ? null : turns.at(-1) ?? null, before = useMemo(() => (clean ? turns : turns.slice(0, -1)), [turns, clean]);
  const stage = isStage(heard, agreed), card = !!chat.proposal, streaming = useWhole(chat.streaming), thinking = chat.sending && streaming === null;
  // Whatever is said next begins without the ideas.
  useEffect(() => { setIdeas(false); }, [chat.messages.length, chat.sending]);

  // ── written and spoken, one way ──
  const write = useCallback(() => { focusLine(); }, []);
  const sent = () => { setAgreed(false); if (refocusAfterSend(window)) focusLine(); else (document.activeElement as HTMLElement | null)?.blur?.(); };
  const send = () => { const went = way(chat.draft, false); if (went !== "waits") sent(); };
  useEffect(() => onWriting(), []);
  useEffect(() => {
    const now = ear.now(); if (now.kind !== "heard") return; const age = Date.now() - now.atMs, late = age < 0 || age >= FRESH_MS;
    // A page that slept can hear of old words before the clock below does: then only a stop is still meant.
    if (way(now.text, true, late) !== "waits") { ear.takeWords(); return; }
    // He is still answering. Words that got old meanwhile are put on the line instead.
    const keep = () => { const s = ear.now(); if (s.kind !== "heard" || s.atMs !== now.atMs) return; const words = ear.takeWords()!; chat.setDraft((d) => (d.trim() ? `${d.trimEnd()} ${words}` : words)); };
    if (late) { keep(); return; } const old = setTimeout(keep, FRESH_MS - age); return () => clearTimeout(old);
  }, [heard, chat.sending, chat.confirming, way]); // eslint-disable-line react-hooks/exhaustive-deps
  const ended = (how: Ended) => { setAgreed(false); if (how !== "tap") return; if (voice.canHear) ear.start("tap"); else write(); };
  // "Hold it while you talk" and its like are read once, and then what was said before comes back.
  useEffect(() => { if (heard.kind !== "short") return; const back = setTimeout(() => ear.rest(), 4500); return () => clearTimeout(back); }, [heard]);
  useEffect(() => { if (heard.kind !== "ready") setAgreed(false); }, [heard.kind]);
  const agree = () => { void ear.agree().then(() => { if (ear.now().kind === "ready") setAgreed(true); }); };
  // What went wrong with the ear is about this visit, not about the next one.
  useEffect(() => () => { const k = ear.now().kind; if (k !== "getting" && k !== "heard" && !isOpen(ear.now())) ear.rest(); }, []);

  // ── him ──
  const came = useMemo(() => { const m = chat.messages.findLast((x) => x.role === "agent" && !x.order); return m && !m.failed && (m.at ?? 0) >= since ? { id: m.id, text: m.text } : null; }, [chat.messages, since]);
  const talks = useMouth(streaming, came, o.mineSlug, chat.sending), open = isOpen(heard), getting = heard.kind === "getting" || heard.kind === "heard";
  usePose(open ? "listen" : getting ? "up" : talks ? "talk" : thinking ? "think" : null);
  useQuiet(open || getting || writing || chat.sending, "talk");

  // ── how high the hill stands ──
  const field = useField(t.viewport), typing = !wide && (writing || field), keys = useKeyboard(typing, h), [words, { h: need }] = useSize<HTMLDivElement>(), [head, { h: headH }] = useSize<HTMLElement>(), [dock, { h: dockH }] = useSize<HTMLDivElement>(), [row, setRow] = useState(104);
  const lifted = typing ? keys.covers : null;
  useIt(() => { if (wide || lifted !== null || !dock.current) return; setRow(Math.round(parseFloat(getComputedStyle(dock.current).bottom)) || 0); }, [wide, lifted, h]);
  // On a wide window he speaks at the height of his head, not from the ceiling.
  // A phone that lies on its side has room beside the words, and none under them.
  const side = !wide && h < 480 && w >= 560, lid = wide ? Math.round(Math.max(104, Math.min(200, h * 0.2))) : side ? (card ? 8 : 25) : 14, over = side ? 0 : headH || 24, foot = wide ? 0 : lifted ?? row;
  const tight = card && !stage && !wide && (field || (lifted === null && h - FULL - lid - over - foot - 78 < ASKS)), beside = side && !tight, under = foot + (tight || beside ? 0 : dockH || 72) + 6, receipt = last?.pieces.some((p) => p.kind === "order") ?? false;
  const y = wide ? 0 : topOf({ h, need: ideas ? 460 : need, fixed: lid + over + under, tall: card || receipt || ideas, writing: typing, from: keys.from }), tall = h - y - lid - under;

  // ── what is seen of it ──
  // The newest exchange stands at the top of what can be seen, and is read from there: it is never pulled away under the
  // eyes. `held` is false from when a hand has moved it (a finger's push goes on for a while after it left).
  const now = useRef<HTMLDivElement>(null), scroller = t.viewport, held = useRef(true), hand = useRef(0), [away, setAway] = useState(false), byHand = (ms: number) => () => { hand.current = Date.now() + ms; };
  const look = useCallback(() => { const s = scroller.current, n = now.current; if (!s || !n) return; const at = s.scrollTop - n.offsetTop; s.toggleAttribute("data-up", s.scrollTop > 6 && Math.abs(at) > 4); s.toggleAttribute("data-down", n.offsetTop + n.offsetHeight - s.scrollTop - s.clientHeight > 10); setAway(-at > s.clientHeight - 60); }, [scroller]);
  const put = useCallback(() => { const s = scroller.current, n = now.current; if (!s || !n) return; if (held.current && Math.abs(s.scrollTop - n.offsetTop) > 1) s.scrollTop = n.offsetTop; look(); }, [scroller, look]);
  const goTo = (top: number) => scroller.current?.scrollTo({ top, behavior: calm ? "auto" : "smooth" });
  const toNow = () => { held.current = true; goTo(now.current?.offsetTop ?? 0); }, toBefore = () => { held.current = false; goTo(Math.max(0, (now.current?.offsetTop ?? 0) - (scroller.current?.clientHeight ?? 0) + 34)); };
  useIt(() => { const s = scroller.current; if (!s) return; put(); const eye = new ResizeObserver(put); eye.observe(s); if (words.current) eye.observe(words.current); return () => eye.disconnect(); }, [scroller, put, words]);
  // Whoever has just said something wants to see what comes of it. (`useTalk` follows the last line; here it does not.)
  const key = last?.key ?? "clean"; useIt(() => { held.current = true; put(); }, [key, put]); useIt(() => { t.follow.current = false; });
  // The card belongs under the eyes, all of it if there is room, and its question first if there is not.
  useEffect(() => {
    if (!card) return; const s = scroller.current, wait = setTimeout(() => {
      const c = s?.querySelector<HTMLElement>(".t-card"), n = now.current; if (!s || !c || !n) return; const from = s.getBoundingClientRect().top - s.scrollTop, topOfIt = (e: Element) => e.getBoundingClientRect().top - from, top = topOfIt(c);
      const stop = stopFor({ at: s.scrollTop, room: s.clientHeight, top, foot: top + c.offsetHeight, starts: [...n.querySelectorAll(".t-ask, .t-head-in, .t-rest")].map(topOfIt) }); if (stop === null) return;
      // Where little stands under the card, it could not move up so far by itself.
      held.current = false; s.style.paddingBottom = `${Math.max(0, stop + s.clientHeight - s.scrollHeight)}px`; goTo(stop);
    }, 520);
    return () => { clearTimeout(wait); if (s) s.style.paddingBottom = ""; };
  }, [card, y]); // eslint-disable-line react-hooks/exhaustive-deps

  // An amount is written on the card: with a keyboard over half of the window, its field has to stay in what is left.
  useEffect(() => { if (field && typing) scroller.current?.querySelector(".t-another")?.scrollIntoView({ block: "nearest" }); }, [field, typing, tall, scroller]);

  // While a keyboard is up, a press on anything here must not close it first: the page would move away under the finger. A
  // press on nothing closes it.
  const line = (e: MouseEvent) => (e.target as Element).closest("textarea,input,select"), keep = typing ? { onMouseDown: (e: MouseEvent) => { if (!line(e)) e.preventDefault(); }, onClick: (e: MouseEvent) => { if (!line(e) && !(e.target as Element).closest("a,button")) (document.activeElement as HTMLElement | null)?.blur?.(); } } : undefined;
  const state = t.displayedAutonomy, word = stateKey(state.state, { recovery: t.recovery !== null, expired: state.rule === "expired", needsOwner: state.needsOwnerAction });
  const phrases = !chat.sending && !card && !stage && !waits && !ideas && !chat.confirming ? t.chips() : [];
  const fill = (text: string) => { chat.setDraft(text); setIdeas(false); focusLine(); }, more = clean && !stage ? <Gold small expanded={ideas} onPress={() => setIdeas(!ideas)}>{say(ideas ? "askLess" : phrases.length ? "askMore" : "askWhat")}</Gold> : null;
  return <>
    <OnHill label={say("title", { name: mine.name })} title={mine.name} top={wide ? "half" : (y * 844) / h} className={cx("t-hill", side && "t-side", beside && "t-beside")}>
      <div className="t-col" style={{ height: tall, paddingTop: lid, paddingBottom: under } as CSSProperties} data-stage={stage || undefined} {...keep}>
        <header ref={head} className="t-head">
          <h1><b>{mine.name}</b><span> · {say(word)}</span></h1>
          {before.length && !stage ? <span className="t-older">{away ? null : <Gold small onPress={toBefore}>{say("earlier")}</Gold>}</span> : null}
          {card || stage || writing || away || chat.sending ? null : <InTheWay t={t} />}
        </header>
        <div className="t-view" data-away={away || undefined}>
          {/* A hill that is pulled down closes. So a finger that only wants to read further up is kept to this. */}
          <section ref={scroller} className="t-thread" role="log" aria-live="polite" aria-label={say("title", { name: mine.name })} tabIndex={0} inert={stage} onScroll={() => { const s = scroller.current, n = now.current; if (s && n && Date.now() < hand.current) held.current = Math.abs(s.scrollTop - n.offsetTop) < 10; look(); }} onWheel={byHand(400)} onKeyDown={byHand(700)} onPointerDown={(e) => { if (e.pointerType === "mouse") byHand(4000)(); }}
            onTouchStart={(e) => { if (e.currentTarget.scrollTop > 0) e.stopPropagation(); }} onTouchMove={(e) => { byHand(2600)(); if (e.currentTarget.scrollTop > 0) e.stopPropagation(); }}>
            <Before turns={before} nowMs={since} />
            <div ref={now} className="t-now"><div ref={words} className="t-now-in">
              <div key={key}>{clean ? ideas ? <Ideas t={t} onFill={fill} /> : <Say as="p" size="l">{say(t.notTrading ? "openNot" : "open")}</Say>
                : <Newest t={last} streaming={streaming} thinking={thinking} fresh={came?.id ?? null} name={mine.name} onAgain={(id) => t.retryOf(id)} onFix={fill} />}</div>
              <OrderCard quiet />
              {phrases.length || more ? <Phrases all={phrases} asked={last?.ask?.text ?? null} more={more} onSay={(text) => { if (way(text, false) !== "waits") sent(); }} /> : null}
            </div></div>
          </section>
          {away ? <span className="t-latest"><Gold onPress={toNow}>{say("latest")}</Gold></span> : null}
          <Stage going={going} agreed={agreed} onAgree={agree} onWrite={write} />
        </div>
      </div>
    </OnHill>
    {tight ? null : <Dock box={dock} name={mine.name} value={chat.draft} onChange={chat.setDraft} onSend={send} onEnd={ended} going={going} onGoing={setGoing} busy={chat.sending || chat.confirming} onTyping={setWriting} lifted={lifted} keep={keep} beside={beside} />}
  </>;
}

const lettersOf = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
type Chip = ReturnType<typeof chatChips>[number];
/** What to say next: a few gold words that are sent as they are. They only ask; none of them can place anything. */
function Phrases({ all, asked, more, onSay }: { all: Chip[]; asked: string | null; more: ReactNode; onSay: (words: string) => void }) {
  const say = useWords("talk", HOMETALK), english = say("cHold") === HOMETALK.cHold;
  const wordOf = (c: Chip): string => { const money = /^\$([\d,.]+)( \(max\))?$/.exec(c.label); if (money) { const n = amount(Number(money[1]!.replace(/,/g, ""))); return money[2] ? say("cMax", { amount: n }) : n; } const why = /^Why (\S+)\?$/.exec(c.label); return c.label === "Why can't you trade?" ? say("cWhyNot") : why ? say("cWhy", { coin: why[1]! }) : c.label === "What do you hold?" ? say("cHold") : c.label === "My strategy" ? say("cHow") : c.label === "Trading limits" ? say("cLimits") : c.label; };
  // In another language what stands there is what is sent: nobody should find words in the talk that they never chose.
  const sends = (c: Chip) => (english || c.label.startsWith("$") ? c.message : wordOf(c)), said = new Set(lettersOf(asked ?? "")), some = all.filter((c) => { const w = lettersOf(wordOf(c)); return !w.length || !w.every((x) => said.has(x)); });
  return some.length || more ? <ul className="t-phrases">{some.map((c) => <li key={c.label}><Gold small onPress={() => onSay(sends(c))}>{wordOf(c)}</Gold></li>)}{more ? <li className="t-phrases-more">{more}</li> : null}</ul> : null;
}
