/**
 * HOW BRINGING BACK AN OLD WALLET GOES, and how it ended. It stands beside the permission itself, because the page it is
 * drawn on may be left and come back to. What the hook says on the way becomes one of the same five hoops; which one broke
 * is read from what is true afterwards, since these errors don't say it themselves.
 */
import { useEffect, useRef, useState } from "react";
import { hoopAt } from "./hoops";
import type { SpotGrant } from "./spot";

export type Ended =
  /** The new permission is signed and our service has it. */ | { how: "back" }
  /** Signed, but our service didn't take it. */ | { how: "refused"; error: string }
  /** It broke. `at`: the hoop, or null when nobody can say which. `stopped`: our service has let the agent stop. */ | { how: "broke"; error: string; at: number | null; stopped: boolean };
export type Brought = { /** Being signed now. */ on: boolean; /** The hoop it is at. */ at: number; ended: Ended | null; start(): void; /** Read and put away. */ seen(): void };

/** What came of it. Pure. `preview` is put away by a signature that went through and by nothing else. */
export function endOf(g: Pick<SpotGrant, "error" | "preview" | "serverArmed">, was: { at: number; armed: boolean | null }): Ended {
  const signed = g.preview === null, stopped = g.serverArmed === false && was.armed !== false;
  if (!g.error) return { how: "back" }; if (signed) return { how: "refused", error: g.error };
  return { how: "broke", error: g.error, at: was.at >= 2 ? was.at : stopped ? 2 : null, stopped: stopped || was.at >= 2 };
}

export function useBrought(g: SpotGrant): Brought {
  const [on, setOn] = useState(false), [at, setAt] = useState(0), [ended, setEnded] = useState<Ended | null>(null), [through, setThrough] = useState(0), armed = useRef<boolean | null>(null);
  useEffect(() => { if (on) setAt((was) => hoopAt(g.status, was)); }, [on, g.status]);
  // Whatever was written on the way out is there by now, so this reads the end and not the moment before it.
  useEffect(() => { if (!through) return; setOn(false); setEnded(endOf(g, { at, armed: armed.current })); }, [through]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => { if (on || g.restoreBlocked || g.capsInputInvalid) return; armed.current = g.serverArmed; setEnded(null); setAt(0); setOn(true); void g.onRestore().finally(() => setThrough((n) => n + 1)); };
  return { on, at, ended, start, seen: () => setEnded(null) };
}
