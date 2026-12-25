"use client";
/**
 * THE SHORT TOUR. A sheet of night is laid over the evening, with a hole torn in it round the thing that is spoken of, and
 * a chalk line leads from the words to it. Eight things at most, each by the name it carries on the page; what is not on
 * the page is left out. It never begins by itself, nothing under the sheet can be touched by accident, and one touch or
 * Escape takes it away. How far somebody came is remembered by `useTour`, on this browser and with their account.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { visibleTourTarget } from "@/terminal/tour-layout";
import { useFrame, useOwner } from "../../frame/frame";
import { useQuiet } from "../../frame/show";
import { onBeat } from "../../frame/tools";
import { Gold, Plate, Say } from "../../kit";
import { Bounce, dice, f1 } from "../../kit/hand";
import { useTour } from "../../logic/useTour";
import { useWords } from "../../words";
import { LYING } from "./front";
import { goOnAfterReload } from "./tour-call";
import { TongueList, TongueWord } from "./tongues";
import { FIRST } from "./words";

export type StopId = "number" | "sentence" | "talk" | "stop" | "lantern" | "market" | "agents" | "money";
type Key = keyof typeof FIRST;
/** In the order they are told. `on` is how each is found on the page, `mine` what their own agent says of it, `any` what is said to somebody who has none. */
export const STOPS: readonly { id: StopId; on: readonly string[]; mine: readonly [Key, Key]; any: readonly [Key, Key] }[] = [
  { id: "number", on: ['[data-tour="number"]', ".home-sky .mw-big"], mine: ["tNumber", "tNumberWhy"], any: ["tNumber", "tNumberWhy"] },
  { id: "sentence", on: ['[data-tour="sentence"]', ".home-said"], mine: ["tSentence", "tSentenceWhy"], any: ["tAnySentence", "tAnySentenceWhy"] },
  { id: "talk", on: ['[data-tour="talk"]', ".t-mid"], mine: ["tTalk", "tTalkWhy"], any: ["tAnyTalk", "tAnyTalkWhy"] },
  { id: "stop", on: ['[data-tour="stop"]'], mine: ["tStop", "tStopWhy"], any: ["tStop", "tStopWhy"] },
  { id: "lantern", on: ['[data-tour="lantern"]'], mine: ["tLantern", "tLanternWhy"], any: ["tLantern", "tLanternWhy"] },
  { id: "market", on: ['[data-tour="market"]'], mine: ["tMarket", "tMarketWhy"], any: ["tMarket", "tAnyMarketWhy"] },
  { id: "agents", on: ['[data-tour="agents"]'], mine: ["tAgents", "tAgentsWhy"], any: ["tAnyAgents", "tAgentsWhy"] },
  { id: "money", on: ['[data-tour="money"]'], mine: ["tMoney", "tMoneyWhy"], any: ["tMoney", "tAnyMoneyWhy"] },
];
const numberOf = (id: StopId) => STOPS.findIndex((s) => s.id === id), nothing = () => {};
const whole = () => ({ top: 0, left: 0, width: window.innerWidth, height: window.innerHeight });
/** Where a thing is on the page now, with everything that is drawn of it: a rope hangs out of its button, and the quill leans on the horn. */
function spotOf(id: StopId) {
  const on = STOPS[numberOf(id)]!.on, r = visibleTourTarget([...on], whole()); if (!r) return null;
  // Where a page is so small that its first words fill half of it, the board alone is shown.
  if (r.height > window.innerHeight * (window.innerHeight < LYING ? 0.24 : 0.42)) { const b = visibleTourTarget(on.map((s) => `${s} .mw-plate`), whole()); if (b) return b; }
  let left = r.left, top = r.top, right = r.left + r.width, bottom = r.top + r.height; const it = on.map((s) => document.querySelector(s)).find(Boolean);
  if (id !== "sentence" && id !== "number") for (const e of it?.querySelectorAll("svg, .fcord-sign, .t-mid-w") ?? []) { const b = e.getBoundingClientRect(); if (!b.width || !b.height || b.width > 260 || b.height > 200) continue; left = Math.min(left, b.left); right = Math.max(right, b.right); top = Math.min(top, b.top); bottom = Math.max(bottom, b.bottom); }
  return { left, top, width: right - left, height: bottom - top };
}
const thereNow = () => STOPS.filter((s) => spotOf(s.id)).map((s) => s.id);

