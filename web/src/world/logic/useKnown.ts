"use client";
/**
 * IS IT THEM? In our own phone app the phone looks at its owner before money leaves, a new permission is signed or a key is shown. It is
 * a lock on the screen and no proof: every check behind it stays as it is. In a browser nothing is asked and `go` runs
 * at once, inside the press.
 */
import { useEffect, useRef, useState } from "react";
import { knowsOwner } from "@/lib/shell";
import { useWords } from "../words";
import { KNOWN } from "./known-words";

export type Known = Exclude<keyof typeof KNOWN, "no">;

/** `no`: the sentence to show, until the next try. While the phone looks a second press does nothing, and whoever leaves the page has not said yes. */
export function useKnown(): { no: string | null; asking: boolean; known: (what: Known, go: () => void) => void } {
  const say = useWords("known", KNOWN), [state, set] = useState<"idle" | "asking" | "no">("idle"), busy = useRef(false), here = useRef(false);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  const known = (what: Known, go: () => void) => {
    if (busy.current) return; const looks = knowsOwner(say(what)); if (!looks) { go(); return; }
    busy.current = true; set("asking"); void looks.then((yes) => { busy.current = false; if (!here.current) return; set(yes ? "idle" : "no"); if (yes) go(); });
  };
  return { no: state === "no" ? say("no") : null, asking: state === "asking", known };
}
