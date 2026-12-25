"use client";
/**
 * WHAT IS UNDER EVERY DRAWN THING: an ordinary button or an ordinary link. It gives way under the finger for long
 * enough to be seen, it never fires when it is off, and when it is off it can still be reached, so its reason is read.
 */
import { createContext, useContext, useId, useLayoutEffect, useRef, type AnchorHTMLAttributes, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { play, type SoundName } from "./sound";

/** How the app goes somewhere without loading a new page. Without one, a link is simply a link. */
export type Follow = (href: string) => boolean | void;
const Way = createContext<Follow | null>(null);
export function FollowWith({ follow, children }: { follow: Follow; children: ReactNode }) { return <Way.Provider value={follow}>{children}</Way.Provider>; }

export const buzz = (ms: number) => { try { globalThis.navigator?.vibrate?.(ms); } catch { /* not here */ } };
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Down under the finger, and up again no sooner than an eye can follow. */
export function sink(el: HTMLElement, held = true) {
  const t = Date.now(); el.dataset.down = ""; let gone = false;
  const up = () => { if (gone) return; gone = true; for (const n of ["pointerup", "pointercancel", "keyup", "blur"]) globalThis.window?.removeEventListener(n, up, true); setTimeout(() => { delete el.dataset.down; }, Math.max(0, 130 - (Date.now() - t))); };
  if (held) for (const n of ["pointerup", "pointercancel", "keyup", "blur"]) globalThis.window?.addEventListener(n, up, true); else up();
}
export const yields = {
  onPointerDown: (e: PointerEvent<HTMLElement>) => { if (!e.button && e.currentTarget.getAttribute("aria-disabled") !== "true") sink(e.currentTarget); },
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat && e.currentTarget.getAttribute("aria-disabled") !== "true") sink(e.currentTarget); },
};

export type TouchProps = {
  href?: string; onPress?: () => void; children?: ReactNode; className?: string; style?: CSSProperties; id?: string;
  /** Off, and why. Without a reason it is only off for a moment (busy). */
  disabled?: boolean; busy?: boolean; label?: string; title?: string; sound?: SoundName; current?: boolean | "page" | "step" | "true"; describedBy?: string; pressed?: boolean; expanded?: boolean; controls?: string;
  /** For a switch or a radio: what it is, whether it is chosen, and whether Tab stops here. */
  role?: string; checked?: boolean; tab?: number;
};
export function Touch({ href, onPress, children, className, style, id, disabled, busy, label, title, sound = "tick", current, describedBy, pressed, expanded, controls, role, checked, tab }: TouchProps) {
  const follow = useContext(Way), off = !!(disabled || busy);
  const all = { id, className: cx("mw-touch", className), style, title, "aria-label": label, "aria-describedby": describedBy, "aria-current": current === true ? ("page" as const) : current || undefined, "aria-disabled": off || undefined, "aria-busy": busy || undefined, ...yields };
  if (href !== undefined) {
    const away = /^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(href), extra: AnchorHTMLAttributes<HTMLAnchorElement> = away ? { target: "_blank", rel: "noreferrer" } : {};
    return <a {...all} {...extra} href={off ? undefined : href} role={off ? "link" : undefined} tabIndex={off ? 0 : undefined} onClick={(e: MouseEvent<HTMLAnchorElement>) => {
      if (off) { e.preventDefault(); play("dull"); return; } play(sound); onPress?.();
      // A new tab, a download, a middle finger: those belong to the browser.
      if (!follow || away || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (follow(href) !== false) e.preventDefault();
    }}>{children}</a>;
  }
  return <button type="button" {...all} role={role} aria-checked={checked} tabIndex={tab} aria-pressed={pressed} aria-expanded={expanded} aria-controls={controls} onClick={() => { if (off) { play("dull"); return; } play(sound); onPress?.(); }}>{children}</button>;
}

/** The reason a thing is off, written under it. */
export function Reason({ id, children }: { id: string; children: ReactNode }) { return <span id={id} className="mw-reason">{children}</span>; }
export function useReason(disabled: boolean | undefined, why: ReactNode): { id: string | undefined; reason: ReactNode } { const id = useId(), on = !!disabled && there(why); return { id: on ? id : undefined, reason: on ? <Reason id={id}>{why}</Reason> : null }; }

/** Is there anything to draw? Nought is something: it is an answer, and an answer is never left out. */
export const there = (x: ReactNode) => x !== undefined && x !== null && x !== "" && typeof x !== "boolean";
/** The words in a piece of drawing, for measuring it and for naming it. */
export function plain(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return ""; if (typeof node === "string" || typeof node === "number" || typeof node === "bigint") return String(node);
  if (Array.isArray(node)) return node.map(plain).join(""); const kids = (node as { props?: { children?: ReactNode } }).props?.children; return kids === undefined ? "" : plain(kids);
}
/** Ran once the thing is on the page, and never on the server. */
export function useOnPage<T extends HTMLElement>(f: (el: T) => void | (() => void)) { const r = useRef<T>(null), g = useRef(f); g.current = f; useLayoutEffect(() => (r.current ? g.current(r.current) ?? undefined : undefined), []); return r; }
