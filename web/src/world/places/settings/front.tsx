"use client";
/**
 * HIS TENT. One thing fills the stage and he uses it; its word stands big behind him; below it he says in one sentence
 * how it is set, and the golden words in it change it on the spot. The other things hang from a rope: pull it, pull the
 * picture, tap a tool, or write on the rope what you look for.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useCalm, Gold, Mist, Say, Trouble, Why } from "../../kit";
import { cx } from "../../kit/touch";
import { useFrame, useOwner, useTouched } from "../../frame/frame";
import { InSky, OnHill } from "../../frame/hill";
import { useNow } from "../../frame/now";
import { useWords } from "../../words";
import type { MyLook } from "../../logic/looks";
import type { Look } from "../../look";
import { lineForKey } from "./find";
import { useWho } from "./face";
import { AskLine, Examples, Found, nowSaid, Teller, useFound } from "./field";
import { useMaybeTent, type Phase, type Tent } from "./form";
import { Keeper } from "./keeper";
import { OpenLine, useDoor } from "./line";
import { Reel } from "./reel";
import { Rope, type Tool } from "./rope";
import { lookedAway, lookUp, LYING, sinks } from "./glide";
import { scene } from "./scene";
import { Pull, SkyWords } from "./stage";
import { DOORS, hangs, isDoor, lineHref, LINES, openOf, ropeOf, ROPES, thingHref, THINGS, type LineId, type RopeId, type ThingId } from "./table";
import { first, lookWords, type First } from "./tell";
import { Thing } from "./thing";
import { HOME } from "../home/words";
import { hasLine } from "./has";
import { useStops } from "./stops";
import { StillThere } from "./things/me";
import { SETTINGS, type Word } from "./words";

/** What the present build offers beside the ordinary wallet. */
export const useOffered = () => useFrame().offered;

/** How high the hill stands, in a high window and in the two low ones: his first sentence is to be seen whole, and he as well. */
const RESTS = [480, 444, 415] as const, restOf = (h: number, low: 0 | 1 | 2) => (low === 1 ? /* two lines of what he says are seen over the row of places */ Math.min(RESTS[1], ((h - 316) * 844) / h) : RESTS[low]);

