"use client";
/**
 * THE WORDS OF THE NEW SCREENS, in the reader's own language or in English, never both on one page: a place is
 * translated whole or not at all. The server sends only the one language that is read, so nobody waits for the other
 * nine, and what it renders first is what stays.
 */
import { createContext, Fragment, isValidElement, useCallback, useContext, useMemo, type ReactNode } from "react";
import { plainly } from "./logic/plainly";

export type Vars = Record<string, string | number>;
/** `place.key` → words. Null is English. */
export type Tongue = Record<string, string> | null;
const Ctx = createContext<Tongue>(null);
export function Speak({ tongue, children }: { tongue: Tongue; children: ReactNode }) { return <Ctx.Provider value={tongue}>{children}</Ctx.Provider>; }

/** A place whose every line is there, or nothing of it. A line that says nothing in English has nothing to be translated. */
export function wholly<T extends Record<string, string>>(tongue: Tongue, place: string, en: T): T {
  if (!tongue) return en; const own = {} as Record<string, string>; for (const k of Object.keys(en)) { const v = en[k]!.trim() ? tongue[`${place}.${k}`] : en[k]!; if (!v?.trim() && en[k]!.trim()) return en; own[k] = v!; } return own as T;
}
export const fill = (words: string, vars?: Vars) => vars ? words.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all)) : words;
const MARK = /^[.,:;!?…、。，：；！？)”’»]+/;
/**
 * The same with pieces of page in the holes: a gold word in the middle of a sentence stands where the language wants it.
 * It is a small box of its own, and beside a box a line may break: so the full stop or the comma after it is held to it,
 * or it would stand alone on the next line.
 */
export function fillWith(words: string, vars: Record<string, ReactNode>): ReactNode[] {
  const out: ReactNode[] = []; let last = 0, n = 0;
  for (const m of words.matchAll(/\{(\w+)\}/g)) {
    if (!(m[1]! in vars)) continue; if (m.index > last) out.push(words.slice(last, m.index)); const it = vars[m[1]!]; last = m.index + m[0].length;
    const mark = isValidElement(it) && it.type !== Fragment ? words.slice(last).match(MARK)?.[0] : undefined; if (mark) last += mark.length;
    out.push(mark ? <span key={n++} className="mw-glue">{it}{mark}</span> : <Fragment key={n++}>{it}</Fragment>);
  }
  if (last < words.length) out.push(words.slice(last)); return out;
}

export type Say<T> = ((key: keyof T & string, vars?: Vars) => string) & { with: (key: keyof T & string, vars: Record<string, ReactNode>) => ReactNode[] };
/** The same without a page around it: for the words themselves and for tests. */
export const sayOf = <T extends Record<string, string>>(own: T): Say<T> => Object.assign((key: keyof T & string, vars?: Vars) => fill(own[key]!, vars), { with: (key: keyof T & string, vars: Record<string, ReactNode>) => fillWith(own[key]!, vars) });
/** `const say = useWords("market", MARKET)`; then `say("empty")`, `say("left", { n: 3 })`, `say.with("bought", { coin: <Gold href=…>PEPE</Gold> })`. */
export function useWords<T extends Record<string, string>>(place: string, en: T): Say<T> {
  const tongue = useContext(Ctx); return useMemo(() => sayOf(wholly(tongue, place, en)), [tongue, place, en]);
}

/**
 * WHAT THE LOGIC SAYS IN WHOLE SENTENCES. The files under logic/ decide what is true and hand it over in English. A book
 * has the sentence itself for a key ("said:Nobody has traded yet."), with {a}, {b} where a number or a name stands:
 * tongues/sentences.json is the list. Several sentences in one are looked up one by one, and if one of them is in no
 * book, all of it stays English: never two languages in one breath.
 */
type Shape = [RegExp, string, string[]];
const shapes = new WeakMap<object, Shape[]>();
function shapesOf(tongue: Record<string, string>): Shape[] {
  let out = shapes.get(tongue);
  if (!out) {
    out = Object.keys(tongue).filter((k) => k.startsWith("said:") && k.includes("{") && tongue[k]?.trim()).sort((a, b) => b.length - a.length).map((k): Shape => {
      const names: string[] = [], at = k.slice(5).split(/\{(\w+)\}/).map((p, i) => (i % 2 ? (names.push(p), "(.+?)") : p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("");
      return [new RegExp(`^${at}$`), tongue[k]!, names];
    });
    shapes.set(tongue, out);
  }
  return out;
}
function one(tongue: Record<string, string>, words: string): string | null {
  const own = tongue[`said:${words}`]; if (own?.trim()) return own;
  for (const [is, to, names] of shapesOf(tongue)) { const m = is.exec(words); if (m) return fill(to, Object.fromEntries(names.map((n, i) => [n, inside(tongue, m[i + 1]!)]))); }
  return null;
}
/** What fills a hole may be a sentence of the book itself, without its full stop. */
const inside = (tongue: Record<string, string>, piece: string) => tongue[`said:${piece}`]?.trim() || tongue[`said:${piece}.`]?.trim().replace(/[.。]$/, "") || piece;
export function spokenIn(tongue: Tongue, thrown: string): string {
  const words = plainly(thrown); if (!tongue || !words.trim()) return words;
  const whole = one(tongue, words.trim()); if (whole) return whole;
  const parts = words.match(/[^.!?…]+(?:[.!?…]+["”’)]*\s*|$)/g) ?? []; if (parts.length < 2) return words;
  const out: string[] = []; for (const p of parts) { const t = one(tongue, p.trim()); if (!t) return words; out.push(t); } return out.join(" ");
}
/** What is no text goes through as it is. */
export function useSpoken(): <T>(words: T) => T {
  const tongue = useContext(Ctx); return useCallback(<T,>(words: T): T => (typeof words === "string" ? (spokenIn(tongue, words) as T) : words), [tongue]);
}
export function Spoken({ children }: { children: ReactNode }) { return <>{useSpoken()(children)}</>; }
