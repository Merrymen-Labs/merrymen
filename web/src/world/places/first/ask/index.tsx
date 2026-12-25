"use client";
/**
 * ASK THEM YOURSELF. Whoever is about to be yours stands there. What you want to know flies up to them on a slip of paper,
 * or you write it, or you say it; they answer in a sentence or two, show it with their hands, and there is always
 * something to ask next. Nothing here needs a sign-in, a server or a language model, and nothing can be started from it.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame } from "../../../frame/frame";
import { usePose } from "../../../frame/him";
import { InSky, OnHill } from "../../../frame/hill";
import { HornArt } from "../../../frame/row";
import { Bubble, Fold, Gold, Plate, Quill, Say } from "../../../kit";
import { Touch } from "../../../kit/touch";
import { useWords } from "../../../words";
import { LINE, onWriting } from "../../home/talk/arrive";
import { Beside } from "../beside";
import { LYING, useFront } from "../front";
import type { Opening } from "../others";
import { short } from "../short";
import { useOnce, type Drawn } from "../stand";
import { askHref, askOf } from "./address";
import { answerOf, BOOK, GROUPS, nextOf, pageOf, questionOf, type Does, type Id, type Step } from "./book";
import { useEar } from "./ear";
import { find, leaning } from "./find";
import { Slip } from "./slip";
import { ASK } from "./words";

/** What somebody asked in their own words. It stays on this page and never goes into the address. */
type Own = { words: string; id: Id | null; close: Id[] };
const LONGEST = 160, HELP = BOOK.help.go!;

