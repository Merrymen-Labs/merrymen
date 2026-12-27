"use client";
/** THE CHART READ ALOUD, once for each chart that is opened: only with sound on and only where the owner has said yes to the voice. */
import { useEffect, useRef, useState, type RefObject } from "react";
import { useOwner } from "../../frame/frame";
import { usePose } from "../../frame/him";
import { useSound } from "../../kit";
import { readyForSentence, speaksAll } from "../../voice/speak";
import { useMouth } from "./talk/mouth";

function Reading({ text, slug, talks }: { text: string; slug: string; talks: RefObject<boolean> }) {
  const talking = useMouth(null, { id: text, text }, slug); usePose(talking ? "talk" : null);
  useEffect(() => { talks.current = talking; return () => { talks.current = false; }; }, [talking, talks]); return null;
}

/** A touch on him, Escape, sound off, another tab or another owner ends it, also while the prices or the voice are still on their way. What was ended does not begin again by itself, and new prices are not read out a second time. */
export function ChartVoice({ text }: { text: string | null }) {
  const { mineSlug } = useOwner(), sound = useSound(), owner = useRef(mineSlug), talks = useRef(false), [status, setStatus] = useState<"waiting" | "over" | { slug: string; text: string }>("waiting"), over = status === "over";
  useEffect(() => { if (typeof status === "object" && status.text !== text) setStatus("over"); }, [status, text]);
  useEffect(() => {
    if (over) return; if (!sound || document.hidden || (owner.current && owner.current !== mineSlug)) { setStatus("over"); return; } owner.current ??= mineSlug;
    const visit = new AbortController(), end = () => { visit.abort(); setStatus("over"); };
    const tap = (e: PointerEvent) => { if ((e.target as Element | null)?.closest?.(".fglass")) end(); }, hidden = () => { if (document.hidden) end(); }, changed = (e: StorageEvent) => { if ((e.key === null || e.key === "merrymen.speak" || e.key === "merrymen.sound") && !speaksAll()) end(); };
    // While he talks Escape only stops him; pressed again it leaves the page, as everywhere.
    const esc = (e: KeyboardEvent) => { if (e.key !== "Escape") return; if (talks.current) e.preventDefault(); end(); };
    document.addEventListener("pointerdown", tap, true); document.addEventListener("keydown", esc, true); document.addEventListener("visibilitychange", hidden); window.addEventListener("storage", changed);
    if (text && mineSlug) void readyForSentence(visit.signal).then((may) => { if (!visit.signal.aborted) setStatus((s) => (s !== "waiting" ? s : may ? { slug: mineSlug, text } : "over")); });
    return () => { visit.abort(); document.removeEventListener("pointerdown", tap, true); document.removeEventListener("keydown", esc, true); document.removeEventListener("visibilitychange", hidden); window.removeEventListener("storage", changed); };
  }, [mineSlug, sound, over, text]);
  return typeof status === "object" && status.slug === mineSlug && status.text === text && sound && speaksAll() ? <Reading text={text} slug={mineSlug} talks={talks} /> : null;
}
