/**
 * WHEN SOMEBODY MAY PLAY. Never beside something that wants an answer, never while a stop or a signature is on its way,
 * never while what happened is being shown, and never while anything is wrong with the account: then the picture says that
 * and nothing else. Pure, so that Home and the page for playing keep the same rule.
 */
import type { ToyName, ToyNews } from "../../../engine/api";
import { isWell, type Sentence } from "../../../logic/sentence";
import { PLAY } from "./words";

export type Moment = { s: Sentence; /** A signature, a wallet, a question that must be answered. */ locked: boolean; stopping: boolean; /** Something that happened is being shown, or was a moment ago. */ acting: boolean; /** The agent has asked its owner something, and nobody has answered. */ asked: boolean };
export const mayPlay = ({ s, locked, stopping, acting, asked }: Moment): boolean => !locked && !stopping && !acting && !asked && (isWell(s) || s.kind === "visitor");
/** Something is wrong, and worth saying; not only that the page is still being read, or that an act is on. */
export const comesFirst = ({ s, locked, stopping, asked }: Moment): boolean => locked || stopping || asked || !(isWell(s) || s.kind === "visitor" || s.kind === "reading");
/** The toys that stand on the page as words, in this order. */
export const WORDS = ["poke", "stroke", "tickle", "lift", "throw", "circle", "clap", "walk", "race", "acorn"] as const satisfies readonly ToyName[];

export type Key = keyof typeof PLAY;
/** What is said to a piece of news. The big one is not lifted, he lifts; and where nobody wants much movement, nobody pretends that there was any. */
export function lineOf(n: ToyNews): Key | null {
  if (n.is === "tired" || n.is === "no") return n.is; const is = { on: "On", over: "Over", caught: "Caught" }[n.is], key = [n.still && !n.big && `${n.toy}Still${is}`, n.big && `${n.toy}Big${n.still && n.is === "on" ? "Over" : is}`, `${n.toy}${is}`].find((k): k is Key => !!k && k in PLAY); return key ?? null;
}
