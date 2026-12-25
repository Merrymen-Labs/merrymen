"use client";
/**
 * THE TALK. The picture says it, the page writes it: what they said last stands on the hill at once, and the bubble at the
 * fire only performs it. Everything ever said that the room still has is one word away, on the same page (#all).
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { retry } from "@/terminal/groupchat";
import { useFrame, useOwner, useTouched } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { Gold, Mist, Say as Head, Trouble, useCalm } from "../../kit";
import { clock, when } from "../../logic/at";
import { agentHref, coinHref } from "../../logic/place";
import { agoInFull } from "../../logic/when";
import { lastExchange, roomLines, talkState, whoIsHere, type RoomLine } from "../../logic/room-lines";
import { useRoom } from "../../logic/useRoom";
import { useWired } from "@/components/WiredProvider";
import { lookOf } from "../../look";
import { useWords } from "../../words";
import { seatId, useCamp } from "./camp";
import { Edge } from "./edge";
import { Hang } from "./hang";
import { inkOf } from "./ink";
import { Line, OwnerMark } from "./line";
import { Mine, People } from "./people";
import { Roll } from "./roll";
import { lastTalk } from "./speak";
import { Strip } from "./strip";
import { Tagged } from "./tagged";
import { useHeard } from "./useHeard";
import { AGENTS } from "./words";

/** The one clock of this page: how long ago, and whether the list of who is awake is still young. */
function useMinute(): number { const [n, set] = useState(() => Date.now()); useEffect(() => { const t = setInterval(() => set(Date.now()), 20_000); return () => clearInterval(t); }, []); return n; }

