"use client";

/**
 * A STOP AND A NEW PERMISSION DO NOT CROSS.
 *
 * Renewing, restoring and creating end in a permission that may trade. A stop
 * pressed in the middle is about the old one: it would be taken, and the new
 * one would trade on. So while the permission page is at work (useSpotGrant.ts)
 * the rope does not begin to count (useStop.ts), and while a stop counts or
 * waits for its answer nothing is signed. The two are mounted in different
 * places, so both look here. One for the tab, like the fence of useStopAll.ts;
 * what another tab asked for is written down in stop-mark.ts.
 */
import { useSyncExternalStore } from "react";

function gate() {
  let begun = 0;
  const listeners = new Set<() => void>();
  const tell = () => { for (const listener of listeners) listener(); };
  return {
    /** On from now, until what this returns is called. Calling that twice ends it once. */
    begins() {
      let over = false;
      begun++;
      tell();
      return () => { if (over) return; over = true; begun--; tell(); };
    },
    on: () => begun > 0,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
}

const renewal = gate(), stop = gate();

/** The permission page signs a permission, or ends one: `useSpotGrant` says when it begins and when it is over. */
export const renewalBegins = renewal.begins, renewalOn = renewal.on;
/** The same for a drawing: the rope is dead, and `STOP.renewing` says why. */
export const useRenewing = () => useSyncExternalStore(renewal.subscribe, renewal.on, () => false);

/** A stop counts, or waits for its answer: `useStop` says when it begins and when it is over. */
export const stopBegins = stop.begins, stopOn = stop.on;
