"use client";
/**
 * THE QUILL: a line of ink to write on. The pen goes where the writing ends.
 *
 * Whoever writes keeps their place: whatever the page does with the words, the caret and the scroll stay where the
 * hand left them. A secret goes in and is never shown again, nor written anywhere in the page.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { useCalm } from "./calm";
import { Bounce, clamp, f1, move, onSize, rest, ruled, useLatest } from "./hand";
import { useSaid } from "./said";
import { play } from "./sound";
import { Touch, cx } from "./touch";

const VANE = "M46 62C34 44 36 24 48 8L56 11L53 1C62 -13 75 -23 90 -29C96 -4 92 16 82 32L74 29L77 38C71 47 64 53 55 58L58 47L48 56Z";
/** A goose feather: long, bent, with three nicks in it. */
export function Feather() { return <g strokeLinecap="round" strokeLinejoin="round"><path d="M42 82C46 58 54 26 74 -14" fill="none" stroke="#120f12" strokeWidth={8} /><path d={VANE} fill="#fff6e6" stroke="#120f12" strokeWidth={4} /><path d="M50 56C56 28 66 2 90 -29C96 -4 92 16 82 32L74 29L77 38C71 47 64 53 55 58L58 47Z" fill="#ff7a59" /><path d={VANE} fill="none" stroke="#120f12" strokeWidth={4} /><path d="M42 82C46 58 54 26 78 -14" fill="none" stroke="#d9b48a" strokeWidth={3} /></g>; }
const REST = ruled(1500, 2, 1.5, 6), LIVE = ruled(1500, 5, 1.7, 6);

export type QuillProps = {
  value: string; onChange: (value: string) => void; label: string; placeholder?: string; max?: number; /** Grows up to so many lines. */ lines?: number; secret?: boolean; onSend?: () => void; error?: ReactNode; disabled?: boolean; why?: ReactNode;
  inputMode?: "text" | "decimal" | "numeric" | "email" | "tel" | "url" | "search"; /** The label is only for the ear. */ quiet?: boolean; short?: boolean; id?: string; name?: string; autoComplete?: string; autoFocus?: boolean; sendLabel?: string; busy?: boolean; hint?: ReactNode; onBlur?: () => void; onFocus?: () => void;
  /** An address, a ticker, a name on X: written as it stands, so the phone neither makes a capital of it nor corrects it. What begins with 0x is one by itself. */ code?: boolean;
};
type Field = HTMLInputElement | HTMLTextAreaElement;

