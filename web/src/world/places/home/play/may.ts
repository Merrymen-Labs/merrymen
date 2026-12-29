/** Whether somebody may play now, from what the page knows at this moment: the same answer for a poke at Home and for the page where all of it lives. */
import { useEffect, useState } from "react";
import { useFrame } from "../../../frame/frame";
import { useNow } from "../../../frame/now";
import { useActing, useNews } from "../../../frame/show";
import { comesFirst, mayPlay, type Moment } from "./rules";

export function useMayPlay(): { may: boolean; first: boolean; asked: boolean } {
  const { locked } = useFrame(), { s, stop } = useNow(), acting = useActing() !== null, asked = (useNews().wanted ?? 0) > 0, [rested, setRested] = useState(false);
  // The finger that ended an act meant that and nothing else: for a moment after it nothing begins.
  useEffect(() => { if (acting) { setRested(false); return; } const t = setTimeout(() => setRested(true), 350); return () => clearTimeout(t); }, [acting]);
  const now: Moment = { s, locked: locked !== null, stopping: stop.phase !== "idle", acting: acting || !rested, asked };
  return { may: mayPlay(now), first: comesFirst(now), asked };
}
