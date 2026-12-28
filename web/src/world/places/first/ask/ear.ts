"use client";
/**
 * ASKING ALOUD, BEFORE ANYBODY HAS SIGNED IN. The browser itself writes down what is said; we have no part in it, and get
 * the words alone, on this page. Many browsers send the sound to their maker for that, so it is said before the first
 * time. It only ever gives back words: it asks a question, and can start nothing else.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { shellOf } from "@/lib/shell";
import { insideAnApp } from "../../../logic/useVoice";

type Heard = { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
interface Hearer { lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number; onresult: ((e: Heard) => void) | null; onerror: ((e: { error?: string }) => void) | null; onend: (() => void) | null; start(): void; stop(): void; abort(): void }
type Maker = new () => Hearer;
/** No app has it, not even our own. */
const inApp = (agent: string) => insideAnApp(agent) || shellOf(agent) !== null;
const maker = (): Maker | null => { const w = globalThis.window as unknown as { SpeechRecognition?: Maker; webkitSpeechRecognition?: Maker } | undefined; if (!w || inApp(globalThis.navigator?.userAgent ?? "")) return null; return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null; };

const AGREED = "merrymen.ask.ear", agreed = () => { try { return localStorage.getItem(AGREED) === "1"; } catch { return false; } };
/** "none": this browser has no such ear, and then there is no horn. "ask": what happens to a voice is read first. */
export type EarState = "none" | "idle" | "ask" | "listening" | "refused" | "nothing";
export interface Ear { state: EarState; press(): void; yes(): void; no(): void }

/** `onWords` hears them as they come, `last` when they are whole. */
export function useEar(onWords: (words: string, last: boolean) => void): Ear {
  const [state, set] = useState<EarState>("none"), now = useRef<Hearer | null>(null), hear = useRef(onWords); hear.current = onWords;
  useEffect(() => { if (maker()) set("idle"); const off = () => { now.current?.abort(); now.current = null; }, hidden = () => { if (document.visibilityState === "hidden") off(); }; document.addEventListener("visibilitychange", hidden); return () => { document.removeEventListener("visibilitychange", hidden); off(); }; }, []);
  const start = useCallback(() => {
    const M = maker(); if (!M || now.current) return; let words = "", over = false; const r = (now.current = new M()), end = (to: EarState) => { if (over) return; over = true; if (now.current === r) now.current = null; set(to); if (to === "idle" && words) hear.current(words, true); };
    r.lang = document.documentElement.lang || "en-US"; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    r.onresult = (e) => { if (over) return; words = Array.from(e.results, (x) => x[0]?.transcript ?? "").join(" ").replace(/\s+/g, " ").trim().slice(0, 160); hear.current(words, false); };
    r.onerror = (e) => end(e.error === "no-speech" ? "nothing" : e.error === "aborted" ? "idle" : "refused"); r.onend = () => end(words ? "idle" : "nothing");
    set("listening"); try { r.start(); } catch { end("refused"); }
  }, []);
  return {
    state,
    press: () => { if (state === "listening") { now.current?.stop(); return; } if (!agreed()) { set("ask"); return; } start(); },
    yes: () => { try { localStorage.setItem(AGREED, "1"); } catch { /* asked again next time */ } start(); }, no: () => set("idle"),
  };
}
