"use client";
/**
 * THE FRAME ROUND EVERY PLACE. One world, one hill, one row. It knows where we are (from the address and nothing else),
 * how to go somewhere, and how to go back; places draw into it with `InSky`, `OnHill` and `Pin`.
 */
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { goTo, isScreenPath } from "@/terminal/navigate";
import { signingFrom } from "../logic/signed-from";
import { lowOf, WIDE, type Low, type World } from "../engine/api";
import { FollowWith, useCalm } from "../kit";
import { hereOf, upFrom, type Here } from "../logic/place";
import type { Shell } from "../logic/useShell";
import { Door } from "./door";

/** Where the hill's edge is, in page pixels from the top. It changes with every scrolled pixel, so nobody is redrawn for it: listen. */
export class Edge {
  y = 0; private readonly ears = new Set<(y: number) => void>();
  set(y: number) { if (y === this.y) return; this.y = y; for (const f of this.ears) f(y); }
  hear(f: (y: number) => void) { this.ears.add(f); return () => { this.ears.delete(f); }; }
}
export type Touched = (id: string | null, x: number, y: number) => boolean | void;
export type Frame = {
  /** Two halves beside each other: the world on the left, the hill as a wall on the right. */
  wide: boolean; calm: boolean; w: number; h: number;
  /** The page as the server sent it, and as it is until the first script has run: `w` and `h` are a guess then, so heights belong into the stylesheet's own units. */
  sent: boolean;
  /** "phone": the hill rises from below. A wide window has two shapes: "low" on Home's front page, the whole evening with the hill along its foot; "wall" everywhere else, the hill beside the world. */
  lay: "phone" | "low" | "wall";
  /** How low a phone's window is: 0 as high as the phone, 1 what the bars of a browser leave of it (most of them), 2 very low. On Home he stands beside the number then (`side` of his shot), at seven or at five and a half tenths of the width. */
  low: Low;
  /** On a wide window: how much of its right side the hill takes, and how much of its foot belongs to the page. Both 0 on a phone. */
  wall: number; ground: number;
  /** On the wide Home: how much the words along its foot need. The hill is as high as that. */
  dig(px: number): void;
  here: Here;
  /** What this site has at all, as its server says. A door nobody can go through is not drawn. */
  offered: { solana: boolean; perps: boolean; finder: boolean };
  /** Always there, also before the country is drawn and where it cannot be. */
  world: World;
  /** An address of ours opens in place, in one history step; any other is an ordinary link. */
  go(href: string, how?: { replace?: boolean; load?: boolean }): void;
  /** One step back: the page before this one, or the front of the place when there is none. */
  back(): void;
  /** While something is being signed nothing closes and nothing goes anywhere: the window asks before it goes, and the browser's own Back comes back here. Whoever left would never read how it ended. Returns how to let go. */
  lock(why: string): () => void; locked: string | null;
  /** Said once by a screen reader. */
  tell(words: string): void;
  /** A tap on the picture: the id under the finger, or null. The one who asked last is asked first; true means it was theirs. */
  onTouch(f: Touched): () => void; touched: Touched;
  edge: Edge;
  /** How far down each address was read, which of its links was followed, and whether we came back to it. */
  memory: { down: Map<string, number>; from: Map<string, string>; back: boolean };
};
const FrameCtx = createContext<Frame | null>(null), OwnerCtx = createContext<Shell | null>(null);
export function useFrame(): Frame { const f = useContext(FrameCtx); if (!f) throw new Error("useFrame() outside the frame"); return f; }
export function useWorld(): World { return useFrame().world; }
/** The page stays while `on`. */
export function useStay(on: boolean, why: string): void { const { lock } = useFrame(); useEffect(() => (on ? lock(why) : undefined), [on, why, lock]); }
/** Who is here and everything that was read about them: the names of `useShell`. */
export function useOwner(): Shell { const s = useContext(OwnerCtx); if (!s) throw new Error("useOwner() outside the frame"); return s; }
export function OwnerIs({ shell, children }: { shell: Shell; children: ReactNode }) { return <OwnerCtx.Provider value={shell}>{children}</OwnerCtx.Provider>; }

/** Taps on the picture while this is on the page. */
export function useTouched(f: Touched) { const { onTouch } = useFrame(), now = useRef(f); now.current = f; useEffect(() => onTouch((...a) => now.current(...a)), [onTouch]); }

/** The hill along the foot of the wide Home: a third of the window, more where the words need more, and never so high that nobody has room to stand. */
export const groundOf = (h: number, need: number) => Math.round(Math.max(Math.min(312, Math.max(256, h * 0.316)), Math.min(need, h * 0.62)));
const MOVED = "merrymen:moved", listen = (f: () => void) => { for (const e of ["hashchange", "popstate", MOVED]) window.addEventListener(e, f); return () => { for (const e of ["hashchange", "popstate", MOVED]) window.removeEventListener(e, f); }; };
const useHash = () => useSyncExternalStore(listen, () => window.location.hash, () => "");
const grown = (f: () => void) => { window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); };
/** The window, as "390x844": one string, so that nobody is redrawn for nothing. The server can only guess, by the kind of machine that asks. */
export type Seen = "phone" | "wide";
const useWindow = (seen: Seen) => { const s = useSyncExternalStore(grown, () => `${window.innerWidth}x${window.innerHeight}x${lowOf()}`, () => (seen === "wide" ? "1440x900x0x" : "390x844x0x")).split("x"); return [Number(s[0]), Number(s[1]), s.length > 3, Number(s[2]) as Low] as const; };

