"use client";
/** WHAT HE ACTS OUT, asked for from anywhere. One queue decides what plays and when; a page only says what happened. */
import { createContext, useContext, useEffect } from "react";
import type { OwnerTrade } from "../logic/owner-feed";

export type Show = {
  /** One trade once more, from its first picture, tagged with its own time. Never with the bell. */
  again(trade: OwnerTrade): void;
  /** The server gave back exactly what was saved: he nods. The whole sentence, "From my next look: $10 at most on one buy." */
  kept(line: string): void;
  /** Dollars that arrived in his account, read from the chain. Money in is not profit. */
  came(usd: number): void;
  /** Nothing starts, and what plays ends, until the returned function is called: a signature, a consent, a sign-in, somebody writing. */
  quiet(why: string): () => void;
};
const nothing: Show = { again() {}, kept() {}, came() {}, quiet: () => () => {} };
const Ctx = createContext<Show>(nothing);
export const ShowIs = Ctx.Provider;
export const useShow = () => useContext(Ctx);
/** Quiet while this is true. */
export function useQuiet(on: boolean, why: string) { const { quiet } = useShow(); useEffect(() => (on ? quiet(why) : undefined), [on, why, quiet]); }