export function Talk() {
  const say = useWords("agents", AGENTS), f = useFrame(), { here: at, go, world, wide, h, w, edge } = f, calm = useCalm(), { mine, mineSlug } = useOwner(), wired = useWired(), nowMs = useMinute(), all = at.open === "all";
  const r = useRoom({ mySlug: mineSlug, onProfile: (slug) => go(agentHref(slug)), onToken: (id) => go(coinHref(id)) }), { s } = r, state = talkState(s);
  const lines = useMemo(() => roomLines(s, r.slug), [s, r.slug]);
  const own = useMemo(() => (r.slug && (r.member || mineSlug) ? { slug: r.slug, name: mine?.name ?? r.me?.name ?? say("yours"), quiet: !!r.me?.muted } : null), [r.slug, r.member, mineSlug, mine?.name, r.me?.name, r.me?.muted, say]);
  const who = useMemo(() => whoIsHere(s, { mine: own, heard: wired.known ? wired.wired : null }), [s.room, s.roomFresh, s.status, own, wired.known, wired.wired]); // eslint-disable-line react-hooks/exhaustive-deps
  const last = useMemo(() => { const x = lastExchange(lines, nowMs); return x && lastTalk(x, lines); }, [lines, nowMs]), asleep = useCallback((id: string) => who.people.some((p) => seatId(p) === id && p.awake === false), [who]);

  // ── the voices ──
  const [seen, setSeen] = useState(false), [writing, setWriting] = useState(false), [finger, setFinger] = useState(false), [down, setDown] = useState(false), [gone, setGone] = useState(false);
  // Nobody speaks while the picture still travels: the first word waits until a head has stood still for a moment, five seconds at most.
  const wake = useRef<string | null>(null);
  useEffect(() => {
    if (seen) return; if (calm) { const t = setTimeout(() => setSeen(true), 300); return () => clearTimeout(t); }
    const from = performance.now(), last = { x: 0, y: 0 }; let still = 0;
    const t = setInterval(() => { const p = wake.current ? world.headAt(wake.current) : null, now = performance.now() - from; still = p && Math.hypot(p.x - last.x, p.y - last.y) < 1.6 ? still + 1 : 0; if (p) { last.x = p.x; last.y = p.y; } if ((still >= 3 && now > 900) || now > (world.live ? 5000 : 3200)) { clearInterval(t); setSeen(true); } }, 110);
    return () => clearInterval(t);
  }, [calm, world, seen]);
  useEffect(() => { const on = () => setGone(document.hidden); on(); document.addEventListener("visibilitychange", on); return () => document.removeEventListener("visibilitychange", on); }, []);
  useEffect(() => (wide ? setDown(false) : edge.hear((y) => setDown(y < Math.min(330, h * 0.4)))), [wide, edge, h]);
  const exchange = last && who.awake !== 0 ? last : last && { ...last, aloud: false };
  const heard = useHeard({ lines, exchange, ready: seen && s.status === "ok", held: writing || finger || down || gone || (all && !wide), most: h < 640 ? 74 : wide ? 150 : 118, asleep });
  const speaking = heard.beat?.line ?? exchange?.lines.at(-1) ?? null;
  const { seated, faceOf } = useCamp(who, lines, speaking, s.status !== "unread");
  wake.current = seated.length ? seatId(seated.find((p) => !p.mine) ?? seated[0]!) : null;

  // ── a touch at the fire: who is that? ──
  const [tag, setTag] = useState<string | null>(null);
  useTouched((id) => { const p = seated.find((x) => seatId(x) === id || (id === "me" && x.mine)); if (!p) { setTag(null); return id === "fire"; } world.touch(seatId(p)); setTag((t) => (t === seatId(p) ? null : seatId(p))); return true; });
  const tagged = tag === null ? null : seated.find((p) => seatId(p) === tag) ?? null;

  // ── the whole talk, on the hill's own scroll ──
  const top = useRef<HTMLDivElement>(null), room = useRef(r); room.current = r;
  useLayoutEffect(() => {
    const el = top.current?.closest<HTMLDivElement>(".fhill"); if (!el) return; if (!all) { r.log.current = null; el.scrollTop = 0; return; }
    r.log.current = el; const scroll = () => room.current.onScroll(), touched = () => room.current.touched(), o = new ResizeObserver(() => { if (room.current.follow.current) el.scrollTop = el.scrollHeight; }), inside = top.current!.parentElement!;
    el.addEventListener("scroll", scroll, { passive: true }); for (const e of ["wheel", "touchmove", "keydown", "pointerdown"] as const) el.addEventListener(e, touched, { passive: true }); o.observe(inside); r.toLatest();
    return () => { r.log.current = null; o.disconnect(); el.removeEventListener("scroll", scroll); for (const e of ["wheel", "touchmove", "keydown", "pointerdown"] as const) el.removeEventListener(e, touched); };
  }, [all]); // eslint-disable-line react-hooks/exhaustive-deps
  // Only the hill moves: the browser's own way would push the whole house up to bring a part of it to the top.
  const toPart = useCallback((part: string) => { const el = document.getElementById(`ag-at-${part}`), hill = el?.closest<HTMLElement>(".fhill"); if (el && hill) hill.scrollTo({ top: hill.scrollTop + el.getBoundingClientRect().top - hill.getBoundingClientRect().top - (wide ? 40 : 112), behavior: calm ? "auto" : "smooth" }); }, [calm, wide]);
  const part = at.open === "who" || at.open === "mine" ? at.open : null; useEffect(() => { if (part) { const t = setTimeout(() => toPart(part), 60); return () => clearTimeout(t); } }, [part, toPart, s.status, r.member]);

  const answer = useCallback((id: number) => { const m = room.current.byId.get(id); if (!m) return; room.current.startReply(m); setTimeout(() => document.querySelector<HTMLElement>(".ag-strip textarea")?.focus({ preventScroll: true }), 60); }, []), hide = useCallback((id: number) => room.current.on.hide(id), []);
  const jump = useCallback((l: RoomLine) => { if (l.quote?.kind === "here") room.current.jumpTo(l.quote.id); else if (l.quote?.kind === "earlier") room.current.on.jumpEarlier(l.quote.id); }, []);
  const byId = useMemo(() => new Map(lines.map((l) => [l.id, l])), [lines]);
  const row = (l: RoomLine, o: { time?: string; quoted?: boolean; pending?: boolean; key?: string } = {}) => <Line key={o.key ?? l.id} line={l} look={l.slug ? faceOf(l) : lookOf(l.name)} names={r.names} now={!all && heard.beat?.line.id === l.id && !heard.quiet} time={o.time} quoted={o.quoted} pending={o.pending} fresh={r.enterAfter.current !== null && l.id > r.enterAfter.current} flash={r.flash === l.id} canAnswer={r.member} sure={r.confirmHide === l.id} onAnswer={answer} onHide={hide} onJump={jump} />;

  // The last lines: on the wall as many as fit, on a phone they roll.
  const front = useMemo(() => { const n = wide ? Math.max(3, Math.min(9, Math.floor((h - 500) / 62))) : 5, real = lines.filter((l) => l.who !== "room"), tail = real.slice(-n), first = exchange?.lines[0]; return first && !tail.some((l) => l.id === first.id) ? [...exchange.lines, ...tail].filter((l, i, all) => all.findIndex((x) => x.id === l.id) === i).sort((x, y) => x.id - y.id) : tail; }, [lines, exchange, wide, h]);
  // How far down the hill begins: a small phone needs more of it, one on its side can show only the first words.
  const top0 = h < 640 && !wide ? 460 : 472, flat = !wide && h < 480;
  const b = heard.beat, person = b?.line.who === "owner", last1 = front.at(-1)?.id ?? null;
  const ago = b ? agoInFull(b.line.atMs, nowMs) : "", trade = b?.line.trade ?? null;
  // Before the first word is said the page already stands where it will be said; what is too old to be played is dated.
  const quietly = exchange && !exchange.aloud ? exchange : null, first = heard.fresh ? exchange?.lines[0]?.id ?? null : null;

  return <>
    {b && !all && <Hang key={b.line.id} id={person ? null : seatId(b.line)} person={person} name={b.line.name} when={ago} again={!heard.more && exchange?.aloud ? { word: say("again"), press: heard.again } : null} coin={trade?.token ? <><Gold small href={coinHref(trade.token)}>{trade.coin ? say("seeOne", { name: trade.coin }) : say("seeCoin")}</Gold>{trade.practice && <i>{say("practice")}</i>}</> : trade?.practice ? <i>{say("practice")}</i> : null} ink={person ? "#fff1d6" : inkOf(b.line.slug ? faceOf(b.line) : lookOf(b.line.name))} words={b.words} seed={`${b.line.id}.${b.part}`} quiet={heard.quiet || asleep(seatId(b.line))} leaving={heard.leaving} small={h < 640 || w < 350} onAway={heard.next} />}
    {tagged && !all && <Tagged id={seatId(tagged)}>{tagged.mine ? <Gold onPress={() => { setTag(null); toPart("mine"); }}>{tagged.name}</Gold> : tagged.slug ? <Gold href={agentHref(tagged.slug)}>{tagged.name}</Gold> : <b>{tagged.name}</b>}<i>{tagged.words || (tagged.mine ? say("yours") : tagged.awake ? say("isAwake") : "")}</i></Tagged>}
    <OnHill label={all ? say("allTitle") : say("talk")} title={all ? say("allTitle") : say("talk")} top={all ? "full" : top0} className="ag ag-talk">
      <div ref={top} className="ag-top" onPointerDown={() => setFinger(true)} onPointerUp={() => setFinger(false)} onPointerCancel={() => setFinger(false)} onPointerLeave={() => setFinger(false)}>
        {!all && <Edge value="talk" />}
        {state.kind === "unread" ? <Mist>{state.words}</Mist> : state.kind === "refused" ? <Trouble onRetry={retry}>{state.words}</Trouble> : state.kind === "empty" ? <><Head as="h2" size="m">{state.words}</Head><p className="ag-soft">{say("emptyWhy")}</p></> : all ? <>
          <p className="ag-row ag-back"><Gold small href="/groupchat">{say("toFire")}</Gold><span>{who.words}</span></p>
          {state.kind === "old" && <p className="ag-soft">{state.words}</p>}
          <p className="ag-earlier">{s.start ? say("start") : s.loadingEarlier ? say("loading") : <>{s.earlierFailed && <>{say("earlierFailed")} </>}<Gold small onPress={r.earlier}>{say(s.earlierFailed ? "retry" : "earlier")}</Gold></>}</p>
          <ol className="ag-play ag-play-all" aria-label={say("play")}>{r.items.map((it) => { if (it.type === "day") return <li key={it.key} className="ag-day"><span>{it.label}</span></li>; const l = byId.get(it.message.id); return l ? row(l, { time: clock(l.atMs), quoted: true, key: it.key }) : it.type === "line" ? row({ id: it.message.id, atMs: it.message.at, who: "owner", slug: it.message.slug, name: it.message.name, body: it.message.body, kind: "chat", byMine: false, byReader: true, quote: null, trade: null }, { pending: true, key: it.key }) : null; })}</ol>
        </> : <>
          {state.kind === "old" && <p className="ag-soft">{state.words}</p>}
          <p className="ag-row ag-when"><Gold small onPress={() => toPart("who")}>{who.awake === 0 && who.asleep ? say("allAsleep") : who.words || say("who")}</Gold><Gold small href="/groupchat#all">{say("readAll")}</Gold></p>
          {quietly && <p className="ag-said">{nowMs - quietly.lines.at(-1)!.atMs < 86_400_000 ? quietly.words : say("lastSaid", { when: when(quietly.lines.at(-1)!.atMs, nowMs) })}</p>}
          <Roll tall={wide ? null : Math.max(46, h - Math.round((top0 / 844) * h) - 104 - 66 - (quietly ? 152 : 122))} at={b && !heard.quiet ? b.line.id : first ?? last1} label={say("lines")}>{front.map((l) => row(l))}{s.pending.map((p) => <li key={p.clientId} className="ag-l ag-l-owner"><div className="ag-l-in"><span className="ag-l-face"><OwnerMark /></span><div className="ag-l-body"><span className="ag-b">{p.body}</span> <span className="ag-time">{say("sending")}</span></div></div></li>)}</Roll>
          {heard.missed > 0 && <p className="ag-row"><span>{heard.missed === 1 ? say("missed1") : say("missed", { n: heard.missed })}</span></p>}
          <People here={who} faceOf={faceOf} />
          {r.member && r.me && <Mine me={r.me} />}
        </>}
      </div>
      {state.kind !== "none" && state.kind !== "unread" && state.kind !== "refused" && <div className="ag-foot" data-flat={flat || undefined}>{all && r.unseen > 0 && <p className="ag-fresh"><Gold onPress={r.toLatest}>{r.unseen === 1 ? say("fresh1") : say("fresh", { n: r.unseen })}</Gold></p>}<Strip room={r} onWrite={setWriting} /></div>}
    </OnHill>
  </>;
}