/** A hole torn by hand round (x, y): nearly round for a small thing, with corners for a line of words. `out` is how far the white of the paper shows round it, never twice the same. */
export function torn(x: number, y: number, w: number, h: number, out = 0): string {
  const n = 24, e = 2 / (2.15 + Math.min(4.6, Math.abs(Math.log(Math.max(1, w) / Math.max(1, h))) * 2.2 + (w * h) / 52000)), P: [number, number][] = [];
  for (let i = 0; i < n; i++) { const a = ((i + (dice(5, i) - 0.5) * 0.4) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = 1 - dice(5, i + 60) * 0.045, o = out * (0.6 + dice(5, i + 120) * 0.8); P.push([x + Math.sign(c) * Math.abs(c) ** e * ((w / 2) * r + o), y + Math.sign(s) * Math.abs(s) ** e * ((h / 2) * r + o)]); }
  const at = (i: number) => P[(i + n) % n]!; let d = `M${f1(P[0]![0])} ${f1(P[0]![1])}`;
  for (let i = 0; i < n; i++) { const [a, b, c, z] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; d += `C${f1(b[0] + (c[0] - a[0]) / 6)} ${f1(b[1] + (c[1] - a[1]) / 6)} ${f1(c[0] - (z[0] - b[0]) / 6)} ${f1(c[1] - (z[1] - b[1]) / 6)} ${f1(c[0])} ${f1(c[1])}`; }
  return `${d}Z`;
}

const GAP = 54, EDGE = 14;
type Box = { x: number; y: number; w: number; h: number };
/** Where the words stand: over or under the hole, where there is room for them, as near to it as the chalk line allows. A phone on its side has that room beside it. */
export function wordsAt(hole: Box | null, words: { w: number; h: number }, win: { w: number; h: number }): { x: number; y: number; from: "over" | "under" | "left" | "right" | null } {
  const left = (x: number) => Math.round(Math.max(EDGE, Math.min(x - words.w / 2, win.w - EDGE - words.w))); if (!hole) return { x: left(win.w / 2), y: Math.round(Math.max(EDGE, (win.h - words.h) / 2)), from: null };
  const over = hole.y - hole.h / 2 - EDGE, under = win.h - (hole.y + hole.h / 2) - EDGE, up = over >= words.h + GAP && (hole.y > win.h * 0.42 || under < words.h + GAP) ? true : under >= words.h + GAP ? false : over > under;
  const before = hole.x - hole.w / 2 - EDGE, after = win.w - (hole.x + hole.w / 2) - EDGE, wide = words.w + GAP;
  if (Math.max(over, under) < words.h + EDGE && Math.max(before, after) >= wide) return { x: Math.round(before >= after ? hole.x - hole.w / 2 - wide : hole.x + hole.w / 2 + GAP), y: Math.round(Math.max(EDGE, Math.min(win.h - EDGE - words.h, hole.y - words.h / 2))), from: before >= after ? "left" : "right" };
  const y = up ? Math.max(EDGE, hole.y - hole.h / 2 - GAP - words.h) : Math.min(win.h - EDGE - words.h, hole.y + hole.h / 2 + GAP);
  return { x: left(win.w < 900 ? win.w / 2 : hole.x), y: Math.round(y), from: up ? "over" : "under" };
}

/** The chalk line with its point, from `a` to `b` on the way it goes and from `m` to `n` across it. What is too near or too far has none. */
function chalked(a: number, b: number, m: number, n: number, sideways: boolean): string {
  const p = (u: number, v: number) => (sideways ? `${f1(u)} ${f1(v)}` : `${f1(v)} ${f1(u)}`), way = b - a, bend = (n > m ? 1 : -1) * 16, tip = Math.sign(way) * 9; if (Math.abs(way) <= 12 || Math.abs(way) >= 220) return "";
  return `M${p(a, m)}C${p(a + way * 0.45, m - bend)} ${p(a + way * 0.6, n + bend)} ${p(b, n)}L${p(b - tip * 0.9, n - 8.5)}L${p(b, n)}L${p(b - tip * 1.15, n + 7)}`;
}

export default function Tour({ onEnd }: { onEnd: () => void }): ReactNode {
  const say = useWords("first", FIRST), { calm, wide, h } = useFrame(), { account, stoppedAgent, mine } = useOwner(), tenant = account?.session.address?.toLowerCase() ?? null, own = !!mine || !!stoppedAgent || !!account?.status.exists, lies = h < (wide ? 560 : LYING), tight = lies || (!wide && h < 620);
  const t = useTour({ tenant, autoStart: false, onScreen: nothing, onQuestion: nothing }), open = t.phase === "open", [there, setThere] = useState<StopId[]>([]), [going, setGoing] = useState(false), [tongues, setTongues] = useState(false), list = t.topicsOpen || tongues;
  useQuiet(true, "tour");

  // Somebody asked for it. Where they broke off is where it goes on; otherwise it begins at the beginning, at the top of the page.
  const began = useRef(false);
  useEffect(() => { if (t.phase === "nothing" || began.current) return; began.current = true; document.querySelector(".fhill")?.scrollTo({ top: 0 }); if (t.phase === "closed" || t.track === "all") t.replay(); }, [t.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const wasOpen = useRef(false); useEffect(() => { if (open) { wasOpen.current = true; return; } if (!wasOpen.current) return; setGoing(true); const id = setTimeout(onEnd, calm ? 160 : 420); return () => clearTimeout(id); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── which of the eight ──
  const id = STOPS[Math.min(t.position, STOPS.length - 1)]!.id, i = there.indexOf(id), first = i <= 0, last = i === there.length - 1, go = (to: StopId) => t.goto(numberOf(to));
  const shut = () => { if (t.topicsOpen) t.toggleTopics(); setTongues(false); }, on = () => { if (list) shut(); else if (last) t.finish(); else if (i >= 0) go(there[i + 1]!); }, back = () => { if (list) shut(); else if (i > 0) go(there[i - 1]!); };
  // What is not on the page is not spoken of.
  useEffect(() => { if (open && there.length && i < 0) go(there.find((x) => numberOf(x) > numberOf(id)) ?? there[0]!); }, [open, there, i]); // eslint-disable-line react-hooks/exhaustive-deps
  const empty = open && !there.length; useEffect(() => { if (!empty) return; const wait = setTimeout(() => t.finish(), 2500); return () => clearTimeout(wait); }, [empty]); // eslint-disable-line react-hooks/exhaustive-deps

  // What was pressed may be gone with the words it stood in. The hand of a keyboard stays inside all the same.
  useEffect(() => { const root = t.rootRef.current; if (open && root && !root.contains(document.activeElement)) root.focus({ preventScroll: true }); }, [open, id, list]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── its keys: the page's own keys sleep while the sheet lies over it ──
  const now = useRef({ on, back }); now.current = { on, back };
  useEffect(() => { if (!open) return; const key = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || e.altKey) return; const to = e.key === "ArrowRight" ? "on" : e.key === "ArrowLeft" ? "back" : null; if (to) { e.preventDefault(); e.stopPropagation(); now.current[to](); } else if (e.key.length === 1 && e.key !== " ") e.stopPropagation(); }; window.addEventListener("keydown", key, true); return () => window.removeEventListener("keydown", key, true); }, [open]);

  // ── the sheet, the hole and the line ──
  const night = useRef<SVGPathElement>(null), paper = useRef<SVGPathElement>(null), ink = useRef<SVGPathElement>(null), chalk = useRef<SVGPathElement>(null), words = useRef<HTMLDivElement>(null);
  const it = useRef<{ x: Bounce; y: Bounce; w: Bounce; h: Bounce } | null>(null), told = useRef({ id, list, going, calm, there }); told.current = { id, list, going, calm, there };
  const paint = useCallback((dt: number) => {
    const s = told.current, box = words.current, win = { w: window.innerWidth, h: window.innerHeight }; if (!box || !night.current) return;
    const b = (it.current ??= { x: new Bounce(win.w / 2, win.w / 2, 13, 0.82), y: new Bounce(win.h / 2, win.h / 2, 13, 0.82), w: new Bounce(win.w * 1.7, win.w * 1.7, 13, 0.82), h: new Bounce(win.h * 1.7, win.h * 1.7, 13, 0.82) }), all = [b.x, b.y, b.w, b.h];
    const r = s.going || s.list ? null : spotOf(s.id), hole: Box | null = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: Math.max(88, r.width + (r.width > 240 ? (win.w >= 900 ? 56 : 31) : 24)), h: Math.max(76, r.height + (r.width > 240 && r.height < 130 && win.w < 900 ? 12 : 22)) } : null;
    if (s.going) { b.x.to = win.w / 2; b.y.to = win.h / 2; b.w.to = win.w * 1.8; b.h.to = win.h * 1.8; } else if (hole) { b.x.to = hole.x; b.y.to = hole.y; b.w.to = hole.w; b.h.to = hole.h; } else b.w.to = b.h.to = 0;
    for (const x of all) { if (s.calm) x.jump(); else x.step(Math.min(dt, 0.05)); }
    const W = Math.max(0, b.w.x), H = Math.max(0, b.h.x), seen = W > 6 && H > 6, inner = seen ? torn(b.x.x, b.y.x, W, H) : "";
    night.current.setAttribute("d", `M0 0H${win.w}V${win.h}H0Z${inner}`); paper.current?.setAttribute("d", seen ? inner + torn(b.x.x, b.y.x, W, H, 7) : ""); ink.current?.setAttribute("d", inner);
    const at = wordsAt(hole, { w: box.offsetWidth, h: box.offsetHeight }, win), put = `translate(${at.x}px,${at.y}px)`; if (box.style.transform !== put) box.style.transform = put;
    // The line is drawn when the hole has arrived, from the words to its edge.
    const line = chalk.current, calmDown = all.every((x) => Math.abs(x.to - x.x) < 3); if (!line) return; if (!hole || !calmDown) { line.removeAttribute("data-on"); return; }
    const beside = at.from === "left" || at.from === "right", near = at.from === "over" || at.from === "left", size = { w: box.offsetWidth, h: box.offsetHeight }, d = beside
      ? chalked(near ? at.x + size.w + 4 : at.x - 6, hole.x + (hole.w / 2 + 11) * (near ? -1 : 1), Math.max(at.y + 30, Math.min(hole.y + 26, at.y + size.h - 30)), hole.y, true)
      : chalked(near ? at.y + size.h + 4 : at.y - 6, hole.y + (hole.h / 2 + 11) * (near ? -1 : 1), Math.max(at.x + 40, Math.min(hole.x + (hole.x > win.w / 2 ? -34 : 34), at.x + size.w - 40)), hole.x + (win.w / 2 - hole.x) * 0.06, false);
    if (line.getAttribute("d") !== d) line.setAttribute("d", d); line.setAttribute("data-on", "");
  }, []);
  useEffect(() => { let since = 1; return onBeat((dt) => { since += dt; if (since > 0.25 && !told.current.going) { since = 0; const now = thereNow(); if (now.join() !== told.current.there.join()) setThere(now); } paint(dt); }); }, [paint]);

  if (t.phase === "nothing" || (!open && !going)) return null;
  const [head, why] = id === "stop" && stoppedAgent && !mine ? (["tStopped", "tStoppedWhy"] as const) : STOPS[numberOf(id)]![own ? "mine" : "any"], quill = own && id === "talk" && !document.querySelector(".t-mid[data-horn]");
  return <div ref={t.rootRef} className="fi-t" role="dialog" aria-modal="true" aria-label={say("tLabel")} tabIndex={-1} data-going={going || undefined} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) on(); }}>
    <svg className="fi-t-night" aria-hidden="true" onClick={on}><path ref={night} fillRule="evenodd" className="fi-t-sheet" /><path ref={paper} fillRule="evenodd" fill="#fff6e6" /><path ref={ink} fill="none" stroke="#120f12" strokeWidth={2.6} /><path ref={chalk} className="fi-t-chalk" pathLength={1} /></svg>
    <div ref={words} className="fi-t-words" hidden={!there.length || undefined}>
      {tongues ? <div className="fi-t-in" key="tongues"><Say as="h2" size="m">{say("vTongue")}</Say><TongueList before={goOnAfterReload} /></div>
        : t.topicsOpen ? <div className="fi-t-in" key="topics"><Say as="h2" size="m">{say("tTopicsHead")}</Say><div className="fi-t-list">{there.map((x) => <Gold key={x} current={x === id} onPress={() => { go(x); t.toggleTopics(); }}>{say(STOPS[numberOf(x)]![own ? "mine" : "any"][0])}</Gold>)}</div></div>
        : <><div className="fi-t-in" key={id} aria-live="polite"><Say as="h2" size="l">{say(quill ? "tWrite" : head)}</Say><p>{say(quill ? "tWriteWhy" : why)}{id === "sentence" && own && !tight ? ` ${say(wide ? "tBeforeKeys" : "tBefore")}` : null}</p></div>
          <p className="fi-t-stars" role="img" aria-label={say("tOf", { n: i + 1, all: there.length })}>{there.map((x, n) => <Star key={x} state={n < i ? "seen" : n === i ? "now" : "come"} />)}</p>
          <div className="fi-t-do"><span data-off={first ? "" : undefined}><Gold small onPress={back}>{say("vBack")}</Gold></span><Plate small onPress={on}>{say(last ? "tDone" : "nNext")}</Plate><span data-off={last ? "" : undefined}><Gold small onPress={t.finish} label={say("tSkipLabel")}>{say("tSkip")}</Gold></span></div></>}
      {list ? <div className="fi-t-more"><Gold small onPress={shut}>{say("tTopicsShut")}</Gold></div> : tight && (lies || !first) ? null : <div className="fi-t-more"><Gold small onPress={t.toggleTopics}>{say("tTopics")}</Gold>{first ? <TongueWord onPress={() => setTongues(true)} /> : null}</div>}
    </div>
  </div>;
}

/** One lights up for every thing that was shown. */
const Star = ({ state }: { state: "seen" | "now" | "come" }) => <svg viewBox="-10 -10 20 20" data-state={state} focusable="false" aria-hidden="true"><path d="M0-8.4C1-2.8 2.8-1 8.4 0C2.8 1 1 2.8 0 8.4C-1 2.8-2.8 1-8.4 0C-2.8-1-1-2.8 0-8.4Z" /></svg>;
