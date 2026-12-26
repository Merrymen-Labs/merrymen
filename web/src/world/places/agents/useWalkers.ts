"use client";
/**
 * WHO IS ON THE PATH. The newest few walk in one after the other, once, each with their coin and their own words. Whoever
 * touches one of them, a row, or scrolls away takes the picture over, and from then on nobody comes unasked.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Seat } from "../../engine/api";
import { useFrame } from "../../frame/frame";
import { useLatest } from "../../kit/hand";
import type { NewsRow, PracticeFold } from "../../logic/news-rows";
import type { Look } from "../../look";
import { actsOf, flat, type Act } from "./acts";
import { useAlone } from "./alone";
import { beatMs } from "./speak";
import { useStill } from "./still";

const MANY = 5, REST = 3400;
export type Walkers = { act: Act | null; /** What the picture calls them: the reader's own is "me". */ id: string | null; /** They stand there now. */ arrived: boolean; words: string | null; /** Which breath of their words. */ part: number; many: number; next: () => void; bring: (rowId: string) => void; clear: () => void };

export function useWalkers({ rows, look, mine, most, mute, held }: { rows: readonly (NewsRow | PracticeFold)[]; look: (slug: string) => Look; mine: string | null; /** Letters in one breath. */ most: number; /** No room for words in the picture. */ mute: boolean; /** The picture is not looked at. */ held: boolean }): Walkers {
  const { world, calm } = useFrame(), acts = useMemo(() => actsOf(rows, MANY, most), [rows, most]), [on, setOn] = useState<string | null>(null), [asked, setAsked] = useState(false);
  const act = useMemo(() => (on === null ? null : actsOf(flat(rows).filter((r) => r.id === on), 1, most)[0] ?? null), [on, rows, most]) ?? acts[0] ?? null, slug = act?.who.slug ?? null, id = slug && slug === mine ? "me" : slug, face = slug ? look(slug) : null, row = act?.row.id ?? null;
  const seat = useMemo<Seat | null>(() => (slug && face ? { id: slug, look: face, doing: "awake", ...(slug === mine ? { mine: true } : {}) } : null), [slug, face, mine]); useAlone("path", seat);

  // Whoever was not here a moment ago walks in; the same one with another coin already stands there.
  const last = useRef<{ row: string | null; slug: string | null; walks: boolean }>({ row: null, slug: null, walks: false }); if (last.current.row !== row) last.current = { row, slug, walks: slug !== last.current.slug && slug !== mine };
  const arrived = useStill(id, row ?? "", last.current.walks) && !!act, [at, setAt] = useState<{ row: string | null; part: number }>({ row: null, part: 0 }), part = at.row === row ? at.part : 0, words = (!mute && act?.breaths[part]) || null, more = !mute && !!act && part < act.breaths.length - 1;
  useEffect(() => { if (!id || !arrived || !act?.coin) return; world.show(id, act.coin, act.practice); return () => world.show(id, null); }, [world, id, arrived, row]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!id || !words || !arrived || !act?.own) return; world.say(id, words); return () => world.say(id, null); }, [world, id, words, arrived, act?.own]);

  const next = useLatest(() => { const i = acts.findIndex((a) => a.row.id === row); setOn(acts[(i + 1) % Math.max(1, acts.length)]?.row.id ?? null); }), round = useRef(0), ready = arrived && !held, many = acts.length;
  // Longer words are said a breath at a time. When all of them were said, the next one comes.
  useEffect(() => {
    if (!ready) return; if (more) { const t = setTimeout(() => setAt({ row, part: part + 1 }), beatMs(words ?? "") + 400); return () => clearTimeout(t); }
    if (calm || asked || many < 2 || round.current >= many) return; const t = setTimeout(() => { if (!document.hidden) { round.current++; next.current(); } }, (words ? beatMs(words) : 0) + REST); return () => clearTimeout(t);
  }, [ready, more, row, part, words, calm, asked, many, next]);
  // Somebody really bought or sold while the page is open: they come in, unless the reader is looking at another one.
  const newest = acts[0]?.row, came = useRef<string | null>(null); useEffect(() => { if (!newest || came.current === newest.id) return; const first = came.current === null; came.current = newest.id; if (!first && newest.arrives && !asked && !held) setOn(newest.id); }, [newest, asked, held]);

  return { act, id, arrived, words, part, many, next: useCallback(() => { setAsked(true); next.current(); }, [next]), bring: useCallback((id: string) => { setAsked(true); setOn(id); }, []), clear: useCallback(() => { setOn(null); setAsked(false); }, []) };
}
