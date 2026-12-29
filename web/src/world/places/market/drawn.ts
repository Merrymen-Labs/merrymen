"use client";
/** IS IT IN THE PICTURE? The country may still be on its way, or never come (an old machine, somebody who wants things to stand still). Then the page draws the same thing itself. */
import { useEffect, useState } from "react";
import { useFrame } from "../../frame/frame";

/** "drawn": the country shows it. "paper": it will not, draw it here. Null: wait, it may still come. */
export function useDrawn(point: string | null, waitMs = 3500): "drawn" | "paper" | null {
  const { world } = useFrame(), [is, set] = useState<"drawn" | "paper" | null>(null);
  useEffect(() => {
    if (point === null) { set(null); return; } let over = false, last: typeof is = null; const say = (v: typeof is) => { if (v !== last) { last = v; set(v); } };
    const look = () => { if (world.headAt(point)) say("drawn"); else if (!world.live || over) say("paper"); }, off = world.each(look), t = setTimeout(() => { over = true; look(); }, waitMs);
    return () => { off(); clearTimeout(t); };
  }, [point, world, waitMs]);
  return is;
}
