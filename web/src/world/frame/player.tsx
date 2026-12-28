"use client";
/**
 * HE PERFORMS. Once in the house: this reads what is new from what the page already knows, hands it to the one queue
 * (logic/director.ts), and lets every page ask for an act or for quiet. On Home the act is on the land; everywhere else he
 * only looks in, out of his face in the row.
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { feel } from "@/lib/shell";
import { workerSilentSince } from "@/terminal/worker-stale";
import { hush as quieten, ready, silence, spoken } from "../kit/sound";
import { cx, Touch } from "../kit/touch";
import { Director } from "../logic/director";
import { tradesOf } from "../logic/sentence";
import { useLooks } from "../logic/looks";
import { useOwnerNews } from "../logic/useOwnerNews";
import { useRoomNews } from "../logic/useRoomNews";
import { lookOf } from "../look";
import { ACT_LETTERS, ownLine } from "../voice/small";
import { useLines } from "../places/home/lines";
import { useFrame, useOwner } from "./frame";
import { useNow } from "./now";
import { ActingIs, NewsIs, ShowIs, type News, type Show } from "./show";

const drawer = { get(key: string) { try { return localStorage.getItem(key); } catch { return null; } }, set(key: string, text: string) { try { localStorage.setItem(key, text); } catch { /* then it is told again after a new start */ } } };
/** Somebody writes, or a window that is not ours has the floor (a wallet, a sign-in). */
const busy = () => document.hidden || document.documentElement.hasAttribute("data-typing") || document.activeElement?.tagName === "IFRAME" || !!document.querySelector("dialog[open],[role=dialog]");