export function Front({ phase, look, mine }: { phase: Phase; look: Look | null; mine: MyLook }) {
  const say = useWords("settings", SETTINGS), f = useFrame(), { here, world, go, wide, w, h, wall } = f, { setChatDraft } = useOwner(), tent = useMaybeTent(), calm = useCalm(), offered = useOffered(), perps = offered.perps, solana = !!offered.solana;
  // Perps hangs on the rope where it is offered. Where it no longer is, whoever comes for it by its address finds it all the same: new trades can always be switched off.
  const at = openOf(here.open), came = useRef(false); if (at.thing === "perps") came.current = true;
  const offers = (id: ThingId) => (id === "perps" ? perps || came.current : id === "solana" ? solana : true), thing = offers(at.thing) ? at.thing : "me", rope = ropeOf(thing), other: RopeId = rope === "front" ? "experts" : "front";
  const things = useMemo(() => hangs(rope, offers), [rope, perps, came.current, solana]), index = things.indexOf(thing), names = useMemo(() => things.map((id) => say(`${id}_sky` as Word)), [things, say]);
  // Each rope is a ring of its own. Whoever goes back stands before what they had left.
  const ring = `${rope}${things.length}`, made = useRef<{ ring: string; reel: Reel } | null>(null); if (made.current?.ring !== ring) made.current = { ring, reel: new Reel(things.length, index) }; const { reel } = made.current; reel.calm = calm;
  const before = useRef<ThingId>("me"); if (rope === "front") before.current = thing; const over = thingHref(rope === "front" ? DOORS.experts.to : before.current);
  const [text, setText] = useState(""), [writes, setWrites] = useState(false), [paper, setPaper] = useState({ on: false, only: false }), input = useRef<HTMLInputElement>(null);

  // The rope and the address say the same: a pull ends in an address, an address pulls the rope.
  const now = useRef({ index, things, over, locked: f.locked }); now.current = { index, things, over, locked: f.locked };
  const goTo = useCallback((i: number) => { const id = now.current.things[i]; if (!id || isDoor(id)) return; world.go("settings", THINGS[id].spot); scene(world, { front: THINGS[id].spot }); }, [world]);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    reel.onStop = (i) => {
      goTo(i); clearTimeout(t); const id = now.current.things[i]; if (!id || i === now.current.index) return; if (!isDoor(id)) { go(thingHref(id), { replace: true }); return; }
      // The tool that leads over comes to the middle, and then its rope comes down. That is a step of its own: Back undoes it.
      t = setTimeout(() => { if (reel.isHeld || reel.to !== i) return; if (now.current.locked) reel.go(now.current.index); else go(now.current.over); }, reel.calm ? 0 : 240);
    }; return () => { reel.onStop = () => {}; clearTimeout(t); };
  }, [reel, go, goTo]);
  // While a finger still pulls, he already goes to what comes to the front, as soon as it stays there for a moment.
  useEffect(() => { let at = reel.to, t: ReturnType<typeof setTimeout> | undefined; const off = reel.hear((x) => { const i = reel.isHeld ? reel.round(x) : reel.to; if (i === at) return; at = i; clearTimeout(t); if (reel.isHeld) t = setTimeout(() => goTo(i), 90); }); return () => { off(); clearTimeout(t); }; }, [reel, goTo]);
  useEffect(() => { if (reel.to !== index && !reel.isHeld) reel.go(index); }, [index, reel]); useEffect(() => () => reel.end(), [reel]);
  // His sentence is about the thing in front: while a finger pulls that away, the sentence steps back.
  const room = useRef<HTMLDivElement>(null); useEffect(() => reel.hear((x) => { const e = room.current; if (e) e.style.opacity = reel.isHeld ? String(Math.max(0.18, 1 - Math.abs(reel.off(now.current.index, x)) * 1.5)) : ""; }), [reel]);
  const spot = THINGS[thing].spot; useEffect(() => { world.go("settings", spot); }, [world, spot]);

  // The gate knows both locks only when both were read.
  const locks = useMemo<[boolean | null, boolean | null]>(() => (tent ? [tent.f.saved.liveTradingEnabled === true, tent.f.theirs] : [null, null]), [tent?.f.saved.liveTradingEnabled, tent?.f.theirs]); useEffect(() => { scene(world, { front: spot }); }, [world, spot]);
  // Whoever drew the bow far down the page is brought up first, and then sees the locks spring.
  useEffect(() => { const first = wide ? 0 : lookedAway(); if (!first) { scene(world, { locks }); return; } const t = setTimeout(() => scene(world, { locks }), first); return () => clearTimeout(t); }, [world, wide, locks]);
  // Another thing comes to the front: the whole picture comes back with it, unless one of its lines lies open and brings itself into sight.
  const quiet = useRef(calm), seen = useRef(thing); quiet.current = calm; useEffect(() => sinks(() => quiet.current, wide), [wide]); useEffect(() => { const was = seen.current; if (was === thing) return; seen.current = thing; const own = things.filter((id) => !isDoor(id)), it = say("thing", { name: say(`${thing}Short` as Word), n: own.indexOf(thing) + 1, all: own.length }); f.tell(ropeOf(was) === rope ? it : `${say(rope)}. ${it}`); if (!at.line) lookUp(quiet.current); }, [thing, at.line]);

  // ── looking for something ─────────────────────────────────────────────────
  const has = useCallback((id: LineId) => hasLine(id, { hosted: tent?.f.hosted ?? true, fomo: tent?.form.fomoOn === true, fleetOnly: tent?.form.fomoFleetOnly === true, perps, solana, phase: phase.kind }), [tent?.f.hosted, tent?.form.fomoOn, tent?.form.fomoFleetOnly, perps, solana, phase.kind]);
  const { hits, so } = useFound(text, say, has, tent), asks = text.trim() !== "" || paper.on, found = useMemo(() => (text.trim() ? new Set<string>(hits.flatMap((e) => (e.thing ? [ropeOf(e.thing) === rope ? e.thing : other] : []))) : null), [hits, text, rope]);
  const away = () => { setText(""); input.current?.blur(); }, open1 = () => { const e = hits[0]; if (paper.on) { document.querySelector<HTMLElement>(".s-paper button")?.focus(); return; } if (e) { away(); go(e.href); } };
  useEffect(() => { if (at.ask) input.current?.focus(); }, [at.ask]); useEffect(() => { if (at.line) setText(""); }, [at.line]);
  const [left, setLeft] = useState<{ say: string; by: ThingId } | null>(null), took = (keys: string[], out: string | null) => { setText(""); input.current?.blur(); const id = keys.map(lineForKey).find((x): x is LineId => !!x), to = id ? LINES[id].thing : thing; setLeft(out ? { say: out, by: to } : null); if (id) go(thingHref(to), { replace: true }); };

  // Arrows walk from thing to thing, "/" writes, Esc puts away what lies open.
  const keys = useRef({ asks, line: at.line }); keys.current = { asks, line: at.line };
  useEffect(() => { const on = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return; const el = e.target as HTMLElement | null, writing = !!el?.closest("input,textarea,select,[contenteditable]"), k = keys.current;
    if (e.key === "Escape") { if (k.asks || writing) { if (writing && el !== input.current) return; e.preventDefault(); setText(""); input.current?.blur(); } else if (k.line) { e.preventDefault(); document.dispatchEvent(new Event("s-shut")); } return; }
    if (writing || f.locked) return; if (e.key === "/") { e.preventDefault(); input.current?.focus(); return; }
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!by || el?.closest('[role="radio"],[role="radiogroup"],[role="slider"],[role="dialog"]')) return; e.preventDefault(); reel.step(by);
  }; window.addEventListener("keydown", on, true); return () => window.removeEventListener("keydown", on, true); }, [reel, f.locked]);

  // He is touched: the thing he stands at opens. A lock, an arrow, a bell have their own way.
  const width = wide ? Math.min(640, wall - 84) : h < 480 ? Math.min(900, w) - 270 : Math.min(640, w), one: First | null = tent ? first(thing, tent.f, say) : thing === "me" && look ? { word: "me_only", golds: { look: { text: lookWords(look, say), line: "look", href: "/wardrobe" } } } : null; useTouched((id) => { if (!id) return false; if (id === "me") { go("/wardrobe"); return true; } const head = thing === "much" ? Object.values(one?.golds ?? {})[0]?.line : THINGS[thing].head[0]; if (!head) return false; if (thing === "me" || thing === "perps" || thing === "solana") return false; go(lineHref(head)); return true; });
  const waits = new Set(tent?.changes.flatMap((c) => { const l = lineForKey(c.key); return l ? [LINES[l].thing] : []; })), out = phase.kind === "out";
  const tools: Tool[] = things.map((id) => ({ id, name: say(`${id}Short` as Word), ...(isDoor(id) ? { art: DOORS[id].art, href: over, marked: (ROPES[id] as readonly ThingId[]).some((x) => waits.has(x)), shut: out && id === "experts" } : { art: THINGS[id].art, href: thingHref(id), marked: waits.has(id), shut: out && id !== "me" && id !== "bell" && id !== "account" }) }));
  const lies = !wide && h < 480, top = asks || writes ? ("full" as const) : lies ? LYING(h) : restOf(h, f.low);
  const pull = Math.max(180, (w - wall) * 0.58), who = useWho(phase);
  return <OpenLine value={at.line}>
    <InSky className={cx("s-insky", spot === "" && "s-before", !wide && (asks || writes) && "s-hush")}><SkyWords key={ring} reel={reel} names={names} /></InSky>
    {f.locked ? null : <Pull onGrab={() => reel.grab()} onDrag={(dx, t) => reel.drag(dx / pull, t)} onDrop={() => reel.drop(1)} onTap={(p) => { if (p < 0.16) reel.step(-1); else if (p > 0.84) reel.step(1); }} />}
    <OnHill label={say("title")} title={say(`${thing}Short` as Word)} top={top} className="s">
      <Rope id={ring} reel={reel} tools={tools} now={thing} width={width} tight={writes || !!text} dim={found} label={say("bar")}><AskLine text={text} setText={setText} say={say} onOpen={open1} onFocus={setWrites} inputRef={input} /></Rope>
      {tent && <Teller text={text} onPaper={(on, only) => setPaper((p) => (p.on === on && p.only === only ? p : { on, only }))} took={took} away={away} />}
      {asks || writes ? <div className="s-found">{text.trim() ? paper.on ? null : hits.length ? <Found hits={hits} so={so} say={say} now={(id) => nowSaid(id, tent)} /> : <><Say as="p" size="s">{say("nothing")}</Say><p className="s-none"><Gold href="/chat" onPress={() => setChatDraft(text.trim())}>{say("nothingAsk")}</Gold></p><Examples say={say} pick={setText} /></> : paper.on ? null : <Examples say={say} pick={(t) => { setText(t); input.current?.focus(); }} />}</div>
        : <Room key={thing} hold={room} thing={thing} phase={phase} tent={tent} one={one} perps={perps} solana={solana} left={left?.by === thing ? left.say : null} next={thing === "me" ? <StillThere who={who} mine={mine} say={say} /> : null} />}
    </OnHill>
    {tent && <Keeper />}
  </OpenLine>;
}

