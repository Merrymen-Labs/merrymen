"use client";
/**
 * THE BOOK IS BROUGHT: a moment after the first page stands, or at once when somebody asks. Whoever asks stays on the page
 * they are on until it is here, so that nothing goes blank in between. If it doesn't come, that breaks like a page that
 * didn't open, and the frame says so.
 */
import { useEffect, useState } from "react";

type Book = typeof import("./index").default;
let book: Book | null = null, coming: Promise<Book> | null = null;
export const bring = (): Promise<Book> => (coming ??= import("./index").then((m) => (book = m.default), (e) => { coming = null; throw e; }));

export function useBook(now: boolean, afterMs = 1500): Book | null {
  const [it, set] = useState<{ it: Book } | null>(() => (book ? { it: book } : null)), [lost, setLost] = useState<{ why: unknown } | null>(null);
  useEffect(() => {
    if (it) return; let off = false; const get = () => void bring().then((b) => { if (!off) set({ it: b }); }, (why) => { if (!off && now) setLost({ why }); });
    if (now) { get(); return () => { off = true; }; } const t = setTimeout(get, afterMs); return () => { off = true; clearTimeout(t); };
  }, [it, now, afterMs]);
  if (now && lost) throw lost.why; return it?.it ?? null;
}
