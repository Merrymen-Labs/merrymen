"use client";
/** WHEN HIS WORDS ARE SAID, and his mouth that follows them: a piece at a time while an answer is on its way, whole where it came at once. */
import { useCallback, useEffect, useRef, useState } from "react";
import { babble } from "../../../kit";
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

/** `streaming`: what has come of the answer so far. `whole`: the last answer that came while this page is open. True while he speaks. */
export function useMouth(streaming: string | null, whole: { id: string; text: string } | null, slug: string | null): boolean {
  const { world } = useFrame(), [talking, setTalking] = useState(false), said = useRef(0), atMs = useRef(0), told = useRef<string | null>(null), end = useRef<ReturnType<typeof setTimeout>>(undefined), noise = useRef<(() => void) | null>(null);
  const speak = useCallback((words: string) => { const s = plainAnswer(words); if (!s) return; world.say("me", s); setTalking(true); clearTimeout(end.current); end.current = setTimeout(() => setTalking(false), lasts(s.length)); }, [world]);
  const sound = useCallback((text: string, all: boolean) => { if (noise.current) return; const { head, rest } = answerOf(text); if (!all && !rest.length) return; noise.current = babble(head || rest[0]?.slice(0, 90) || text, { seed: slug ?? undefined }); }, [slug]);
  useEffect(() => {
    if (streaming === null) return; if (streaming.length < said.current) said.current = 0; if (said.current === 0) noise.current = null; sound(streaming, false);
    const now = Date.now(); if (now - atMs.current < EVERY_MS || streaming.length - said.current < 3) return; atMs.current = now; speak(streaming.slice(said.current)); said.current = streaming.length;
  }, [streaming, speak, sound]);
  useEffect(() => { if (!whole || told.current === whole.id) return; told.current = whole.id; if (said.current === 0) noise.current = null; sound(whole.text, true); if (whole.text.length - said.current > 2) speak(whole.text.slice(said.current)); said.current = 0; }, [whole, speak, sound]);
  useEffect(() => () => { clearTimeout(end.current); noise.current?.(); world.say("me", null); }, [world]);
  return talking;
}
