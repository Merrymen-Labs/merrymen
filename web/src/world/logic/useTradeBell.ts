"use client";
/**
 * WHILE NOBODY LOOKS AT THE PAGE: its title counts the real trades that landed, and a bell says so to whoever has
 * switched sound on. On a page that is looked at the show tells a trade itself, so the bell keeps quiet there and nothing
 * is heard twice. The switch is the one in Settings and works at once: what stood here before read it at the first load only.
 */
import type { ReadState, Thesis } from "@/terminal/live";
import { useLiveNews } from "@/terminal/live-news";
import { play, useSound } from "../kit/sound";

const ringing = () => { play("bell", 0.3); };
export function useTradeBell({ theses, read, ring = ringing, nowMs }: { theses: readonly Thesis[]; read: ReadState; ring?: () => void; nowMs?: () => number }): number {
  return useLiveNews({ theses, read, soundOn: useSound(), play: () => { if (document.hidden) ring(); }, nowMs });
}