export default function Ask({ opening, step, drawn, seed, onGoOn }: { opening: Opening | null; step: Step; drawn: Drawn; /** Whose voice. */ seed: string | number; onGoOn: () => void }): ReactNode {
  const say = useWords("ask", ASK), { here, go, wide, low, w, h, world, calm } = useFrame(), [own, setOwn] = useState<Own | null>(null), [turn, setTurn] = useState(0), [text, setText] = useState(""), [all, setAll] = useState(false), asked = useRef(new Set<Id>());
  const none = !!own && own.id === null, id = none ? null : pageOf(askOf(here.open)), { a, b } = none ? ({ a: "aNone", b: "bNone" } as const) : answerOf(id, opening), words = say(a);
  useEffect(() => { if (id) asked.current.add(id); }, [id]);

  // ── what one could ask next ── While somebody writes, what they seem to mean lies there already.
  const most = wide ? 4 : low ? 2 : 3, after = useMemo(() => { const close = own ? own.close.filter((x) => x !== id) : []; return [...new Set([...close, ...nextOf(id, step, asked.current, most)])].slice(0, most); }, [id, own, step, most]);
  const meant = useMemo(() => leaning(text, most), [text, most]), slips = meant.length ? meant : after;
  // Whoever came by the quill in the row has the caret here at once; nobody else gets a keyboard.
  useEffect(() => onWriting(), []);

  // ── they answer ──
  const does: Does = none ? { pose: "shrug" } : id === "start" && opening !== "trade" ? { pose: "gate" } : id ? BOOK[id].does : { act: "hello" };
  usePose("pose" in does ? does.pose : "talk");
  useOnce(`${turn}:${a}`, drawn, () => { if ("act" in does) void world.act({ key: `ask:${a}:${Date.now()}`, kind: does.act, by: does.by, replay: true, coin: { tag: "?", seed: a }, line: words, at: Date.now() }); else { world.skip(); world.say("me", words); } });
  useEffect(() => () => { world.skip(); world.say("me", null); }, [world]);

  // ── three ways to ask ──
  const again = () => { setTurn((n) => n + 1); setText(""); setAll(false); }, ask = (x: Id) => { again(); setOwn(null); go(askHref(x), { replace: true }); };
  const write = (raw: string) => { const q = raw.trim(); if (!q) return; const f = find(q); again(); setOwn({ words: q, id: f.id, close: f.close }); go(askHref(f.id), { replace: true }); if (!wide) (document.activeElement as HTMLElement | null)?.blur?.(); };
  const ear = useEar((heard, last) => { if (last) write(heard); else setText(heard); });

  // ── where it all stands ──
  const flat = !wide && (low === 2 || w < 340 || h < LYING), beside = !wide && !flat && low === 1, { ref, top } = useFront(0, 8), question = none ? `“${short(own!.words, 60)}”` : say(id ? questionOf(id) : "head");
  // A new answer begins at the top, and whoever came with the keyboard is not left where a slip has just gone.
  const first = useRef(true), list = useRef<HTMLElement>(null); useEffect(() => { if (all) list.current?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" }); }, [all, calm]); useEffect(() => { if (first.current) { first.current = false; return; } ref.current?.closest(".fhill")?.scrollTo({ top: 0 }); if (!document.activeElement || document.activeElement === document.body) ref.current?.focus({ preventScroll: true }); }, [turn, ref]);
  const bubble = <Bubble tail={beside ? "right" : "down"} at={beside ? 30 : undefined} seed={seed} silent small={beside}>{words}</Bubble>, link = none ? HELP : id ? BOOK[id].go : null;
  return <>
    {wide ? <Beside id={`${turn}:${a}`} seed={seed}>{words}</Beside> : flat ? null : <InSky className={beside ? "fi-sky fi-sky-left fi-sky-ask" : "fi-sky fi-sky-ask"}><h1 className="fi-asked" key={question}>{question}</h1><div className="fi-answer" key={`${turn}:${a}`}>{bubble}</div></InSky>}
    <OnHill label={say("label")} title="" top={top} className="fi fi-asks">
      <div ref={ref} tabIndex={-1} className="fi-front fi-mid fi-ask-page" data-flat={flat ? "" : undefined}>
        <p className="mw-sr" role="status">{`${question} ${words} ${say(b)}`}</p>
        {wide || flat ? <Say as="h1" size={wide ? "l" : "m"}>{question}</Say> : null}{flat ? <p className="fi-said">{words}</p> : null}
        <p className="fi-more-of-it"><span>{say(b)}{link ? <> <Gold href={link.href}>{say(link.word)}</Gold></> : null}</span></p>
        {none && own!.close.length ? <p className="fi-near">{say("near")}</p> : null}
        <div className="fi-slips" key={`${turn}:${id}`}>{slips.map((x, i) => <Slip key={x} at={i} onPress={() => ask(x)}>{say(questionOf(x))}</Slip>)}</div>
        {ear.state === "ask" ? <div className="fi-ear-ask" role="alert"><p>{say("hearConsent")}</p><p className="fi-golds"><Gold onPress={ear.yes}>{say("hearYes")}</Gold><Gold onPress={ear.no}>{say("hearNo")}</Gold></p></div>
          : <div className="fi-ask-line">
            {ear.state !== "none" ? <Touch className="fi-ear" onPress={ear.press} label={say(ear.state === "listening" ? "hearEnd" : "hear")} pressed={ear.state === "listening"} sound="tick"><HornArt state={ear.state === "listening" ? "open" : "idle"} size={62} /></Touch> : null}
            <Quill id={LINE} quiet label={say("field")} placeholder={ear.state === "listening" ? say("hearing") : say("write")} value={text} onChange={setText} max={LONGEST} onSend={() => write(text)} sendLabel={say("send")} hint={ear.state === "refused" ? say("hearRefused") : ear.state === "nothing" ? say("hearNothing") : undefined} />
          </div>}
        <div className="fi-ask-on"><Gold small onPress={() => setAll((on) => !on)}>{say("all")}</Gold><Plate small onPress={onGoOn}>{say("goOn")}</Plate></div>
      </div>
      {all ? <section ref={list} className="fi-all">{GROUPS.map((g) => <Fold key={g.word} label={say(g.word)}><ul>{g.ids.map((x) => <li key={x}><Gold onPress={() => ask(x)} current={x === id}>{say(questionOf(x))}</Gold></li>)}</ul></Fold>)}</section> : null}
    </OnHill>
  </>;
}
