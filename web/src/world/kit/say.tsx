"use client";
/** WHAT IS SAID IN BIG LETTERS: the number, the sentence, its reason, and the gold words in it that can be touched. */
import { Children, Fragment, isValidElement, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useCalm } from "./calm";
import { onSize, widthOf, wideOf } from "./hand";
import { useSpoken } from "../words";
import { useSaid } from "./said";
import { Touch, cx, plain } from "./touch";

/** A word you can touch: gold, on a dotted line. On paper it is ink on a stroke of gold. */
export function Gold({ href, onPress, children, small, current, busy, label, title, expanded, controls }: { href?: string; onPress?: () => void; children: ReactNode; small?: boolean; current?: boolean; busy?: boolean; label?: string; title?: string; expanded?: boolean; controls?: string }) {
  return <Touch href={href} onPress={onPress} busy={busy} label={label} title={title} expanded={expanded} controls={controls} current={current} className={cx("mw-gold", small && "mw-gold-s")}><span className="mw-dots">{children}</span></Touch>;
}

/** Digits stand in cells of one width, so a number that changes does not shuffle about. */
const cell = (c: string) => (/\d/.test(c) ? 0.545 : /[.,:]/.test(c) ? 0.2 : widthOf(c));
/**
 * The one big thing on a page: money, or a name. It is as large as its box lets it be, worked out before it is drawn.
 * With `roll` the digits that changed roll over, up and down alike, and only for the newest value: it never counts
 * through numbers that were never true.
 */
export function Big({ children, onPress, label, tone = "money", roll, size }: { children: string; onPress?: () => void; label: string; tone?: "money" | "name"; roll?: boolean; size?: number }) {
  const calm = useCalm(), text = children, money = tone === "money", [was, setWas] = useState<{ now: string; old: string | null; n: number }>({ now: text, old: null, n: 0 });
  if (was.now !== text) setWas({ now: text, old: roll && !calm ? was.now : null, n: was.n + 1 });
  useEffect(() => { if (was.old === null) return; const t = setTimeout(() => setWas((w) => ({ ...w, old: null })), 900); return () => clearTimeout(t); }, [was]);
  const letters = [...text], old = was.now === text && was.old !== null ? [...was.old] : null, { n: known, m: strange } = wideOf(text), wide = (money ? letters.reduce((s, c) => s + cell(c), 0) : known) - letters.length * 0.012 + 0.08;
  const drawn = <span className="mw-big-in" aria-hidden="true">{money ? letters.map((c, i) => {
    // Units stay under units: compare from the right.
    const before = old?.[i + old.length - letters.length], turned = old !== null && before !== undefined && before !== c && /\d/.test(c) && /\d/.test(before);
    return <span key={`${letters.length - i}.${turned ? was.n : 0}`} className={/\d/.test(c) ? "mw-n" : /[.,:]/.test(c) ? "mw-p" : undefined} data-was={turned ? before : undefined} style={turned ? ({ "--i": letters.length - i } as CSSProperties) : undefined}><span>{c}</span></span>;
  }) : text}</span>;
  const style = { "--n": wide.toFixed(3), "--m": money ? 0 : strange.toFixed(2), ...(size ? { "--big-max": `${size}px` } : {}) } as CSSProperties;
  return <div className={cx("mw-big", money ? "mw-money" : "mw-name")} style={style}>{onPress ? <Touch onPress={onPress} label={label} className="mw-big-tap">{drawn}</Touch> : <p className="mw-big-tap"><span className="mw-sr">{label}</span>{drawn}</p>}</div>;
}

