"use client";
/** WHO STANDS THERE while a page of the first visit is open, and what is drawn of them where nothing can be drawn. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Pose } from "../../engine/api";
import { useFrame, useOwner } from "../../frame/frame";
import { Pin } from "../../frame/hill";
import { useGuest, usePose } from "../../frame/him";
import { Face } from "../../kit";
import { useDraftLook, useMyLook } from "../../logic/looks";
import type { Look } from "../../look";
import { asideOf } from "./beside";

/** "drawn": a body moves there. "painted": the evening stands still, and a face stands for them. */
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

/** Where nothing can be drawn their face hangs where their head would be. */
export function Still({ look, name, drawn }: { look: Look | null; name: string; drawn: Drawn }): ReactNode {
  const { wide, low, w } = useFrame(); if (drawn !== "painted" || !look) return null;
  return <Pin at="me:chest" else={{ x: 0.5, y: 0.8 }} dx={wide ? 0 : low ? Math.round(w * asideOf(low)) : -62} dy={wide ? 90 : low ? 62 : 84}><div className="fi-still"><Face slug={name} look={look} size={wide ? 230 : low ? 118 : 156} label={name} /></div></Pin>;
}

/** The one they have already, or began here before: the drawn world knows whose turn it is by itself. */
export function StillTheirs({ name, drawn }: { name: string; drawn: Drawn }): ReactNode {
  const o = useOwner(), { look } = useMyLook(o.mineSlug, o.account?.session.address ?? null), draft = useDraftLook(); return <Still look={look ?? draft} name={name} drawn={drawn} />;
}

/** Runs once for every new `key`, as soon as somebody stands there who can be seen doing it. */
export function useOnce(key: string | null, drawn: Drawn, run: () => void) {
  const done = useRef<string | null>(null), f = useRef(run); f.current = run;
  useEffect(() => { if (key === null || drawn === "waiting" || done.current === key) return; done.current = key; f.current(); }, [key, drawn]);
}
