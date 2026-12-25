"use client";
/** WHEN HIS WORDS ARE SAID, and his mouth that follows them: a piece at a time while an answer is on its way, whole where it came at once. */
import { useCallback, useEffect, useRef, useState } from "react";
import { babble, ready, speaksAll } from "../../../kit";
import { useFrame } from "../../../frame/frame";
import { answerOf, plainAnswer } from "./lines";

/** How long it takes to say so many letters: the picture's own measure (engine/api.ts `say`). */
const lasts = (letters: number) => Math.min(9000, 500 + letters * 45);
const EVERY_MS = 650;

/** Somebody whose mind is slower than this for one sentence is not kept waiting for its end. */
const WHOLE_MS = 1800;
/**
 * What is shown of an answer on its way. Its first sentence stands in big letters, and how big they are and where the
 * lines break depends on its last word: so he thinks it to its end before he says it, and nothing that is being read
 * moves. What comes after it is shown as it comes.
 */
export function useWhole(streaming: string | null): string | null {
  const [late, setLate] = useState(false), coming = streaming !== null;
  useEffect(() => { if (!coming) return; const t = setTimeout(() => setLate(true), WHOLE_MS); return () => { clearTimeout(t); setLate(false); }; }, [coming]);
  return streaming !== null && !late && !answerOf(streaming).rest.length ? null : streaming;
}

/** About so many letters of an answer are said after its first sentence. The rest is there to be read. */
const ALOUD = 300;
/** What is told in sentences. A list is for the eyes, and so is whatever comes after it. */
export function toTell(rest: readonly string[]): string { const list = rest.findIndex((l) => /^([-*•]|\d+[.)])\s/.test(l)); return plainAnswer((list < 0 ? rest : rest.slice(0, list)).join("\n")).replace(/\s+/g, " ").trim(); }

/** `streaming`: what has come of the answer so far. `whole`: the last answer that came while this page is open. `asked`: a question is on its way. True while he speaks. */
export function useMouth(streaming: string | null, whole: { id: string; text: string } | null, slug: string | null, asked = false): boolean {
  const { world } = useFrame(), [talking, setTalking] = useState(false), said = useRef(0), atMs = useRef(0), told = useRef<string | null>(null), end = useRef<ReturnType<typeof setTimeout>>(undefined), noise = useRef<(() => void) | null>(null), more = useRef<{ /** The first sentence is over. */ over: boolean; /** Somebody made him stop: then the rest is only read. */ cut: boolean; text: string | null }>({ over: false, cut: false, text: null });
  const speak = useCallback((words: string) => { const s = plainAnswer(words); if (!s) return; world.say("me", s); setTalking(true); clearTimeout(end.current); end.current = setTimeout(() => setTalking(false), lasts(s.length)); }, [world]);
  // His first sentence is said as soon as it is whole. What follows is said after it, where he has a voice for sentences that nobody recorded.
  const sound = useCallback((text: string, all: boolean) => {
    const { head, rest } = answerOf(text), live = speaksAll(), seed = slug ?? undefined, tail = live ? toTell(rest) : "", go = () => { const m = more.current, t = m.text; if (!m.over || !t || !speaksAll()) return; m.text = null; noise.current = babble(t, { seed, any: ALOUD, theirs: true, patience: 5 }); };
    if (!noise.current) { if (!all && (!rest.length || (live && !head))) return; const mine: typeof more.current = { over: false, cut: false, text: null }; more.current = mine; noise.current = babble(head || tail || rest[0]?.slice(0, 90) || text, { seed, any: ALOUD, theirs: true, patience: live ? 3 : undefined, onEnd: (cut) => { mine.over = true; mine.cut ||= cut; if (more.current === mine && !cut) go(); } }); }
    if (all && head && tail && live && !more.current.cut) { more.current.text = tail; if (more.current.over) go(); else ready([tail], undefined, ALOUD); }
  }, [slug]);
  // A new question ends what was still being said about the last one, and a touch on him is enough to make him stop.
  useEffect(() => { if (asked) { noise.current?.(); noise.current = null; more.current = { over: false, cut: false, text: null }; } }, [asked]);
  useEffect(() => { const tap = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.(".fglass") || !noise.current) return; more.current = { over: true, cut: true, text: null }; noise.current(); }; document.addEventListener("pointerdown", tap, true); return () => document.removeEventListener("pointerdown", tap, true); }, []);
  useEffect(() => {
    if (streaming === null) return; if (streaming.length < said.current) said.current = 0; if (said.current === 0) noise.current = null; sound(streaming, false);
    const now = Date.now(); if (now - atMs.current < EVERY_MS || streaming.length - said.current < 3) return; atMs.current = now; speak(streaming.slice(said.current)); said.current = streaming.length;
  }, [streaming, speak, sound]);
  useEffect(() => { if (!whole || told.current === whole.id) return; told.current = whole.id; if (said.current === 0) noise.current = null; sound(whole.text, true); if (whole.text.length - said.current > 2) speak(whole.text.slice(said.current)); said.current = 0; }, [whole, speak, sound]);
  useEffect(() => () => { clearTimeout(end.current); noise.current?.(); world.say("me", null); }, [world]);
  return talking;
}
