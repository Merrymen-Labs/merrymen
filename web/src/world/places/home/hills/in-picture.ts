"use client";
/**
 * IS THE LAND IN THE PICTURE? On its way is not the same as never. While the engine is still being fetched the page waits
 * for it, because on a slow line that alone takes longer than a few seconds. Where nothing can be drawn a painted evening
 * stands there instead, and says nothing more by itself: so it is asked at once, and the page cuts the land out of paper.
 */
import { useEffect, useState } from "react";
import type { Point } from "../../../engine/api";
import type { Door } from "../../../frame/door";
import { useFrame } from "../../../frame/frame";

export type InPicture = "drawn" | "paper" | null;
/** So long may a country that can be drawn keep us waiting. */
export const COMES_MS = 20_000;

/** `foot`: where they stand on the land, once it is there. `open`: somebody stands behind the door to the world. `live`: it can draw. */
export const inPicture = (foot: Point | null, open: boolean, live: boolean, over: boolean): InPicture => (foot ? "drawn" : over || (open && !live) ? "paper" : null);

export function useInPicture(on: boolean): InPicture {
  const { world } = useFrame(), [is, set] = useState<InPicture>(null);
  useEffect(() => {
    if (!on) { set(null); return; }
    let over = false, last: InPicture | undefined; const look = () => { const v = inPicture(world.headAt("foot"), (world as Door).open, world.live, over); if (v !== last) { last = v; set(v); } };
    look(); const off = world.each(look), t = setTimeout(() => { over = true; look(); }, COMES_MS); return () => { off(); clearTimeout(t); };
  }, [on, world]);
  return is;
}
