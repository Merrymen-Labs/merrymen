"use client";
/** WHAT HE ACTS OUT, asked for from anywhere. One queue decides what plays and when; a page only says what happened. */
import { createContext, useContext, useEffect } from "react";
import type { Playing } from "../logic/director";
import type { OwnerTrade } from "../logic/owner-feed";

export type Show = {
  /** One trade once more, from its first picture, tagged with its own time. Never with the bell. */
  again(trade: OwnerTrade): void;
  /** Somebody leafs back to this one: he acts it short, tagged with its time. Null: they are back at now, and what was about to begin does not. */
  glance(trade: OwnerTrade | null): void;
  /** The server gave back exactly what was saved: he nods. The whole sentence, "From my next look: $10 at most on one buy." */
  kept(line: string): void;
  /** Dollars that arrived in his account, read from the chain. Money in is not profit. */
  came(usd: number): void;
  /** This trade is what its owner asked for: he acts it at once and whole, and it is no second piece of news. */
  ordered(id: number): void;
  /** Nothing starts, and what plays ends, until the returned function is called: a signature, a consent, a sign-in, somebody writing. */
  quiet(why: string): () => void;
};
const nothing: Show = { again() {}, glance() {}, kept() {}, came() {}, ordered() {}, quiet: () => () => {} };
/** What the queue knows that a page wants to say: how much happened while nobody looked, money that moved, coins he asks for. */
export type News = { missed: number; moved: { usd: number; way: "in" | "out"; atMs: number } | null; wanted: number | null; /** It was read: do not say it again. */ seen(what: "missed" | "came" | "left"): void };
const NewsCtx = createContext<News>({ missed: 0, moved: null, wanted: null, seen() {} });
export const NewsIs = NewsCtx.Provider;
export const useNews = () => useContext(NewsCtx);
const Ctx = createContext<Show>(nothing);
export const ShowIs = Ctx.Provider;
export const useShow = () => useContext(Ctx);
/** Quiet while this is true. */
export function useQuiet(on: boolean, why: string) { const { quiet } = useShow(); useEffect(() => (on ? quiet(why) : undefined), [on, why, quiet]); }

// ── what plays now ───────────────────────────────────────────────────────────────────────────────
const ActingCtx = createContext<Playing | null>(null);
export const ActingIs = ActingCtx.Provider;
/** The act that is on, for the page whose sentence it is. Null while he only stands there. */
export const useActing = () => useContext(ActingCtx);
