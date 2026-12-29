"use client";
/**
 * THE HORN UNDER A FINGER. Held, it listens, and letting go sends what was said. Slid away, it is thrown away. A short
 * touch is a tap, and what that does the page decides. Whoever cannot hold presses once to begin and once to end; the
 * Enter key, the space bar and a screen reader do that too.
 *
 * Nothing in here knows what the words are for. A press that the system takes away never sends.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { HornArt } from "../../../frame/row";
import type { Horn, HornState } from "../../../frame/tools";
import { hush, play, silence } from "../../../kit";
import { buzz, cx } from "../../../kit/touch";
import { ear, useVoice, type VoiceState } from "../../../logic/useVoice";

/** From here on it is a hold and not a tap. */
export const HOLD_MS = 300;
/** The microphone opens a little earlier, so that the first word is not lost. A tap never opens it. */
export const OPENS_MS = 170;
/** Slid this far it begins to go, and this far it is gone. */
export const GOES = 46, GONE = 106;

export type Ended =
  | "sent" | "thrown" | "tap"
  /** The first time: what happens to a voice has to be read before anything is heard. */
  | "ask"
  /** Something else is still going on, and this press changed nothing. */
  | "nothing";
/** A press like any other; one that has been held long enough before we heard of it; the one that ends a listening begun with a tap; one where nobody can be heard. */
type Kind = "new" | "held" | "end" | "none";

let deaf: (() => void) | null = null;
/**
 * The page may change while the finger is still on the horn, or in the moment it lets go. Where the horn was stands
 * something else then, and it must not take the end of this press for a tap of its own.
 */
export function noTap(fingerIsUp: boolean): void {
  deaf?.(); let t: ReturnType<typeof setTimeout> | null = null; const no = (e: Event) => { e.preventDefault(); e.stopPropagation(); }, soon = () => { t ??= setTimeout(end, 350); };
  const end = () => { if (t) clearTimeout(t); window.removeEventListener("click", no, true); window.removeEventListener("pointerup", soon, true); window.removeEventListener("pointercancel", soon, true); if (deaf === end) deaf = null; };
  deaf = end; window.addEventListener("click", no, true); if (fingerIsUp) soon(); else { window.addEventListener("pointerup", soon, true); window.addEventListener("pointercancel", soon, true); }
}
/** Is it being talked to, or is it about to be? */
export const isOpen = (s: VoiceState) => s.kind === "asking" || s.kind === "listening";
export const artOf = (s: VoiceState): HornState => (s.kind === "asking" ? "asking" : s.kind === "listening" ? "open" : s.kind === "getting" ? "thinking" : "idle");

/** One press, from the finger down to the finger up: on the horn, on a face, or on a key. */
export class Hold {
  over = false; private readonly t0 = Date.now(); private timer: ReturnType<typeof setTimeout> | null = null; private from: { x: number; y: number } | null; private away = 0; private mine = false;
  constructor(private readonly o: { kind: Kind; x?: number; y?: number; /** 0 to 1: how far it has slid away. */ onAway?: (k: number) => void; onEnd: (how: Ended) => void }) {
    this.from = o.x === undefined ? null : { x: o.x, y: o.y ?? 0 };
    if (o.kind === "held") this.open(); else if (o.kind === "new") this.timer = setTimeout(() => { this.timer = null; this.open(); }, OPENS_MS);
  }
  private open() { if (isOpen(ear.now())) return; ear.start("hold"); if (ear.now().kind === "consent") this.end("ask"); else this.mine = isOpen(ear.now()); }
  private end(how: Ended) { if (this.over) return; this.over = true; if (this.timer) clearTimeout(this.timer); this.timer = null; if (this.away) this.o.onAway?.(0); this.o.onEnd(how); }
  move(x: number, y: number) {
    if (this.over) return; if (!this.from) { this.from = { x, y }; return; }
    const k = Math.max(0, Math.min(1, (Math.hypot(x - this.from.x, y - this.from.y) - GOES) / (GONE - GOES))); if (k === this.away) return; this.away = k; this.o.onAway?.(k); if (k >= 1) this.throwAway();
  }
  up() {
    if (this.over) return; if (this.away > 0) { this.throwAway(); return; }
    if (this.o.kind === "end") { ear.finish(); this.end("sent"); return; }
    if (this.o.kind === "none" || (this.o.kind === "new" && Date.now() - this.t0 < HOLD_MS)) { if (this.mine) ear.drop(); this.end("tap"); return; }
    if (this.mine) { ear.finish(); this.end("sent"); return; }
    const now = ear.now().kind; this.end(now === "off" || now === "unknown" ? "tap" : "nothing");
  }
  /** Slid away: whatever was heard is gone. */
  private throwAway() { const heard = this.mine || this.o.kind === "end"; if (heard) { ear.drop(); buzz(20); } this.end(heard ? "thrown" : "nothing"); }
  /** Taken away by the system or by the page: never sent. */
  cancel() { if (this.over) return; if (this.mine) ear.drop(); this.end(this.mine ? "thrown" : "nothing"); }
}