export function Quill({ value, onChange, label, placeholder, max, lines, secret, onSend, error, disabled, why, inputMode, quiet, short, id, name, autoComplete, autoFocus, sendLabel, busy, hint, onBlur, onFocus, code }: QuillProps) {
  const said = useSaid(), calm = useCalm(), auto = useId(), own = id ?? auto, many = !!lines && lines > 1 && !secret, el = useRef<Field>(null), end = useRef<HTMLElement>(null), pen = useRef<HTMLSpanElement>(null), [count, setCount] = useState(0);
  const at = useRef({ start: 0, end: 0, top: 0, left: 0, text: value, prop: value }), hand = useRef({ x: new Bounce(0, 0, 17, 0.6), y: new Bounce(0, 0, 20, 0.7), r: new Bounce(0, 0, 15, 0.36), on: false, seen: false }), latest = useLatest({ calm, value });

  // ── the caret stays ───────────────────────────────────────────────────────
  const mark = (f: Field) => { const a = at.current; try { a.start = f.selectionStart ?? a.start; a.end = f.selectionEnd ?? a.end; } catch { /* some fields have no caret to ask */ } a.top = f.scrollTop; a.left = f.scrollLeft; };
  // While the page has not caught up with the writing, a moved caret is the page's doing and not the writer's.
  const noted = (e: SyntheticEvent<Field>) => { if (at.current.text === latest.current.value) mark(e.currentTarget); };
  useLayoutEffect(() => {
    const f = el.current, a = at.current; if (!f) return; if (secret) { if (value === "" && f.value !== "") { f.value = ""; setCount(0); } return; }
    if (a.prop !== value) { a.prop = value; const mine = a.text !== value && !a.text.startsWith(value) && !value.startsWith(a.text) && a.text.toLowerCase() !== value.toLowerCase(); a.text = value; if (f.ownerDocument.activeElement === f && !mine) { const s = Math.min(a.start, value.length), n = Math.min(a.end, value.length); try { if (f.selectionStart !== s || f.selectionEnd !== n) f.setSelectionRange(s, n); } catch { /* no caret here */ } if (f.scrollTop !== a.top) f.scrollTop = a.top; if (f.scrollLeft !== a.left) f.scrollLeft = a.left; } }
  }, [value, secret]);

  // ── the pen follows ───────────────────────────────────────────────────────
  const paint = () => { const h = hand.current; if (pen.current) pen.current.style.transform = `translate(${f1(h.x.x)}px,${f1(h.y.x)}px) rotate(${f1(h.r.x)}deg)`; };
  const tick = useRef((dt: number) => { const h = hand.current; if (!pen.current) return false; h.x.step(dt); h.y.step(dt); h.r.step(dt); paint(); return !h.x.still || !h.y.still || !h.r.still; });
  const aim = (kick = 0) => {
    const f = el.current, h = hand.current; if (!f || !pen.current) return; const wide = f.offsetWidth, m = end.current;
    if (h.on) { h.x.to = secret ? clamp(6 + f.value.length * 10.5, 0, wide - 34) : clamp((m?.offsetLeft ?? 0) - f.scrollLeft + 3, 0, wide - 34); h.y.to = many ? clamp((m?.offsetTop ?? 0) - f.scrollTop, 0, Math.max(0, f.offsetHeight - 34)) : 0; h.r.to = 0; } else { h.x.to = Math.max(0, wide - 34); h.y.to = many ? Math.max(0, f.offsetHeight - 50) : 0; h.r.to = 13; }
    if (!h.seen || latest.current.calm) { h.seen = !!wide; h.x.jump(); h.y.jump(); h.r.jump(); paint(); return; } h.r.v += kick; move(tick.current);
  };
  useLayoutEffect(() => { aim(); }); useEffect(() => { const t = tick.current; return () => rest(t); }, []);
  useEffect(() => { const f = el.current; return f ? onSize(f, () => aim()) : undefined; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const said1 = (f: Field) => { if (disabled) return; const t = f.value; at.current.text = t; mark(f); if (secret) setCount([...t].length); play("scratch"); onChange(t); aim(((t.length % 3) - 1) * 70 + 24); };
  const length = secret ? count : [...value].length, left = max ? max - length : null, near = left !== null && length >= max! * 0.9, empty = secret ? count === 0 : value.trim() === "", send = () => { if (!onSend || empty || disabled || busy) return; play("whoosh"); onSend(); };
  // How much room is left belongs to the field and is read with it. Told by itself it would talk over every letter.
  const told = [error ? `${own}-e` : "", hint ? `${own}-h` : "", near ? `${own}-c` : "", disabled && why ? `${own}-w` : ""].filter(Boolean).join(" ") || undefined;
  const common = {
    id: own, name, className: "mw-ink-text", placeholder, maxLength: max, inputMode, autoFocus, "aria-label": quiet ? label : undefined, "aria-invalid": error ? true : undefined, "aria-describedby": told, "aria-disabled": disabled || undefined, readOnly: disabled || undefined, ...(code || placeholder?.startsWith("0x") ? { autoCapitalize: "off", autoCorrect: "off", spellCheck: false } : {}), enterKeyHint: onSend ? ("send" as const) : undefined,
    onSelect: noted, onKeyUp: noted, onScroll: (e: SyntheticEvent<Field>) => { noted(e); aim(); }, onFocus: () => { hand.current.on = true; aim(90); onFocus?.(); }, onBlur: () => { hand.current.on = false; aim(-60); onBlur?.(); },
    onKeyDown: (e: React.KeyboardEvent<Field>) => { if (e.key !== "Enter" || !onSend || e.shiftKey || e.altKey || e.nativeEvent.isComposing || e.keyCode === 229) return; e.preventDefault(); send(); },
  };
  return <div className={cx("mw-quill", !!error && "mw-wrong", disabled && "mw-off", short && "mw-quill-short", many && "mw-quill-many", !!onSend && "mw-quill-sends")}>
    {!quiet && <label htmlFor={own} className="mw-quill-l">{label}</label>}
    <div className="mw-quill-f">
      <div className="mw-quill-w" style={many ? ({ "--lines": lines } as React.CSSProperties) : undefined}>
        {secret ? <input {...common} ref={(n) => { el.current = n; }} type="password" autoComplete={autoComplete ?? "off"} autoCapitalize="off" autoCorrect="off" spellCheck={false} data-1p-ignore="" data-lpignore="true" defaultValue="" onChange={(e) => said1(e.currentTarget)} />
          : many ? <textarea {...common} ref={(n) => { el.current = n; }} rows={1} value={value} onChange={(e) => said1(e.currentTarget)} /> : <input {...common} ref={(n) => { el.current = n; }} type="text" autoComplete={autoComplete ?? "off"} value={value} onChange={(e) => said1(e.currentTarget)} />}
        {/* the same words once more, unseen: they say how tall the paper must be, and where the pen stands */}
        {!secret && <span className="mw-quill-twin" aria-hidden="true" data-text={value}><i ref={end} /></span>}
        <svg className="mw-ink-line mw-ink-rest" viewBox="0 0 1500 12" preserveAspectRatio="xMinYMid slice" aria-hidden="true" focusable="false"><path d={REST} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" /></svg><svg className="mw-ink-line mw-ink-live" viewBox="0 0 1500 12" preserveAspectRatio="xMinYMid slice" aria-hidden="true" focusable="false"><path d={LIVE} fill="none" stroke="currentColor" strokeWidth={3.6} strokeLinecap="round" /></svg>
        <span ref={pen} className="mw-pen" aria-hidden="true"><svg viewBox="38 -34 62 120" focusable="false"><Feather /></svg></span>
      </div>
      {onSend && <Touch onPress={send} label={sendLabel ?? said("send")} disabled={empty || disabled} busy={busy} className="mw-send" sound="whoosh"><svg viewBox="0 0 56 44" aria-hidden="true" focusable="false"><path d="M6 23L44 22" fill="none" stroke="#120f12" strokeWidth={10} strokeLinecap="round" /><path d="M6 23L44 22" fill="none" stroke="#c98f55" strokeWidth={4.4} strokeLinecap="round" /><path d="M17 21L11 9H2L8 21Z" fill="#e8394a" stroke="#120f12" strokeWidth={3} strokeLinejoin="round" /><path d="M17 25L11 37H2L8 25Z" fill="#fff6e6" stroke="#120f12" strokeWidth={3} strokeLinejoin="round" /><path d="M54 22L36 11L40 22L36 33Z" fill="#dfe6ee" stroke="#120f12" strokeWidth={3} strokeLinejoin="round" /></svg></Touch>}
    </div>
    <div className="mw-quill-u">{error ? <p id={`${own}-e`} role="alert" className="mw-quill-e">{error}</p> : hint ? <p id={`${own}-h`} className="mw-quill-h">{hint}</p> : <span />}{near ? <span id={`${own}-c`} className="mw-quill-c">{said("left", Math.max(0, left!))}</span> : null}</div>
    {disabled && why ? <span id={`${own}-w`} className="mw-reason">{why}</span> : null}
  </div>;
}
