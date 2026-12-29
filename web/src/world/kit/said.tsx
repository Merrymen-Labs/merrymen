"use client";
/**
 * THE FEW WORDS THE THINGS THEMSELVES SAY ("more", "On", "Copied"). Everything else is said by whoever uses them.
 * One place, so a screen in another language can hand over all of them at once. `{x}` is filled in, never glued on.
 */
import { createContext, useContext, useMemo, type ReactNode } from "react";

export const SAID = {
  more: "more", less: "less", on: "On", off: "Off", unread: "not read yet", wait: "One moment.", slow: "This is taking longer than usual.", reading: "Reading",
  copy: "Copy", copied: "Copied", notCopied: "Not copied. Select it instead.", retry: "Try again", away: "Put away",
  other: "Another amount", badNumber: "I can't read that as a number.", tooSmall: "{x} at least.", tooBig: "{x} at most.", which: "Which one do you mean?",
  send: "Send", left: "{x} left", take: "Take out {x}", add: "Add one", full: "{x} of {y}. That is all it holds.", held: "{x} of {y}",
  keep: "Keep", undo: "Undo", oneChange: "1 change", changes: "{x} changes", saving: "Saving…", kept: "Kept.", notKept: "Not kept.",
  todo: "not yet", now: "now", done: "done", failed: "did not work", missing: "still missing", unknown: "not read yet", here: "I am here",
  close: "Close", clear: "Clear", waiting: "On its way", back: "Turned back", sure: "Ready to sign",
};
export type SaidKey = keyof typeof SAID;
const Ctx = createContext<Partial<Record<SaidKey, string>>>({});
export function Said({ words, children }: { words: Partial<Record<SaidKey, string>>; children: ReactNode }) { return <Ctx.Provider value={words}>{children}</Ctx.Provider>; }
export function useSaid(): (key: SaidKey, x?: string | number, y?: string | number) => string {
  const own = useContext(Ctx); return useMemo(() => (key, x, y) => (own[key] ?? SAID[key]).replace("{x}", String(x ?? "")).replace("{y}", String(y ?? "")), [own]);
}