/** Letters that are written without spaces must stay free to break where they like. */
const CLOSE = /[฀-๿⺀-鿿가-힯＀-￯]/;
type Piece = { word: boolean; node: ReactNode; made: boolean };
function pieces(node: ReactNode): Piece[] {
  return Children.toArray(node).flatMap((c): Piece[] => {
    if (typeof c === "string" || typeof c === "number") return String(c).split(/([^\S\u00a0\u202f]+)/).filter(Boolean).map((w) => ({ word: !!w.trim(), node: w, made: false }));
    if (isValidElement<{ children?: ReactNode }>(c) && c.type === Fragment) return pieces(c.props.children);
    return [{ word: true, node: c, made: true }];
  });
}
/** The same for letters written without spaces: the little word after a drawn one (を, は, 를) stays on its line. */
const TAIL = /^[\p{P}\p{Script=Hiragana}\p{Script=Hangul}]{1,4}/u;
function clung(node: ReactNode): ReactNode {
  const out: ReactNode[] = []; Children.toArray(node).forEach((c, i, all) => { const t = typeof c === "string" && i > 0 && typeof all[i - 1] !== "string" ? TAIL.exec(c)?.[0] : undefined; if (!t) { out.push(c); return; } out[out.length - 1] = <span key={`t${i}`} className="mw-hold">{all[i - 1]}{t}</span>; out.push((c as string).slice(t.length)); }); return out;
}
/** A full stop never starts a line: what touches a drawn word stays with it. `all` makes every word a thing of its own. */
function together(node: ReactNode, all: boolean): ReactNode {
  if (CLOSE.test(plain(node))) return clung(node); const out: ReactNode[] = []; let run: Piece[] = [], n = 0;
  const flush = () => { if (!run.length) return; const k = out.length, kids = run.map((p, i) => <Fragment key={i}>{p.node}</Fragment>); out.push(all || (run.length > 1 && run.some((p) => p.made)) ? <span key={k} className="mw-w" style={{ "--i": n } as CSSProperties}>{kids}</span> : <Fragment key={k}>{kids}</Fragment>); n++; run = []; };
  for (const p of pieces(node)) if (p.word) run.push(p); else { flush(); out.push(" "); } flush(); return out;
}

/** The sentence. Its words come up out of the hill one after the other; a word that changes comes up alone. */
export function Say({ children, as: As = "h1", size = "l", id }: { children: ReactNode; as?: "h1" | "h2" | "h3" | "p"; size?: "l" | "m" | "s"; id?: string }) {
  const spoken = useSpoken()(children), n = plain(spoken).length, step = n > 110 ? 2 : n > 70 ? 1 : 0, fit = (["l", "m", "s"] as const)[Math.min(2, ["l", "m", "s"].indexOf(size) + step)];
  return <As id={id} className={`mw-say mw-say-${fit}`}>{together(spoken, true)}</As>;
}

/** About how wide a word will be, in its own letters' height: the line under it makes room before anything is measured. */
const wide = (w: string) => Math.min(9, [...w].reduce((n, c) => n + (CLOSE.test(c) ? 1.02 : 0.58), 0.3));

/** Why. What is longer than `lines` folds, and says that there is more. */
export function Why({ children, lines, quiet, id }: { children: ReactNode; lines?: number; quiet?: boolean; id?: string }) {
  const spoken = useSpoken(), said = useSaid(), ref = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false), [long, setLong] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current; if (!el || !lines) return; const look = () => { if (!el.hasAttribute("data-open")) setLong(el.scrollHeight - el.clientHeight > 3); };
    look(); return onSize(el, look);
  }, [lines, children]);
  const more = said("more");
  return <div className={cx("mw-why", quiet && "mw-quiet")} data-long={lines && long && !open ? "" : undefined} style={{ "--more": `${wide(more)}em` } as CSSProperties}>
    <div ref={ref} id={id} className="mw-why-in" data-open={open ? "" : undefined} style={lines && !open ? ({ "--lines": lines } as CSSProperties) : undefined} data-fold={lines && !open ? "" : undefined}
      // Whoever comes along with the Tab key must not land on a word they cannot see.
      onFocus={(e) => { if (lines && !open && e.target instanceof HTMLElement && e.target.offsetTop + 8 > e.currentTarget.clientHeight && e.currentTarget.clientHeight) setOpen(true); }}>{typeof children === "string" ? spoken(children) : together(children, false)}</div>
    {lines && (long || open) ? <Gold small onPress={() => setOpen(!open)} expanded={open}>{open ? said("less") : more}</Gold> : null}
  </div>;
}