export function Player({ children }: { children: ReactNode }) {
  const { account, autonomy, mineSlug } = useOwner(), { s, feed, why, stop, owner, nowMs } = useNow(), { here, go, world, locked, tell } = useFrame(), lines = useLines(), front = here.place === "home" && here.page === "";
  const [d] = useState(() => new Director({ act: (a) => { quieten(); /* what is real goes before whatever was being said, and it is over when its sentence is */ if (ownLine(a)) ready([a.line], undefined, ACT_LETTERS); return world.act(a).then(spoken); }, skip: () => { quieten(); world.skip(); }, here: () => world.headAt("me") !== null }, drawer, () => Date.now()));
  const snap = useSyncExternalStore(d.hearIt, () => d.snap, () => d.snap), status = account?.status, now = useRef({ lines, front, go, nowMs }); now.current = { lines, front, go, nowMs };
  d.words = (it) => now.current.lines.aloud(it, Math.max(now.current.nowMs, it.atMs ?? 0));

  // ── what is known ──
  useEffect(() => { d.sit(owner); }, [d, owner]);
  useEffect(() => { d.at(front ? "home" : here.place === "home" && here.page === "talk" ? "talk" : "away"); }, [d, front, here.place, here.page]);
  const silent = workerSilentSince(status), endsIn = autonomy.expiresSoon?.days ?? null, granted = status?.grant?.grantedAt ?? null, heard = status?.workerAliveAt ?? null;
  const room = useRoomNews({ slug: mineSlug, on: front }), look = useLooks([room.answer?.by.slug]); d.face = (by) => (by.slug ? look(by.slug) : lookOf(by.name));
  const thought = useMemo(() => (why?.code === "looked-and-held" && why.at !== null ? { atMs: why.at * 1000, say: why.say } : null), [why]);
  const facts = useMemo(() => ({
    trades: feed ? tradesOf(feed) : null, landed: feed?.landed ?? null, kind: s.kind, practising: autonomy.state === "paper", endsIn, thought, room: { read: room.read, answer: room.answer },
    put: feed ? { net: feed.netContributionsUsdg, known: feed.contributionsKnown === true, landed: feed.landed, energy: feed.trades.flatMap((t) => (t.op === "energy" && t.key ? [t.key] : [])), atMs: Date.now() } : null,
    grantedAt: granted === null ? null : granted * 1000, heardAt: heard === null ? null : heard * 1000, silentSince: silent === null ? null : silent * 1000,
  }), [feed, s.kind, autonomy.state, endsIn, thought, granted, heard, silent, room.read, room.answer]);
  useEffect(() => { d.hear({ ...facts, nowMs: Date.now() }); }, [d, facts, owner]);

  // ── when he may ──
  const serious = locked !== null || stop.phase !== "idle"; useEffect(() => (serious ? d.quiet("serious") : undefined), [d, serious]); useEffect(() => (serious ? silence() : undefined), [serious]);
  useEffect(() => {
    let hush: (() => void) | null = null; const beat = () => { const b = busy(); if (b && !hush) hush = d.quiet("busy"); if (!b && hush) { hush(); hush = null; } if (!document.hidden) d.tick(); };
    const id = setInterval(beat, 400); document.addEventListener("visibilitychange", beat); return () => { clearInterval(id); document.removeEventListener("visibilitychange", beat); hush?.(); };
  }, [d]);
  // Any touch ends the act, and still does what it was meant for. So does Esc.
  const on = snap.playing !== null;
  useEffect(() => {
    if (!on) return; const touch = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.("[data-wind]")) d.skip(); }, key = (e: KeyboardEvent) => { if (e.key !== "Escape") return; e.preventDefault(); d.skip(); };
    document.addEventListener("pointerdown", touch, true); window.addEventListener("keydown", key, true); return () => { document.removeEventListener("pointerdown", touch, true); window.removeEventListener("keydown", key, true); };
  }, [d, on]);
  // News is said once by a screen reader too. What somebody asked for is on the page they are reading.
  const n = snap.playing?.n; useEffect(() => { const p = d.snap.playing; if (p && !p.replay) tell(d.words(p.item, false)); }, [d, n, tell]);
  const peek = snap.peek, tag = peek ? lines.tag(peek) : ""; useEffect(() => { if (tag) tell(tag); }, [tag, tell]);

  // A trade that really happened is felt once in the hand, when he first shows it: acted out, or on the tag beside his face.
  const felt = useRef(new Set<string>()), shown = peek ?? (snap.playing?.replay ? null : snap.playing?.item) ?? null;
  useEffect(() => { if (shown?.trade?.outcome !== "landed" || felt.current.has(shown.key)) return; felt.current.add(shown.key); feel("good"); }, [shown]);

  // ── what pages may ask ──
  const late = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useMemo<Show>(() => ({
    again: (t) => { d.again(t); if (!now.current.front) now.current.go("/home"); }, glance: (t) => { clearTimeout(late.current); if (t) late.current = setTimeout(() => d.again(t, true), 350); },
    kept: (line) => d.kept(line), came: (usd) => d.came(usd), ordered: (id) => d.ordered(id), quiet: (w) => d.quiet(w),
  }), [d]);
  const { wanted } = useOwnerNews({ owner: account?.session.address ?? null, on: status?.exists === true && here.place === "home" });
  const news = useMemo<News>(() => ({ missed: snap.missed, moved: snap.moved, wanted, seen: (w) => d.seen(w) }), [d, snap.missed, snap.moved, wanted]);
  return <ShowIs value={show}><NewsIs value={news}><ActingIs value={snap.playing}>
    <PeekIs value={peek ? { key: peek.key, tag, open: peek.kind === "kept" ? () => d.away() : () => { d.summon(); go("/home"); } } : null}>{children}</PeekIs>
  </ActingIs></NewsIs></ShowIs>;
}

type Peeking = { key: string; tag: string; open(): void } | null;
const PeekCtx = createContext<Peeking>(null), PeekIs = PeekCtx.Provider;
/** He looks in: a tag over his face in the row. The row draws it, because it is his face that holds it. */
export function Peek() {
  const p = useContext(PeekCtx); if (!p) return null;
  return <Touch key={p.key} className={cx("fpeek", "mw-peek")} onPress={p.open} sound="paper"><svg className="fpeek-paper" viewBox="0 0 300 58" preserveAspectRatio="none" aria-hidden="true"><path d="M4 9L40 5L118 8L196 4L262 7L296 5L294 27L297 44L250 47L168 46L158 56L146 46L82 49L6 45L3 28Z" /></svg><span>{p.tag}</span></Touch>;
}
export const usePeeking = () => useContext(PeekCtx) !== null;
