"use client";
/**
 * WHO SITS ROUND THE FIRE. The room says who is there and who is awake, and that is all the picture gets: nobody is
 * seated who is not in the room, nobody nods or laughs, and who is not known to sleep is not drawn asleep.
 */
import { useEffect, useMemo, useRef } from "react";
import type { Seat } from "../../engine/api";
import { useFrame } from "../../frame/frame";
import { useGuest } from "../../frame/him";
import { useLooks } from "../../logic/looks";
import { seatsOf, type Here, type Person, type RoomLine } from "../../logic/room-lines";
import { lookOf, type Look } from "../../look";

/** Whoever has no agent of their own here: the picture needs somebody before it is drawn at all, and the fire hides this one behind the trees. */
const NOBODY = lookOf("");

/** One of them, as the picture calls them: by their page, or without one by their name. */
export const seatId = (p: { slug: string | null; name: string }): string => p.slug ?? `name:${p.name}`;
const doing = (p: Person): Seat["doing"] => (p.awake === false ? "asleep" : p.mine && p.words ? "quiet" : "awake");

export function useCamp(here: Here, lines: readonly RoomLine[], speaking: RoomLine | null, on: boolean): { seated: Person[]; faceOf: (p: { slug: string | null; name: string }) => Look } {
  const { world, wide, w, wall } = useFrame(), before = useRef<Person[]>([]);
  const { seated, lights } = useMemo(() => seatsOf(here.people, lines, { seats: wide ? (w - wall >= 1000 ? 9 : 7) : 6, speaking, before: before.current }), [here.people, lines, speaking, wide, w, wall]);
  useEffect(() => { before.current = seated; }, [seated]);
  const look = useLooks([...here.people, ...seated].map((p) => p.slug)), faceOf = useMemo(() => (p: { slug: string | null; name: string }) => (p.slug ? look(p.slug) : lookOf(p.name)), [look]);
  useEffect(() => { world.go("agents", ""); }, [world]);

  // The same people in the same seats are not sent again: a poll every three seconds is not news for the picture.
  const seats = useMemo(() => seated.map((p): Seat => ({ id: seatId(p), look: faceOf(p), doing: doing(p), ...(p.mine ? { mine: true } : {}) })), [seated, faceOf]), sent = useRef("");
  useEffect(() => { if (!on) return; const key = JSON.stringify(seats); if (key === sent.current) return; sent.current = key; world.cast(seats); }, [world, seats, on]);
  // The fire's own script can arrive after its guests were named. Whoever is not known there yet is named again.
  useEffect(() => { if (!on || !seats.length) return; let n = 0; const t = setInterval(() => { const some = seats.find((s) => !s.mine); if (++n > 24 || !some || world.headAt(some.id)) { clearInterval(t); return; } if (world.live) world.cast(seats); }, 500); return () => clearInterval(t); }, [world, seats, on]);
  useGuest(on && seated.length > 0 && !seated.some((p) => p.mine) ? NOBODY : null);
  // Everybody else is a light between the trees, counted and never guessed.
  const far = lights.filter((p) => p.awake === true).length, dim = lights.filter((p) => p.awake === false).length;
  useEffect(() => { if (on) world.data("lights", { awake: far, asleep: dim }); }, [world, far, dim, on]);
  return { seated, faceOf };
}
