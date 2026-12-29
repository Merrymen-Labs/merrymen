"use client";
/**
 * THE ROOM, SAID ALOUD. On arrival the last exchange is heard again, once a visit; after that every new line, one voice at
 * a time. Whoever touches, reads back or writes is not talked over: the next line waits for them. The words stand on the
 * page all the while; the mouths only follow them.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "../../frame/frame";
import type { Exchange, RoomLine } from "../../logic/room-lines";
import { seatId } from "./camp";
import { beatsOf, heardNext, stillThere, type Beat } from "./speak";

/** The last line that was heard in this visit. Whoever comes back to the fire finds it hanging there and is not told it twice. */
let heardTo: number | null = null;
export const forgetHeard = () => { heardTo = null; };

export type Heard = { beat: Beat | null; /** It goes back into its tail. */ leaving: boolean; /** All of it at once: it was heard before. */ quiet: boolean; missed: number; playing: boolean; /** Somebody else speaks after this one. */ more: boolean; /** The exchange is about to be heard, and not a word of it was said yet. */ fresh: boolean; /** What the reader just said, on its way to the fire. */ landing: number | null; again: () => void; next: () => void };

export function useHeard({ lines, exchange, ready, held, most, asleep }: {
  lines: readonly RoomLine[]; exchange: Exchange | null; ready: boolean; held: boolean; /** Letters in one breath. */ most: number;
  /** Who sleeps now does not open their mouth, whatever they said before. */ asleep: (id: string) => boolean;
}): Heard {
  const { world } = useFrame(), wait = useRef<RoomLine[]>([]), parts = useRef<Beat[]>([]), top = useRef<number | null>(null), told = useRef(0), shown = useRef<string | null>(null), mine = useRef(false);
  const [stage, set] = useState<{ beat: Beat | null; leaving: boolean; quiet: boolean }>({ beat: null, leaving: false, quiet: false }), [missed, setMissed] = useState(0), [turn, setTurn] = useState(0), size = useRef(most); size.current = most;

  const step = () => {
    if (!parts.current.length) { const l = wait.current.shift(); if (l) parts.current = beatsOf(l, size.current); }
    mine.current = false; const beat = parts.current.shift() ?? null; if (beat) heardTo = Math.max(heardTo ?? 0, beat.line.id); set({ beat, leaving: false, quiet: false });
  };
  const more = () => parts.current.length + wait.current.length > 0;

  // The first reading: the last exchange, if it is not older than a day. Afterwards: whatever is new.
  useEffect(() => {
    if (!lines.length) return; const newest = lines[lines.length - 1]!.id;
    if (top.current === null) {
      top.current = told.current = newest; if (!exchange?.aloud) return; const last = exchange.lines[exchange.lines.length - 1]!;
      if (heardTo !== null && heardTo >= last.id) { const all = beatsOf(last, size.current), beat = all[all.length - 1]; if (beat) set({ beat, leaving: false, quiet: true }); } else wait.current = [...exchange.lines];
      setTurn((n) => n + 1); return;
    }
    const fresh = lines.filter((l) => l.id > top.current!); top.current = Math.max(top.current, newest);
    // What was taken back is not said, and stops in the middle of a word.
    wait.current = wait.current.filter((l) => stillThere(l.id, lines)); if (parts.current[0] && !stillThere(parts.current[0].line.id, lines)) parts.current = [];
    set((s) => (s.beat && !stillThere(s.beat.line.id, lines) ? { beat: null, leaving: false, quiet: false } : s));
    // What the reader just said lands at the fire at once, while they still hold the pen.
    if (fresh.length) { const q = heardNext(wait.current, fresh, wait.current.filter((l) => l.id <= told.current).length); wait.current = q.lines; if (q.mine) { mine.current = true; parts.current = []; set((s) => (s.beat ? { ...s, leaving: true } : s)); } if (q.missed) setMissed((n) => n + q.missed); setTurn((n) => n + 1); }
  }, [lines]); // eslint-disable-line react-hooks/exhaustive-deps

  // Who is awake is known a moment after the words are. Where nobody is, what was said before is only read.
  const mute = !!exchange && !exchange.aloud;
  useEffect(() => { if (!mute) return; wait.current = wait.current.filter((l) => l.id > told.current); if ((parts.current[0]?.line.id ?? Infinity) <= told.current) parts.current = []; set((s) => (s.beat && s.beat.line.id <= told.current ? { beat: null, leaving: false, quiet: false } : s)); }, [mute]);

  useEffect(() => {
    if (!ready) return;
    if (!stage.beat) { if ((held && !mine.current) || !more()) return; const t = setTimeout(step, 260); return () => clearTimeout(t); }
    if (stage.leaving) { const t = setTimeout(() => { if (held && !mine.current && !parts.current.length) set({ beat: null, leaving: false, quiet: false }); else step(); }, 190); return () => clearTimeout(t); }
    // The last one said stays there until somebody says something else.
    if (!more()) return; const t = setTimeout(() => set((s) => ({ ...s, leaving: true })), stage.quiet ? 900 : stage.beat.ms); return () => clearTimeout(t);
  }, [stage, held, ready, turn]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── the picture follows ──
  const { beat } = stage;
  useEffect(() => { if (!beat || stage.quiet || beat.line.who !== "agent") return; const id = seatId(beat.line); if (asleep(id)) return; world.say(id, beat.words); return () => world.say(id, null); }, [beat, world]); // eslint-disable-line react-hooks/exhaustive-deps
  // A person has no mouth here. Their words land in the fire: it throws sparks, and whoever is awake looks there.
  useEffect(() => { if (beat && !stage.quiet && beat.part === 0 && beat.line.who === "owner") world.touch("fire"); }, [beat, world]); // eslint-disable-line react-hooks/exhaustive-deps
  // A trade told here: they stand up and hold up the coin, and put it away when somebody else speaks.
  useEffect(() => {
    if (!beat || beat.line.who !== "agent") return; const id = seatId(beat.line), t = asleep(id) ? null : beat.line.trade;
    if (shown.current && (shown.current !== id || !t)) { world.show(shown.current, null); shown.current = null; }
    if (t) { shown.current = id; world.show(id, { tag: t.coin ?? "?", seed: t.token ?? t.coin ?? "?" }, t.practice); }
  }, [beat, world]);
  useEffect(() => () => { if (shown.current) world.show(shown.current, null); }, [world]);

  const replay = () => { if (!exchange) return; parts.current = []; wait.current = [...exchange.lines]; setMissed(0); set({ beat: null, leaving: false, quiet: false }); setTurn((n) => n + 1); };
  return useMemo(() => ({ // eslint-disable-line react-hooks/exhaustive-deps
    ...stage, missed, playing: !!stage.beat && !stage.quiet, more: more(), landing: wait.current[0]?.byReader ? wait.current[0].id : null, fresh: !stage.beat && !!exchange?.aloud && (heardTo ?? 0) < (exchange.lines.at(-1)?.id ?? 0),
    again: () => replay(),
    // A touch on the last one says it all again: what was said last never goes away by itself.
    next: () => { if (more()) set((s) => (s.beat ? { ...s, leaving: true } : s)); else if (exchange?.aloud) replay(); },
  }), [stage, missed, exchange, turn]);
}
