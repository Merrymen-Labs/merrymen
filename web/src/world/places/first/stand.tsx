"use client";
/** WHO STANDS THERE while a page of the first visit is open. */
import { useEffect, useRef, useState } from "react";
import type { Pose } from "../../engine/api";
import { useFrame } from "../../frame/frame";
import { useGuest, usePose } from "../../frame/him";
import type { Look } from "../../look";

/** "drawn": a body moves there. "painted": the evening stands still, and so do they. */
export type Drawn = "waiting" | "drawn" | "painted";
/** When the first picture with somebody in it was there. Before that nothing they do would be seen. */
export function useDrawn(): Drawn {
  const { world } = useFrame(), [at, set] = useState<Drawn>("waiting");
  useEffect(() => { const p = { x: 0, y: 0, in: false, unit: 0 }, look = () => set(world.headAt("me", p) ? (world.live ? "drawn" : "painted") : "waiting"); look(); return world.each(look); }, [world]);
  return at;
}

export function useStands(look: Look | null, pose: Pose | null, spot = "") {
  const { world } = useFrame(); useGuest(look); usePose(pose);
  useEffect(() => { world.go("home", spot); }, [world, spot]);
}

/** Runs once for every new `key`, as soon as somebody stands there who can be seen doing it. */
export function useOnce(key: string | null, drawn: Drawn, run: () => void) {
  const done = useRef<string | null>(null), f = useRef(run); f.current = run;
  useEffect(() => { if (key === null || drawn === "waiting" || done.current === key) return; done.current = key; f.current(); }, [key, drawn]);
}
