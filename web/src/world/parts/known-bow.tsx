"use client";
/** THE BOW THAT SENDS MONEY OUT OR SIGNS A PERMISSION. In our own phone app the phone first looks whether it is its owner (useKnown); everywhere else it is the bow as it is, in the same press. */
import type { ComponentProps } from "react";
import { Bow } from "../kit/bow";
import { Why } from "../kit/say";
import { useKnown, type Known } from "../logic/useKnown";

export function KnownBow({ what, onDraw, busy, ...bow }: ComponentProps<typeof Bow> & { what: Known }) {
  const k = useKnown();
  return <><Bow {...bow} busy={busy || k.asking} onDraw={() => { let done: void | Promise<void> = undefined; k.known(what, () => { done = onDraw(); }); return done; }} />{k.no && <div role="alert"><Why>{k.no}</Why></div>}</>;
}
