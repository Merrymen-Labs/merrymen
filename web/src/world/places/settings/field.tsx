"use client";
/**
 * THE LINE ONE WRITES ON, which is the rope itself. It finds a setting by any word somebody has for it, and it reads a
 * change: "stop loss 8%" shows what was and what would be, and a bow. Nothing is kept by typing, by Enter, or by a link
 * that opened this page: only by that bow. A link is somebody's suggestion, so it says so.
 */
import { Spoken } from "../../words";
import { useEffect, useMemo, useRef } from "react";
import { riskWarning } from "@merrymen/core";
import { Art, Bow, Gold, Paper, play, Row, Rows, Say } from "../../kit";
import { Feather } from "../../kit/quill";
import { Touch } from "../../kit/touch";
import { useFrame } from "../../frame/frame";
import { useShow } from "../../frame/show";
import { useTellHim } from "../../logic/useTellHim";
import { figureText, type Speak } from "./figures";
import { already, find, indexOf, lineForKey, type Entry } from "./find";
import { nameOf, useTent, type Tent } from "./form";
import { wayReads } from "./reads";
import { lineOf, type LineId } from "./table";
import { plainly, tell, WAY_WORD, wayOf } from "./tell";
import type { Word } from "./words";

/** The line itself. The text belongs to whoever draws it. */
export function AskLine({ text, setText, say, onOpen, onFocus, inputRef }: { text: string; setText(t: string): void; say: Speak; onOpen(): void; onFocus(on: boolean): void; inputRef: React.RefObject<HTMLInputElement | null> }) {
  const { w, h, wide, wall } = useFrame(), hint = wide ? (wall < 440 ? "askTiny" : wall < 518 ? "askShort" : "ask") : h < 480 ? "askTiny" : w < 460 ? "askShort" : "ask";
  return <form className="s-ask" role="search" onSubmit={(e) => { e.preventDefault(); onOpen(); }}>
    <input ref={inputRef} className="s-ask-in" type="text" enterKeyHint="search" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={300} value={text} placeholder={say(hint)} aria-label={say("askLabel")} onChange={(e) => { play("scratch"); setText(e.target.value); }} onFocus={() => onFocus(true)} onBlur={() => onFocus(false)} />
    {text ? <Touch className="s-ask-x" label={say("askClear")} onPress={() => { setText(""); inputRef.current?.focus(); }}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 5C9 9 14 14 20 20M20 4C15 9 9 14 4 20" /></svg></Touch> : <svg className="s-ask-f" viewBox="28 -36 78 124" aria-hidden="true"><Feather /></svg>}
  </form>;
}

/** What was found, first the best. Each one says how it is set now. */
export function useFound(text: string, say: Speak, has: (id: LineId) => boolean, tent: Tent | null): { hits: readonly Entry[]; /** What was asked for is so already. */ so: boolean } {
  const index = useMemo(() => indexOf(say, has), [say, has]), form = tent?.form, now = useMemo(() => (form ? { ...form.view.defaults, ...form.view.values } as Record<string, unknown> : null), [form?.view.defaults, form?.view.values]);
  return useMemo(() => { const so = now && form ? already(text, now, { symbols: form.proposalSymbols, hosted: form.view.owner !== null }).flatMap((id) => index.find((e) => e.id === id) ?? []) : []; return so.length ? { hits: so, so: true } : { hits: find(index, text), so: false }; }, [index, text, now]);
}
export function Found({ hits, so, say, now }: { hits: readonly Entry[]; so: boolean; say: Speak; now: (id: LineId) => string | null }) {
  return <>{so && <Say as="p" size="s">{say("soAlready")}</Say>}<Rows label={hits.length === 1 ? say("foundOne") : say("found", { n: hits.length })}>{hits.map((e: Entry) => <Row key={e.id} href={e.href} art={<Art name={e.art} size={38} />} title={e.name} under={e.line ? now(e.line) ?? undefined : say("goThere")} />)}</Rows></>;
}

export function Examples({ say, pick }: { say: Speak; pick(t: string): void }) {
  return <div className="s-try"><p className="s-try-t">{say("tryOne")}</p>{(["ex1", "ex2", "ex3"] as const).map((k) => <Gold key={k} onPress={() => pick(say(k))}>{`“${say(k)}”`}</Gold>)}</div>;
}

/** One change on paper: the old one is crossed out while one looks, an arrow flies over, the new one stands in ink. */
function Flight({ name, was, will, warn, waits, i, say }: { name: string; was: string; will: string; warn: string | null; /** What it waits for, when the way of trading does not read it. */ waits: string | null; i: number; say: Speak }) {
  return <li className="s-fly" style={{ "--i": i } as React.CSSProperties}>
    <span className="s-fly-n">{name}</span>
    <span className="mw-sr">{say("was", { v: was })}, {say("willBe", { v: will })}</span><span className="s-fly-r" aria-hidden="true"><s className="s-was">{was}<svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d="M2 13C24 6 48 14 98 7" pathLength={1} /></svg></s>
      <svg className="s-fly-a" viewBox="0 0 74 22" aria-hidden="true"><path d="M3 12C22 8 42 14 62 11" /><path d="M54 4L66 11L55 18" /><path d="M4 5L10 12L4 19M12 6L17 12L12 18" /></svg><b className="s-will">{will}</b></span>
    {warn && <span className="s-fly-w">{warn}</span>}
    {waits && <span className="s-fly-w s-fly-q">{waits}</span>}
  </li>;
}

/**
 * What the words mean, on paper, with a bow. `took` hears which settings were kept, so that he can walk there and say
 * the new sentence himself, and what the server left out, which outlives the paper.
 */
export function Teller({ text, onPaper, took, away }: { text: string; onPaper(on: boolean, only: boolean): void; took(keys: string[], left: string | null): void; away(): void }) {
  const tent = useTent(), { form, f, say } = tent, { tell: hear } = useFrame(), show = useShow();
  const t = useTellHim({ values: form.view.values as Record<string, unknown>, defaults: form.view.defaults as Record<string, unknown>, owner: form.view.owner, symbols: form.proposalSymbols, hosted: form.view.owner !== null, liveHold: f.hold, fomo: form.fomoOn, onApplied: form.retry });
  // Read a moment after the last letter. An empty line reads nothing, and leaves a paper that a link brought alone.
  const { setText, understand, dismiss, fromLink } = t; useEffect(() => { setText(text); }, [text, setText]);
  const ran = useRef(""); useEffect(() => { const now = t.text.trim(); if (!now) { if (ran.current && !fromLink) dismiss(); ran.current = ""; return; } const k = setTimeout(() => { ran.current = now; understand(); }, 170); return () => clearTimeout(k); }, [t.text]);
  const rows = t.rows, asked = useRef<typeof rows>([]); if (rows.length) asked.current = rows;
  // A word that is found and also means nothing to change is no reason for a paper: only a change, a link, or something it had to leave out of a change.
  const shown = t.proposed && (rows.length > 0 || fromLink || t.refused.some((r) => /\d|\bon\b|\boff\b/i.test(r.phrase))); useEffect(() => { onPaper(shown, shown && !text); }, [shown, !text]);
  useEffect(() => { if (t.saved) { const kept = asked.current.filter((r) => t.applied.includes(`${r.label}: ${r.afterText}`)), keys = kept.map((r) => r.key), line = tent.nods(kept.map((r) => ({ key: r.key, from: t.current[r.key], to: r.after }))); hear(line); show.kept(line); took(keys, t.error); } }, [t.saved]);
  if (!shown) return null;
  // The way of trading that will be the way when this is kept. A dial it does not read is kept all the same, and says that it waits.
  const way = wayOf({ ...f.saved, ...Object.fromEntries(rows.map((r) => [r.key, r.after])) }), waits = (key: string) => { const id = lineForKey(key), dial = id ? lineOf(id).dial : undefined, w = WAY_WORD[way]; return dial && w && !wayReads(way, dial) ? say("paperWaits", { way: say(`o_${w}` as Word) }) : null; };
  const value = (key: string, v: unknown, plain: string) => { const id = lineForKey(key), fig = id ? lineOf(id).figure : undefined; return fig && typeof v === "number" ? figureText(fig, v, say) : plain; };
  return <div className="s-paper"><Paper title={fromLink ? say("linkTitle") : say("askTitle")} live="polite" seed={9}>
    {fromLink && <p className="s-paper-p">{say("linkWhy")}</p>}
    {rows.length > 0 && <ul className="s-flights">{rows.map((r, i) => <Flight key={r.key} i={i} say={say} name={nameOf(r.key, say) === r.key ? r.label : nameOf(r.key, say)} was={value(r.key, t.current[r.key], r.beforeText)} will={value(r.key, r.after, r.afterText)} warn={riskWarning(r.risk, r.after)} waits={waits(r.key)} />)}</ul>}
    {t.refused.map((r, i) => <p key={i} className="s-paper-p">{say("askRefused", { phrase: r.phrase, reason: r.reason })}</p>)}
    {!rows.length && <p className="s-paper-p">{say("askOnlyLeftOut")}</p>}
    {t.error && <p className="s-paper-p s-bad" role="alert"><Spoken>{t.error}</Spoken></p>}
    <div className="s-paper-do">{rows.length > 0 && <Bow tone="paper" key={rows.map((r) => `${r.key}${String(r.after)}`).join()} busy={t.status === "applying"} disabled={tent.busy} onDraw={t.approve}>{t.status === "applying" ? say("approving") : say("approve")}</Bow>}
      {t.status === "applying" ? null : <Gold small onPress={() => { dismiss(); away(); }}>{say("dontChange")}</Gold>}</div>
  </Paper></div>;
}
export const nowSaid = (id: LineId, tent: { f: Parameters<typeof tell>[1]; say: Speak } | null): string | null => { if (!tent) return null; const t = tell(id, tent.f, tent.say); return t ? plainly(t, tent.say) : null; };
