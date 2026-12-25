"use client";
/**
 * HOW FAR SOMEBODY CAME IN THE SHORT TOUR, and the keys of a sheet that lies over the page. What is shown, and how it is
 * drawn, is places/first/tour.tsx.
 *
 * It never begins by itself. Whoever asks for it goes on at the thing they had reached, or begins at the first one when
 * they had ended it. That place is kept in this browser, one for each login, by the name of the thing and not by its
 * number: a stop that comes or goes moves nobody. No server hears of it, because nothing there would be decided by it.
 * (The iPhone app has a tour of its own, whose end is kept with the account: app/api/tour.)
 */
import { useCallback, useEffect, useRef, useState } from "react";

/** The number belongs to the name: the tour before this one was another, and to have ended that one says nothing here. */
const KEY = "merrymen.tour.v4";
/** Storage that is blocked or full throws on every touch. Then the tour begins at the beginning, and nothing else is lost. */
const reached = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
const keep = (key: string, at: string | null): void => { try { if (at === null) localStorage.removeItem(key); else localStorage.setItem(key, at); } catch { /* see above */ } };

/** Mounted when somebody asks for the tour, and keyed by the login: one account's place never becomes another's. */
export function useTour<Stop extends string>({ login, stops }: { /** The signed-in address in small letters, or null. */ login: string | null; stops: readonly Stop[] }) {
  const key = login ? `${KEY}:${login}` : KEY;
  const [at, setAt] = useState<Stop>(() => stops.find((s) => s === reached(key)) ?? stops[0]!);
  const [open, setOpen] = useState(true), [topicsOpen, setTopicsOpen] = useState(false), rootRef = useRef<HTMLDivElement>(null);
  const goto = useCallback((to: Stop) => { keep(key, to); setAt(to); }, [key]);
  const finish = useCallback(() => { keep(key, null); setOpen(false); }, [key]);

  // Escape closes it, because a sheet that traps somebody is a bug. Tab walks through its buttons and stays inside, and
  // whoever had the page's focus before gets it back.
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null, root = rootRef.current;
    const buttons = () => Array.from(root?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
    root?.focus({ preventScroll: true });
    const stay = (e: FocusEvent) => { if (root && !root.contains(e.target as Node)) buttons()[0]?.focus({ preventScroll: true }); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finish(); }
      if (e.key === "Tab") {
        const all = buttons(), i = all.indexOf(document.activeElement as HTMLButtonElement);
        e.preventDefault();
        all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", onKey, true); document.addEventListener("focusin", stay);
    return () => { window.removeEventListener("keydown", onKey, true); document.removeEventListener("focusin", stay); if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, [open, finish]);

  return { open, at, goto, finish, topicsOpen, toggleTopics: () => setTopicsOpen((v) => !v), rootRef };
}