/** What he says about the thing in front of him, and what follows below it. */
function Room({ hold, thing, phase, tent, one, perps, solana, left, next: first1 }: { hold: RefObject<HTMLDivElement | null>; thing: ThingId; phase: Phase; tent: Tent | null; one: First | null; perps: boolean; solana: boolean; /** What the server did not take of the last change, in its own words. */ left: string | null; /** A question that waits for an answer: it comes right after his first sentence. */ next: ReactNode }) {
  const say = useWords("settings", SETTINGS), home = useWords("home", HOME), door = useDoor(), stops = useStops(thing, tent), { s } = useNow(), { stoppedAgent, account } = useOwner(), free = thing === "me" || thing === "bell" || thing === "account";
  const shut = useRef(door.shut); shut.current = door.shut; useEffect(() => { const on = () => shut.current(); document.addEventListener("s-shut", on); return () => document.removeEventListener("s-shut", on); }, []);
  let body: ReactNode;
  if (phase.kind === "reading" && (!free || (thing === "me" && !one))) body = <Mist>{say("reading")}</Mist>;
  else if (phase.kind === "out" && thing === "me") body = <><Say as="h1" size="l">{say.with("me_out", { v: <Gold href="/wardrobe">{say("me_outV")}</Gold>, connect: <Gold href="/create">{say("outConnect")}</Gold> })}</Say>{first1}</>;
  else if (phase.kind === "unread" && !free && /* its rules are read by themselves */ thing !== "perps") body = <Trouble onRetry={phase.retry} retry={say("again")}>{say("unread")}</Trouble>;
  else if (phase.kind === "out" && !free) body = <><Say as="h1" size="l">{say.with("outH", { v: <Gold href="/create">{say("outConnect")}</Gold> })}</Say><Why>{say("outWhy")}</Why></>;
  else {
    const why = !tent || thing === "bell" || thing === "account" ? null : stoppedAgent ? <>{say("stoppedWhy")} <Gold small href="/home">{home("start")}</Gold></> : s.kind === "silent" ? say("silentWhy") : account && account.status.exists === false && thing !== "me" ? say.with("noneWhy", { v: <Gold small href="/create">{say("noneMeet")}</Gold> }) : stops;
    body = <Thing id={thing} tent={tent} one={one} why={why} next={first1} perps={perps} solana={solana} />;
  }
  return <div className="s-room" ref={hold}>{body}{left && <p className="s-means s-guard" role="alert">{left}</p>}</div>;
}
