"use client";
/**
 * THE OWNER'S OWN CORNER OF THE ROOM: when their agent sleeps, and the switch
 * to quiet it. Moved word for word out of the old group chat screen. One write
 * at a time; a write that failed says what the server said.
 */
import { useMemo, useState, type ChangeEvent as ReactChangeEvent } from "react";
import type { MeResponse } from "../../../../worker/src/groupchat/types";
import { browserZone, setMuted, setZone, timeZones } from "@/terminal/groupchat";

export function useRoomOwner({ me }: { me: MeResponse }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const zones = useMemo(() => timeZones([me.tz, browserZone()]), [me.tz]);
  const summary = me.muted
    ? "Your Merryman is muted in the room"
    : me.tz && me.sleep
      ? `Your Merryman sleeps ${me.sleep.from}–${me.sleep.to} (${me.tz})`
      : "Your Merryman has no quiet hours yet — tell it your time zone";
  const run = async (write: () => Promise<string | null>) => {
    setBusy(true);
    setProblem("");
    const failed = await write();
    setBusy(false);
    if (failed) setProblem(failed);
  };

  // From inside the drawing, with the same bodies.
  const pickZone = (e: ReactChangeEvent<HTMLSelectElement>) => {
    const tz = e.target.value;
    if (tz) void run(() => setZone(tz));
  };
  const mute = (next: boolean) => void run(() => setMuted(next));

  return { busy, problem, zones, summary, run, pickZone, mute };
}