export function Framed({ solana, perps, finder = false, seen = "phone", children }: { solana: boolean; perps: boolean; finder?: boolean; seen?: Seen; children: ReactNode }) {
  // First of all, because whoever listens first is told first: a page that is drawn again by Back asks at once whether it was Back.
  const [memory] = useState(() => ({ down: new Map<string, number>(), from: new Map<string, string>(), back: false })), steps = useRef(0);
  useEffect(() => { const back = () => { memory.back = true; steps.current = Math.max(0, steps.current - 1); }; window.addEventListener("popstate", back, true); return () => window.removeEventListener("popstate", back, true); }, [memory]);
  const path = usePathname() ?? "/", query = useSearchParams()?.toString() ?? "", hash = useHash(), calm = useCalm(), [w, h, sent, low] = useWindow(seen), wide = w >= WIDE, [deep, dig] = useState(0);
  const here = useMemo(() => hereOf(path, hash, query, { solana, perps }), [path, hash, query, solana, perps]);
  const offered = useMemo(() => ({ solana, perps, finder }), [solana, perps, finder]);
  const lay = !wide ? "phone" as const : here.place === "home" && (here.page === "" || here.page === "stop") ? "low" as const : "wall" as const, wall = lay === "wall" ? Math.round(Math.min(520, Math.max(400, w * 0.37))) : 0, ground = lay === "wall" ? 112 : lay === "low" ? groundOf(h, sent ? 0 : deep) : 0;
  const [door] = useState(() => new Door()), [edge] = useState(() => new Edge());
  const [locked, setLocked] = useState<string | null>(null), locks = useRef(new Map<symbol, string>()), said = useRef<HTMLParagraphElement>(null), quiet = useRef<ReturnType<typeof setTimeout>>(undefined), ears = useRef<Touched[]>([]);
  // `steps` are our own in this visit. Without one, Back must not leave the app: it goes up instead.
  const now = useRef(here); now.current = here;
  const tell = useCallback((words: string) => { const p = said.current; if (!p) return; p.textContent = ""; clearTimeout(quiet.current); requestAnimationFrame(() => { p.textContent = words; }); quiet.current = setTimeout(() => { p.textContent = ""; }, 9000); /* heard once: whoever reads the page later, or signs in later, does not find it still standing there */ }, []);
  const go = useCallback((href: string, how: { replace?: boolean; load?: boolean } = {}) => {
    const why = [...locks.current.values()].at(-1); if (why) { tell(why); return; }
    // A renewal always starts from a page that was really loaded: nothing of an earlier signature is left in it.
    const renews = /^\/grant(\?[^#]*)?#resign$/.test(href); if (renews) signingFrom(window.location.pathname + window.location.hash);
    if (how.load || renews || !isScreenPath(href)) { window.location.assign(href); return; }
    if (new URL(href, window.location.href).href === window.location.href) { window.dispatchEvent(new Event(MOVED)); return; }
    memory.back = false; memory.from.set(window.location.pathname, href); if (how.replace) window.history.replaceState(null, "", href); else { steps.current++; goTo(href); } window.dispatchEvent(new Event(MOVED));
  }, [memory, tell]);
  const back = useCallback(() => { const why = [...locks.current.values()].at(-1); if (why) { tell(why); return; } if (steps.current > 0) window.history.back(); else go(upFrom(now.current), { replace: true }); }, [go, tell]);
  const held = useRef<(() => void) | null>(null);
  const lock = useCallback((why: string) => {
    const k = Symbol(), last = () => [...locks.current.values()].at(-1) ?? null; locks.current.set(k, why); setLocked(why);
    if (!held.current) {
      const at = window.location.href, ask = (e: BeforeUnloadEvent) => e.preventDefault(), back = () => { window.history.pushState(null, "", at); const w = last(); if (w) tell(w); };
      window.addEventListener("beforeunload", ask); window.addEventListener("popstate", back); held.current = () => { window.removeEventListener("beforeunload", ask); window.removeEventListener("popstate", back); };
    }
    // Let go at once and not with the next picture: what comes after a signature is often a page that is really loaded.
    return () => { locks.current.delete(k); if (!locks.current.size) { held.current?.(); held.current = null; } setLocked(last()); };
  }, [tell]);
  const onTouch = useCallback((f: Touched) => { ears.current.unshift(f); return () => { ears.current = ears.current.filter((x) => x !== f); }; }, []);
  const touched = useCallback<Touched>((...a) => { for (const f of ears.current) if (f(...a)) return true; return false; }, []);
  const frame = useMemo<Frame>(() => ({ wide, calm, w, h, sent, lay, low, wall, ground, dig, here, offered, world: door, go, back, lock, locked, tell, onTouch, touched, edge, memory }), [wide, calm, w, h, sent, lay, low, wall, ground, here, offered, door, go, back, lock, locked, tell, onTouch, touched, edge, memory]);
  return <FrameCtx.Provider value={frame}><FollowWith follow={(href) => { if (href.startsWith("#")) return false; go(href); }}>{children}<p ref={said} className="mw-sr" role="status" aria-live="polite" /></FollowWith></FrameCtx.Provider>;
}