export function HornButton({ size, label, endLabel, onEnd, onGoing, className, children, off }: {
  size: number; label: string; /** While it listens. */ endLabel: string; onEnd: (how: Ended) => void;
  /** Slid so far that letting go throws it away. */
  onGoing?: (going: boolean) => void; className?: string; children?: ReactNode;
  /** There is nobody to talk to: a press only says so. */
  off?: boolean;
}) {
  const { state } = useVoice(), art = useRef<Horn | null>(null), hold = useRef<{ id: number; it: Hold } | null>(null), upAt = useRef(0), leaving = useRef(false), [going, setGoing] = useState(false), open = isOpen(state);
  useEffect(() => ear.onLevel((l) => { const h = art.current; if (h && l > h.level) h.level = l; }), []);
  useEffect(() => { if (state.kind === "listening") buzz(12); }, [state.kind]);
  // While somebody holds the horn, nobody speaks into it from this side.
  useEffect(() => (open ? silence() : undefined), [open]);
  // A page that is left hears nothing more. What has been said by then is on its way and stays so.
  useEffect(() => () => { hold.current?.it.cancel(); if (isOpen(ear.now())) ear.drop(); }, []);
  useEffect(() => {
    if (!open) return; const esc = (e: globalThis.KeyboardEvent) => { if (e.key !== "Escape" || e.defaultPrevented) return; e.preventDefault(); e.stopPropagation(); hold.current?.it.cancel(); ear.drop(); play("leaf"); };
    window.addEventListener("keydown", esc, true); return () => window.removeEventListener("keydown", esc, true);
  }, [open]);

  const slid = (k: number) => { const h = art.current; if (h) h.away = k; if (k > 0 !== going) { setGoing(k > 0); onGoing?.(k > 0); } };
  const ended = (how: Ended, finger?: "up" | "down") => { hold.current = null; if (finger) noTap(finger === "up"); setGoing(false); onGoing?.(false); const h = art.current; if (h) { h.down = false; h.away = h.dx.to = h.dy.to = 0; if (how === "sent") h.toot(); } if (how !== "nothing") play(how === "sent" ? "whoosh" : how === "thrown" ? "leaf" : "tick"); onEnd(how); };
  /** Pressed once to begin, and once more to end. */
  const press = () => { hush(); if (off) { ended("tap"); return; } if (isOpen(ear.now())) { ear.finish(); ended("sent"); return; } ear.start("tap"); const now = ear.now().kind; if (now === "consent") ended("ask"); else if (now === "off" || now === "unknown") ended("tap"); };

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button || hold.current) return; hush(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ }
    if (art.current) art.current.down = true;
    const it = new Hold({ kind: off ? "none" : open ? "end" : "new", x: e.clientX, y: e.clientY, onAway: slid, onEnd: (how) => ended(how, leaving.current ? "up" : "down") }); if (!it.over) hold.current = { id: e.pointerId, it };
  };
  const mine = (e: PointerEvent) => (hold.current?.id === e.pointerId ? hold.current.it : null);
  const move = (e: PointerEvent<HTMLButtonElement>) => { const it = mine(e); if (!it) return; it.move(e.clientX, e.clientY); const h = art.current; if (!h || it.over) return; const r = e.currentTarget.getBoundingClientRect(); h.dx.to = Math.max(-34, Math.min(34, (e.clientX - r.left - r.width / 2) * 0.4)); h.dy.to = Math.max(-30, Math.min(10, (e.clientY - r.top - r.height / 2) * 0.4)); };
  const up = (e: PointerEvent) => { upAt.current = Date.now(); leaving.current = true; mine(e)?.up(); leaving.current = false; }, lost = (e: PointerEvent) => { upAt.current = Date.now(); leaving.current = true; mine(e)?.cancel(); leaving.current = false; };
  return <button type="button" className={cx("mw-touch", "t-horn", className)} aria-label={open ? endLabel : label} aria-pressed={open} aria-busy={state.kind === "getting" || undefined} data-on={open || undefined} data-going={going || undefined}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={lost} onContextMenu={(e: MouseEvent) => e.preventDefault()}
    // A finger is told apart above; its click says nothing new. What is left are the keyboard and a screen reader.
    onClick={(e) => { if (e.detail === 0 || Date.now() - upAt.current > 700) press(); }} onKeyDown={(e: KeyboardEvent) => { if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault(); }}>
    <HornArt state={going ? "idle" : artOf(state)} size={size} horn={art} />{children}
  </button>;
}
